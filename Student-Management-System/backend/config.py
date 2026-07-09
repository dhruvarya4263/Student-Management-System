"""
config.py
=========
Centralized configuration for the application.

All environment-specific settings (database credentials, server
settings, etc.) live here so nothing is hard-coded elsewhere.

In a real production app you would load these values from
environment variables (using os.environ / python-dotenv). For
simplicity and ease of setup in this project, sensible defaults
are provided directly -- update DB_PASSWORD to match your local
MySQL root password before running the app.
"""

import os


class Config:
    """Application-wide configuration values."""

    # ---------------------------------------------------
    # Database Configuration
    # ---------------------------------------------------
    DB_HOST = os.environ.get("DB_HOST", "localhost")
    DB_USER = os.environ.get("DB_USER", "root")
    DB_PASSWORD = os.environ.get("DB_PASSWORD", "Dhruvsaini@12")  # <-- change this
    DB_NAME = os.environ.get("DB_NAME", "student_management_system")
    DB_PORT = int(os.environ.get("DB_PORT", 3306))

    # ---------------------------------------------------
    # Flask / Server Configuration
    # ---------------------------------------------------
    DEBUG = True
    HOST = "0.0.0.0"
    PORT = 5000

    # ---------------------------------------------------
    # Grade Boundaries (used by results.py)
    # ---------------------------------------------------
    GRADE_SCALE = [
        (90, 100, "A+"),
        (80, 89, "A"),
        (70, 79, "B"),
        (60, 69, "C"),
        (50, 59, "D"),
    ]
    FAIL_GRADE = "Fail"
    PASS_PERCENTAGE = 50
