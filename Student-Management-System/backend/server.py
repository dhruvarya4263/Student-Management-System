"""
server.py
=========
Main entry point for the Student Management System backend.

Run this file to start the Flask development server:

    python server.py

Responsibilities:
  - Create the Flask app
  - Enable CORS so the frontend (served separately) can call the API
  - Register all API blueprints (see api.py)
  - Serve the static frontend files directly, so the whole project
    can be run with a single command
  - Provide centralized error handlers for 404 / 405 / 500
"""

import os

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from config import Config
from database import test_connection
from api import register_blueprints

# ---------------------------------------------------------------
# Frontend directory (served as static files for convenience so
# the reviewer can open http://localhost:5000 with zero extra setup)
# ---------------------------------------------------------------
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")

# static_folder is set to None because we serve frontend files ourselves
# via explicit routes below -- this avoids Flask auto-registering a
# duplicate/conflicting static route at the same URL path.
app = Flask(__name__, static_folder=None)
CORS(app)  # Allow cross-origin requests (useful if frontend is served on a different port)

# Register all /api/... routes defined across students.py, subjects.py, etc.
register_blueprints(app)


# ---------------------------------------------------------------
# Frontend routes - serve index.html and other static pages/assets
# ---------------------------------------------------------------
@app.route("/")
def serve_index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:filename>")
def serve_static_file(filename):
    """
    Serve any other frontend file (students.html, css/main.css,
    js/api.js, etc.) directly from the frontend/ directory.
    """
    return send_from_directory(FRONTEND_DIR, filename)


# ---------------------------------------------------------------
# Centralized error handlers -> always return clean JSON for API
# routes instead of Flask's default HTML error pages.
# ---------------------------------------------------------------
@app.errorhandler(404)
def not_found(e):
    return jsonify({"success": False, "message": "Resource not found."}), 404


@app.errorhandler(405)
def method_not_allowed(e):
    return jsonify({"success": False, "message": "Method not allowed."}), 405


@app.errorhandler(500)
def internal_error(e):
    return jsonify({"success": False, "message": "Internal server error."}), 500


if __name__ == "__main__":
    print("=" * 60)
    print(" Student Management System - Backend Server")
    print("=" * 60)

    # Fail fast with a clear message if MySQL isn't reachable
    test_connection()

    print(f" Starting server at http://localhost:{Config.PORT}")
    print("=" * 60)

    app.run(debug=Config.DEBUG, host=Config.HOST, port=Config.PORT)
