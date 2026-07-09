"""
api.py
======
Registers all Flask Blueprints (students, subjects, marks,
results) onto the main Flask app, and defines a couple of
top-level API endpoints that don't belong to any single module
(health check, dashboard summary stats).
"""

from flask import Blueprint, jsonify
from mysql.connector import Error as MySQLError

from database import db_cursor
from helpers import success_response, error_response
from students import students_bp
from subjects import subjects_bp
from marks import marks_bp
from results import results_bp

# A small top-level blueprint for cross-module endpoints
api_bp = Blueprint("api", __name__, url_prefix="/api")


@api_bp.route("/health", methods=["GET"])
def health_check():
    """Simple endpoint the frontend/monitoring can ping to verify the API is up."""
    return jsonify({"success": True, "message": "API is running."}), 200


@api_bp.route("/dashboard/stats", methods=["GET"])
def dashboard_stats():
    """
    Aggregate counts used by the dashboard summary cards on the
    frontend home page: total students, subjects, marks recorded,
    and pass/fail counts based on live-computed results.
    """
    try:
        with db_cursor() as (conn, cursor):
            cursor.execute("SELECT COUNT(*) AS total FROM students")
            total_students = cursor.fetchone()["total"]

            cursor.execute("SELECT COUNT(*) AS total FROM subjects")
            total_subjects = cursor.fetchone()["total"]

            cursor.execute("SELECT COUNT(*) AS total FROM marks")
            total_marks = cursor.fetchone()["total"]

            # Compute pass/fail counts across all students with marks
            cursor.execute("SELECT student_id FROM students")
            student_ids = [r["student_id"] for r in cursor.fetchall()]

            passed, failed = 0, 0
            for sid in student_ids:
                cursor.execute(
                    """
                    SELECT m.marks_obtained, sub.max_marks
                    FROM marks m JOIN subjects sub ON m.subject_id = sub.subject_id
                    WHERE m.student_id = %s
                    """,
                    (sid,),
                )
                rows = cursor.fetchall()
                if not rows:
                    continue
                total = sum(float(r["marks_obtained"]) for r in rows)
                max_total = sum(float(r["max_marks"]) for r in rows)
                pct = (total / max_total) * 100 if max_total else 0
                if pct >= 50:
                    passed += 1
                else:
                    failed += 1

        return success_response(data={
            "total_students": total_students,
            "total_subjects": total_subjects,
            "total_marks_recorded": total_marks,
            "students_passed": passed,
            "students_failed": failed,
        })
    except MySQLError as err:
        return error_response(f"Database error: {err}", 500)


def register_blueprints(app):
    """Attach every blueprint to the given Flask app instance."""
    app.register_blueprint(api_bp)
    app.register_blueprint(students_bp)
    app.register_blueprint(subjects_bp)
    app.register_blueprint(marks_bp)
    app.register_blueprint(results_bp)
