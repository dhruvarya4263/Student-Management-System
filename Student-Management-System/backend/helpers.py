"""
helpers.py
==========
Small shared utility functions used across all API modules.

Keeping these in one place avoids duplicating the same JSON
response boilerplate in students.py, subjects.py, marks.py, and
results.py.
"""

from flask import jsonify


def success_response(data=None, message="Success", status_code=200):
    """
    Build a consistent success JSON response.

    Example response body:
        {
            "success": true,
            "message": "Student created successfully",
            "data": { ... }
        }
    """
    payload = {"success": True, "message": message}
    if data is not None:
        payload["data"] = data
    return jsonify(payload), status_code


def error_response(message="Something went wrong", status_code=400, errors=None):
    """
    Build a consistent error JSON response.

    Example response body:
        {
            "success": false,
            "message": "Validation failed",
            "errors": {"email": "Invalid email format"}
        }
    """
    payload = {"success": False, "message": message}
    if errors is not None:
        payload["errors"] = errors
    return jsonify(payload), status_code


def row_to_dict(row):
    """Passthrough helper (kept for readability at call sites).

    Because database.py's cursor already returns dictionaries,
    this simply returns the row unchanged. It exists so calling
    code documents intent clearly: "this row is being converted
    for the API response".
    """
    return row
