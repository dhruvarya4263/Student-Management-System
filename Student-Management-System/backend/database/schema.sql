-- =========================================================
-- Student Management System - Database Schema
-- =========================================================
-- Run this file first to create the database and all tables.
-- Usage (MySQL CLI):
--     mysql -u root -p < schema.sql
-- =========================================================

DROP DATABASE IF EXISTS student_management_system;
CREATE DATABASE student_management_system;
USE student_management_system;

-- ---------------------------------------------------------
-- Table: students
-- ---------------------------------------------------------
CREATE TABLE students (
    student_id      INT AUTO_INCREMENT PRIMARY KEY,
    roll_number     VARCHAR(20)  NOT NULL UNIQUE,
    first_name      VARCHAR(50)  NOT NULL,
    last_name       VARCHAR(50)  NOT NULL,
    email           VARCHAR(100) NOT NULL UNIQUE,
    phone           VARCHAR(15)  NOT NULL,
    date_of_birth   DATE         NULL,
    gender          ENUM('Male', 'Female', 'Other') NULL,
    address         VARCHAR(255) NULL,
    class_name      VARCHAR(20)  NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Table: subjects
-- ---------------------------------------------------------
CREATE TABLE subjects (
    subject_id      INT AUTO_INCREMENT PRIMARY KEY,
    subject_code    VARCHAR(20)  NOT NULL UNIQUE,
    subject_name    VARCHAR(100) NOT NULL,
    max_marks       INT NOT NULL DEFAULT 100,
    credits         INT NOT NULL DEFAULT 4,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Table: marks  (One student -> Many marks, One subject -> Many marks)
-- ---------------------------------------------------------
CREATE TABLE marks (
    mark_id         INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT NOT NULL,
    subject_id      INT NOT NULL,
    marks_obtained  DECIMAL(5,2) NOT NULL,
    exam_type       VARCHAR(30) NOT NULL DEFAULT 'Final',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_marks_student
        FOREIGN KEY (student_id) REFERENCES students(student_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_marks_subject
        FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_student_subject_exam UNIQUE (student_id, subject_id, exam_type),
    CONSTRAINT chk_marks_range CHECK (marks_obtained >= 0 AND marks_obtained <= 100)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- Table: results (One student -> Many results, one per generation)
-- Stores a computed snapshot: total, percentage, grade, status
-- ---------------------------------------------------------
CREATE TABLE results (
    result_id       INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT NOT NULL,
    total_marks     DECIMAL(6,2) NOT NULL,
    max_total_marks DECIMAL(6,2) NOT NULL,
    percentage      DECIMAL(5,2) NOT NULL,
    grade           VARCHAR(5)  NOT NULL,
    status          ENUM('Pass', 'Fail') NOT NULL,
    generated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_results_student
        FOREIGN KEY (student_id) REFERENCES students(student_id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- Helpful indexes for search / lookups
CREATE INDEX idx_students_name ON students (first_name, last_name);
CREATE INDEX idx_subjects_name ON subjects (subject_name);
CREATE INDEX idx_marks_student ON marks (student_id);
CREATE INDEX idx_marks_subject ON marks (subject_id);
CREATE INDEX idx_results_student ON results (student_id);
