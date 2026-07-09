"""
students.py
===========
Flask Blueprint implementing the full REST API for the Student
module: Create, Read, Update, Delete, Search, and Profile view.

Base URL prefix: /api/students
"""

from flask import Blueprint, request
from mysql.connector import Error as MySQLError

from database import db_cursor
from helpers import success_response, error_response
from validation import validate_student

students_bp = Blueprint("students", __name__, url_prefix="/api/students")


# ---------------------------------------------------------------
# GET /api/students  -> list all students (supports ?search=)
# ---------------------------------------------------------------
@students_bp.route("", methods=["GET"])
def get_students():
    """
    Return all students, or filter them using a `search` query
    parameter that matches against roll number, first name, last
    name, or email.

    Example: GET /api/students?search=aarav
    """
    search_term = request.args.get("search", "").strip()

    try:
        with db_cursor() as (conn, cursor):
            if search_term:
                like = f"%{search_term}%"
                cursor.execute(
                    """
                    SELECT * FROM students
                    WHERE roll_number LIKE %s
                       OR first_name LIKE %s
                       OR last_name LIKE %s
                       OR email LIKE %s
                       OR class_name LIKE %s
                    ORDER BY student_id DESC
                    """,
                    (like, like, like, like, like),
                )
            else:
                cursor.execute("SELECT * FROM students ORDER BY student_id DESC")
            rows = cursor.fetchall()

        # Convert date/datetime fields to strings for clean JSON output
        for row in rows:
            if row.get("date_of_birth") is not None:
                row["date_of_birth"] = str(row["date_of_birth"])
            if row.get("created_at") is not None:
                row["created_at"] = str(row["created_at"])
            if row.get("updated_at") is not None:
                row["updated_at"] = str(row["updated_at"])

        return success_response(data=rows, message=f"{len(rows)} student(s) found")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# GET /api/students/<id>  -> single student profile
# ---------------------------------------------------------------
@students_bp.route("/<int:student_id>", methods=["GET"])
def get_student(student_id):
    """Return a single student's full profile by ID."""
    try:
        with db_cursor() as (conn, cursor):
            cursor.execute(
                "SELECT * FROM students WHERE student_id = %s", (student_id,)
            )
            row = cursor.fetchone()

        if not row:
            return error_response("Student not found.", 404)

        if row.get("date_of_birth") is not None:
            row["date_of_birth"] = str(row["date_of_birth"])
        if row.get("created_at") is not None:
            row["created_at"] = str(row["created_at"])
        if row.get("updated_at") is not None:
            row["updated_at"] = str(row["updated_at"])

        return success_response(data=row)
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# POST /api/students  -> create a new student
# ---------------------------------------------------------------
@students_bp.route("", methods=["POST"])
def create_student():
    """Create a new student record after validating the payload."""
    data = request.get_json(silent=True) or {}

    errors = validate_student(data)
    if errors:
        return error_response("Validation failed.", 422, errors=errors)

    try:
        with db_cursor(commit=True) as (conn, cursor):
            # Enforce uniqueness explicitly for a clear error message
            cursor.execute(
                "SELECT student_id FROM students WHERE roll_number = %s OR email = %s",
                (data["roll_number"], data["email"]),
            )
            if cursor.fetchone():
                return error_response(
                    "A student with this roll number or email already exists.", 409
                )

            cursor.execute(
                """
                INSERT INTO students
                    (roll_number, first_name, last_name, email, phone,
                     date_of_birth, gender, address, class_name)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    data["roll_number"].strip(),
                    data["first_name"].strip(),
                    data["last_name"].strip(),
                    data["email"].strip(),
                    data["phone"].strip(),
                    data.get("date_of_birth") or None,
                    data.get("gender") or None,
                    data.get("address") or None,
                    data.get("class_name") or None,
                ),
            )
            new_id = cursor.lastrowid

        return success_response(
            data={"student_id": new_id}, message="Student created successfully.", status_code=201
        )
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# PUT /api/students/<id>  -> update an existing student
# ---------------------------------------------------------------
@students_bp.route("/<int:student_id>", methods=["PUT"])
def update_student(student_id):
    """Update an existing student. Supports partial updates."""
    data = request.get_json(silent=True) or {}

    errors = validate_student(data, is_update=True)
    if errors:
        return error_response("Validation failed.", 422, errors=errors)

    allowed_fields = [
        "roll_number", "first_name", "last_name", "email", "phone",
        "date_of_birth", "gender", "address", "class_name",
    ]
    updates = {k: v for k, v in data.items() if k in allowed_fields}

    if not updates:
        return error_response("No valid fields provided to update.", 422)

    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute(
                "SELECT student_id FROM students WHERE student_id = %s", (student_id,)
            )
            if not cursor.fetchone():
                return error_response("Student not found.", 404)

            # Check uniqueness if roll_number/email are being changed
            if "roll_number" in updates or "email" in updates:
                cursor.execute(
                    """
                    SELECT student_id FROM students
                    WHERE (roll_number = %s OR email = %s) AND student_id != %s
                    """,
                    (
                        updates.get("roll_number", ""),
                        updates.get("email", ""),
                        student_id,
                    ),
                )
                if cursor.fetchone():
                    return error_response(
                        "Another student already uses this roll number or email.", 409
                    )

            set_clause = ", ".join(f"{field} = %s" for field in updates)
            values = list(updates.values()) + [student_id]
            cursor.execute(
                f"UPDATE students SET {set_clause} WHERE student_id = %s", values
            )

        return success_response(message="Student updated successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# DELETE /api/students/<id>  -> delete a student
# ---------------------------------------------------------------
@students_bp.route("/<int:student_id>", methods=["DELETE"])
def delete_student(student_id):
    """Delete a student. Related marks/results cascade automatically."""
    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute(
                "SELECT student_id FROM students WHERE student_id = %s", (student_id,)
            )
            if not cursor.fetchone():
                return error_response("Student not found.", 404)

            cursor.execute("DELETE FROM students WHERE student_id = %s", (student_id,))

        return success_response(message="Student deleted successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)
