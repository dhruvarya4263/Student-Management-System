"""
validation.py
=============
All input validation logic for the application lives here.

Each function returns a list of human-readable error strings.
An empty list means validation passed. Keeping validation
separate from the route handlers (students.py, subjects.py, etc.)
keeps those files focused purely on request/response flow.
"""

import re

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")
PHONE_REGEX = re.compile(r"^[0-9]{10}$")


def validate_student(data, is_update=False):
    """
    Validate incoming student payload.

    Args:
        data (dict): JSON body from the request.
        is_update (bool): When True, fields are optional (only
            validated if present) since PUT requests may send a
            partial payload.

    Returns:
        list[str]: List of error messages (empty if valid).
    """
    errors = []

    def required(field, label):
        if not is_update and not str(data.get(field, "")).strip():
            errors.append(f"{label} is required.")

    required("roll_number", "Roll number")
    required("first_name", "First name")
    required("last_name", "Last name")
    required("email", "Email")
    required("phone", "Phone number")

    if "email" in data and data.get("email"):
        if not EMAIL_REGEX.match(str(data["email"]).strip()):
            errors.append("Email address format is invalid.")

    if "phone" in data and data.get("phone"):
        if not PHONE_REGEX.match(str(data["phone"]).strip()):
            errors.append("Phone number must be exactly 10 digits.")

    if "roll_number" in data and data.get("roll_number") is not None:
        if len(str(data["roll_number"]).strip()) == 0:
            errors.append("Roll number cannot be empty.")

    if "gender" in data and data.get("gender"):
        if data["gender"] not in ("Male", "Female", "Other"):
            errors.append("Gender must be one of: Male, Female, Other.")

    return errors


def validate_subject(data, is_update=False):
    """Validate incoming subject payload."""
    errors = []

    def required(field, label):
        if not is_update and not str(data.get(field, "")).strip():
            errors.append(f"{label} is required.")

    required("subject_code", "Subject code")
    required("subject_name", "Subject name")

    if "max_marks" in data and data.get("max_marks") is not None:
        try:
            max_marks = float(data["max_marks"])
            if max_marks <= 0:
                errors.append("Max marks must be a positive number.")
        except (ValueError, TypeError):
            errors.append("Max marks must be a valid number.")

    if "credits" in data and data.get("credits") is not None:
        try:
            credits = float(data["credits"])
            if credits <= 0:
                errors.append("Credits must be a positive number.")
        except (ValueError, TypeError):
            errors.append("Credits must be a valid number.")

    return errors


def validate_marks(data, is_update=False):
    """Validate incoming marks payload."""
    errors = []

    if not is_update:
        if not data.get("student_id"):
            errors.append("Student is required.")
        if not data.get("subject_id"):
            errors.append("Subject is required.")

    if "marks_obtained" in data and data.get("marks_obtained") is not None:
        try:
            marks = float(data["marks_obtained"])
            if marks < 0 or marks > 100:
                errors.append("Marks must be between 0 and 100.")
        except (ValueError, TypeError):
            errors.append("Marks must be a valid number.")
    elif not is_update:
        errors.append("Marks obtained is required.")

    return errors
