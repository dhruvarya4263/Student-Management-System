"""
subjects.py
===========
Flask Blueprint implementing the full REST API for the Subject
module: Create, Read, Update, Delete, Search.

Base URL prefix: /api/subjects
"""

from flask import Blueprint, request
from mysql.connector import Error as MySQLError

from database import db_cursor
from helpers import success_response, error_response
from validation import validate_subject

subjects_bp = Blueprint("subjects", __name__, url_prefix="/api/subjects")


# ---------------------------------------------------------------
# GET /api/subjects  -> list all subjects (supports ?search=)
# ---------------------------------------------------------------
@subjects_bp.route("", methods=["GET"])
def get_subjects():
    """Return all subjects, optionally filtered by ?search=."""
    search_term = request.args.get("search", "").strip()

    try:
        with db_cursor() as (conn, cursor):
            if search_term:
                like = f"%{search_term}%"
                cursor.execute(
                    """
                    SELECT * FROM subjects
                    WHERE subject_code LIKE %s OR subject_name LIKE %s
                    ORDER BY subject_id DESC
                    """,
                    (like, like),
                )
            else:
                cursor.execute("SELECT * FROM subjects ORDER BY subject_id DESC")
            rows = cursor.fetchall()

        for row in rows:
            if row.get("created_at") is not None:
                row["created_at"] = str(row["created_at"])
            if row.get("updated_at") is not None:
                row["updated_at"] = str(row["updated_at"])

        return success_response(data=rows, message=f"{len(rows)} subject(s) found")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# GET /api/subjects/<id>
# ---------------------------------------------------------------
@subjects_bp.route("/<int:subject_id>", methods=["GET"])
def get_subject(subject_id):
    """Return a single subject by ID."""
    try:
        with db_cursor() as (conn, cursor):
            cursor.execute(
                "SELECT * FROM subjects WHERE subject_id = %s", (subject_id,)
            )
            row = cursor.fetchone()

        if not row:
            return error_response("Subject not found.", 404)

        return success_response(data=row)
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# POST /api/subjects  -> create a new subject
# ---------------------------------------------------------------
@subjects_bp.route("", methods=["POST"])
def create_subject():
    """Create a new subject after validating the payload."""
    data = request.get_json(silent=True) or {}

    errors = validate_subject(data)
    if errors:
        return error_response("Validation failed.", 422, errors=errors)

    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute(
                "SELECT subject_id FROM subjects WHERE subject_code = %s",
                (data["subject_code"],),
            )
            if cursor.fetchone():
                return error_response("A subject with this code already exists.", 409)

            cursor.execute(
                """
                INSERT INTO subjects (subject_code, subject_name, max_marks, credits)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    data["subject_code"].strip(),
                    data["subject_name"].strip(),
                    data.get("max_marks", 100),
                    data.get("credits", 4),
                ),
            )
            new_id = cursor.lastrowid

        return success_response(
            data={"subject_id": new_id}, message="Subject created successfully.", status_code=201
        )
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# PUT /api/subjects/<id>  -> update a subject
# ---------------------------------------------------------------
@subjects_bp.route("/<int:subject_id>", methods=["PUT"])
def update_subject(subject_id):
    """Update an existing subject. Supports partial updates."""
    data = request.get_json(silent=True) or {}

    errors = validate_subject(data, is_update=True)
    if errors:
        return error_response("Validation failed.", 422, errors=errors)

    allowed_fields = ["subject_code", "subject_name", "max_marks", "credits"]
    updates = {k: v for k, v in data.items() if k in allowed_fields}

    if not updates:
        return error_response("No valid fields provided to update.", 422)

    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute(
                "SELECT subject_id FROM subjects WHERE subject_id = %s", (subject_id,)
            )
            if not cursor.fetchone():
                return error_response("Subject not found.", 404)

            if "subject_code" in updates:
                cursor.execute(
                    """
                    SELECT subject_id FROM subjects
                    WHERE subject_code = %s AND subject_id != %s
                    """,
                    (updates["subject_code"], subject_id),
                )
                if cursor.fetchone():
                    return error_response(
                        "Another subject already uses this subject code.", 409
                    )

            set_clause = ", ".join(f"{field} = %s" for field in updates)
            values = list(updates.values()) + [subject_id]
            cursor.execute(
                f"UPDATE subjects SET {set_clause} WHERE subject_id = %s", values
            )

        return success_response(message="Subject updated successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# DELETE /api/subjects/<id>  -> delete a subject
# ---------------------------------------------------------------
@subjects_bp.route("/<int:subject_id>", methods=["DELETE"])
def delete_subject(subject_id):
    """Delete a subject. Related marks cascade automatically."""
    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute(
                "SELECT subject_id FROM subjects WHERE subject_id = %s", (subject_id,)
            )
            if not cursor.fetchone():
                return error_response("Subject not found.", 404)

            cursor.execute("DELETE FROM subjects WHERE subject_id = %s", (subject_id,))

        return success_response(message="Subject deleted successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)
