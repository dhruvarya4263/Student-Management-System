"""
results.py
==========
Flask Blueprint implementing the Result module.

Results are DERIVED data: given all of a student's marks, this
module computes total marks, percentage, grade, and pass/fail
status, then stores a snapshot in the `results` table (so there
is a historical record) and returns it to the client.

Base URL prefix: /api/results
"""

from flask import Blueprint, request
from mysql.connector import Error as MySQLError

from database import db_cursor
from helpers import success_response, error_response
from config import Config

results_bp = Blueprint("results", __name__, url_prefix="/api/results")


def calculate_grade(percentage):
    """
    Map a percentage score to a letter grade using the scale
    defined in Config.GRADE_SCALE.

    90-100 -> A+   80-89 -> A   70-79 -> B
    60-69  -> C    50-59 -> D   below 50 -> Fail
    """
    for low, high, grade in Config.GRADE_SCALE:
        if low <= percentage <= high:
            return grade
    return Config.FAIL_GRADE


def _compute_result_for_student(cursor, student_id):
    """
    Shared calculation logic: fetch all marks for a student and
    compute total, percentage, grade, and status.

    Returns None if the student has no marks recorded yet.
    """
    cursor.execute(
        """
        SELECT m.marks_obtained, sub.max_marks
        FROM marks m
        JOIN subjects sub ON m.subject_id = sub.subject_id
        WHERE m.student_id = %s
        """,
        (student_id,),
    )
    mark_rows = cursor.fetchall()

    if not mark_rows:
        return None

    total_marks = sum(float(r["marks_obtained"]) for r in mark_rows)
    max_total_marks = sum(float(r["max_marks"]) for r in mark_rows)
    percentage = round((total_marks / max_total_marks) * 100, 2) if max_total_marks else 0.0
    grade = calculate_grade(percentage)
    status = "Pass" if percentage >= Config.PASS_PERCENTAGE and grade != Config.FAIL_GRADE else "Fail"

    return {
        "total_marks": round(total_marks, 2),
        "max_total_marks": round(max_total_marks, 2),
        "percentage": percentage,
        "grade": grade,
        "status": status,
    }


# ---------------------------------------------------------------
# GET /api/results -> list all students with their latest computed result
# ---------------------------------------------------------------
@results_bp.route("", methods=["GET"])
def get_all_results():
    """
    Compute and return LIVE results (always freshly calculated
    from current marks) for every student who has at least one
    mark recorded. Supports ?search= over student name/roll number.
    """
    search_term = request.args.get("search", "").strip()

    try:
        with db_cursor() as (conn, cursor):
            query = "SELECT student_id, roll_number, first_name, last_name, class_name FROM students"
            params = []
            if search_term:
                like = f"%{search_term}%"
                query += " WHERE roll_number LIKE %s OR first_name LIKE %s OR last_name LIKE %s"
                params = [like, like, like]
            query += " ORDER BY student_id"

            cursor.execute(query, params)
            students = cursor.fetchall()

            results = []
            for student in students:
                computed = _compute_result_for_student(cursor, student["student_id"])
                if computed:
                    results.append({**student, **computed})

        return success_response(data=results, message=f"{len(results)} result(s) computed")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# GET /api/results/<student_id> -> live result for one student
# ---------------------------------------------------------------
@results_bp.route("/<int:student_id>", methods=["GET"])
def get_student_result(student_id):
    """Compute and return the live result for a single student."""
    try:
        with db_cursor() as (conn, cursor):
            cursor.execute(
                "SELECT student_id, roll_number, first_name, last_name, class_name "
                "FROM students WHERE student_id = %s",
                (student_id,),
            )
            student = cursor.fetchone()
            if not student:
                return error_response("Student not found.", 404)

            computed = _compute_result_for_student(cursor, student_id)
            if not computed:
                return error_response("No marks recorded for this student yet.", 404)

            # Subject-wise breakdown for the profile view
            cursor.execute(
                """
                SELECT sub.subject_name, sub.subject_code, m.marks_obtained, sub.max_marks
                FROM marks m JOIN subjects sub ON m.subject_id = sub.subject_id
                WHERE m.student_id = %s
                """,
                (student_id,),
            )
            subject_breakdown = cursor.fetchall()

        payload = {**student, **computed, "subjects": subject_breakdown}
        return success_response(data=payload)
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# POST /api/results/generate/<student_id> -> compute & persist a snapshot
# ---------------------------------------------------------------
@results_bp.route("/generate/<int:student_id>", methods=["POST"])
def generate_result(student_id):
    """
    Compute the current result for a student and INSERT a
    snapshot row into the `results` table. Useful for producing
    an official, timestamped record (e.g. end of term).
    """
    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute(
                "SELECT student_id FROM students WHERE student_id = %s", (student_id,)
            )
            if not cursor.fetchone():
                return error_response("Student not found.", 404)

            computed = _compute_result_for_student(cursor, student_id)
            if not computed:
                return error_response("No marks recorded for this student yet.", 404)

            cursor.execute(
                """
                INSERT INTO results
                    (student_id, total_marks, max_total_marks, percentage, grade, status)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    student_id,
                    computed["total_marks"],
                    computed["max_total_marks"],
                    computed["percentage"],
                    computed["grade"],
                    computed["status"],
                ),
            )
            result_id = cursor.lastrowid

        return success_response(
            data={"result_id": result_id, **computed},
            message="Result generated and saved successfully.",
            status_code=201,
        )
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


# ---------------------------------------------------------------
# DELETE /api/results/<result_id> -> delete a stored snapshot
# ---------------------------------------------------------------
@results_bp.route("/<int:result_id>", methods=["DELETE"])
def delete_result(result_id):
    """Delete a previously generated result snapshot."""
    try:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute("SELECT result_id FROM results WHERE result_id = %s", (result_id,))
            if not cursor.fetchone():
                return error_response("Result record not found.", 404)

            cursor.execute("DELETE FROM results WHERE result_id = %s", (result_id,))

        return success_response(message="Result deleted successfully.")
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)
