"""
marks.py
========
Flask Blueprint implementing the full REST API for the Marks
module: Create, Read, Update, Delete, Search.

Marks link a student to a subject with a score for a given exam
type (e.g. "Midterm", "Final"). A student can only have ONE mark
row per (subject, exam_type) combination -- enforced by a unique
constraint in the database schema.

Base URL prefix: /api/marks
"""

from flask import Blueprint, request
from mysql.connector import Error as MySQLError

from database import db_cursor
from helpers import success_response, error_response
from validation import validate_marks

marks_bp = Blueprint("marks", __name__, url_prefix="/api/marks")

# Joined SELECT used everywhere so responses always include readable
# student/subject names instead of just raw foreign key IDs.
BASE_SELECT = """
    SELECT
        m.mark_id, m.student_id, m.subject_id, m.marks_obtained,
        m.exam_type, m.created_at, m.updated_at,
        s.roll_number, s.first_name, s.last_name,
        sub.subject_code, sub.subject_name, sub.max_marks
    FROM marks m
    JOIN students s ON m.student_id = s.student_id
    JOIN subjects sub ON m.subject_id = sub.subject_id
"""


def _stringify_timestamps(rows):
    for row in rows:
        if row.get("created_at") is not None:
            row["created_at"] = str(row["created_at"])
        if row.get("updated_at") is not None:
            row["updated_at"] = str(row["updated_at"])
    return rows


# ---------------------------------------------------------------
# GET /api/marks -> list all marks (supports ?search= & ?student_id=)
# ---------------------------------------------------------------
@marks_bp.route("", methods=["GET"])
def get_marks():
    """
    Return all marks, optionally filtered by:
      - ?search=   matches roll number, student name, or subject name
      - ?student_id=  restrict to a single student's marks
    """
    search_term = request.args.get("search", "").strip()
    student_id = request.args.get("student_id", type=int)

    try:
        with db_cursor() as (conn, cursor):
            query = BASE_SELECT
            conditions = []
            params = []

            if student_id:
                conditions.append("m.student_id = %s")
                params.append(student_id)

            if search_term:
                like = f"%{search_term}%"
                conditions.append(
                    "(s.roll_number LIKE %s OR s.first_name LIKE %s "
                    "OR s.last_name LIKE %s OR sub.subject_name LIKE %s)"
                )
                params.extend([like, like, like, like])

            if conditions:
                query += " WHERE " + " AND ".join(conditions)
            query += " ORDER BY m.mark_id DESC"

            cursor.execute(query, params)
            rows = cursor.fetchall()

        rows = _stringify_timestamps(rows)
        return success_response(data=rows, message=f"{len(rows)} mark record(s) found")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# GET /api/marks/<id>
# ---------------------------------------------------------------
@marks_bp.route("/<int:mark_id>", methods=["GET"])
def get_mark(mark_id):
    """Return a single mark record by ID."""
    try:
        with db_cursor() as (conn, cursor):
            cursor.execute(BASE_SELECT + " WHERE m.mark_id = %s", (mark_id,))
            row = cursor.fetchone()

        if not row:
            return error_response("Mark record not found.", 404)

        return success_response(data=_stringify_timestamps([row])[0])
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# POST /api/marks -> add a new mark
# ---------------------------------------------------------------
@marks_bp.route("", methods=["POST"])
def create_mark():
    """Add a new marks record after validating the payload."""
    data = request.get_json(silent=True) or {}

    errors = validate_marks(data)
    if errors:
        return error_response("Validation failed.", 422, errors=errors)

    exam_type = (data.get("exam_type") or "Final").strip()

    try:
        with db_cursor(commit=True) as (conn, cursor):
            # Verify the referenced student & subject actually exist,
            # so we can return a friendly error instead of a raw FK
            # constraint failure.
            cursor.execute(
                "SELECT student_id FROM students WHERE student_id = %s",
                (data["student_id"],),
            )
            if not cursor.fetchone():
                return error_response("Selected student does not exist.", 404)

            cursor.execute(
                "SELECT subject_id FROM subjects WHERE subject_id = %s",
                (data["subject_id"],),
            )
            if not cursor.fetchone():
                return error_response("Selected subject does not exist.", 404)

            cursor.execute(
                """
                SELECT mark_id FROM marks
                WHERE student_id = %s AND subject_id = %s AND exam_type = %s
                """,
                (data["student_id"], data["subject_id"], exam_type),
            )
            if cursor.fetchone():
                return error_response(
                    "Marks for this student/subject/exam type already exist. "
                    "Please update the existing record instead.", 409
                )

            cursor.execute(
                """
                INSERT INTO marks (student_id, subject_id, marks_obtained, exam_type)
                VALUES (%s, %s, %s, %s)
                """,
                (data["student_id"], data["subject_id"], data["marks_obtained"], exam_type),
            )
            new_id = cursor.lastrowid

        return success_response(
            data={"mark_id": new_id}, message="Marks added successfully.", status_code=201
        )
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# PUT /api/marks/<id> -> update marks
# ---------------------------------------------------------------
@marks_bp.route("/<int:mark_id>", methods=["PUT"])
def update_mark(mark_id):
    """Update an existing mark record. Supports partial updates."""
    data = request.get_json(silent=True) or {}

    errors = validate_marks(data, is_update=True)
    if errors:
        return error_response("Validation failed.", 422, errors=errors)

    allowed_fields = ["marks_obtained", "exam_type"]
    updates = {k: v for k, v in data.items() if k in allowed_fields}

    if not updates:
        return error_response("No valid fields provided to update.", 422)

    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute("SELECT mark_id FROM marks WHERE mark_id = %s", (mark_id,))
            if not cursor.fetchone():
                return error_response("Mark record not found.", 404)

            set_clause = ", ".join(f"{field} = %s" for field in updates)
            values = list(updates.values()) + [mark_id]
            cursor.execute(f"UPDATE marks SET {set_clause} WHERE mark_id = %s", values)

        return success_response(message="Marks updated successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# DELETE /api/marks/<id>
# ---------------------------------------------------------------
@marks_bp.route("/<int:mark_id>", methods=["DELETE"])
def delete_mark(mark_id):
    """Delete a mark record."""
    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute("SELECT mark_id FROM marks WHERE mark_id = %s", (mark_id,))
            if not cursor.fetchone():
                return error_response("Mark record not found.", 404)

            cursor.execute("DELETE FROM marks WHERE mark_id = %s", (mark_id,))

        return success_response(message="Marks deleted successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)
