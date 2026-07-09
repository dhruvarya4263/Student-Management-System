-- =========================================================
-- Student Management System - Sample Data
-- =========================================================
-- Run this AFTER schema.sql to populate demo data.
-- Usage:
--     mysql -u root -p student_management_system < sample_data.sql
-- =========================================================

USE student_management_system;

-- ---------------------------------------------------------
-- Sample Students
-- ---------------------------------------------------------
INSERT INTO students (roll_number, first_name, last_name, email, phone, date_of_birth, gender, address, class_name)
VALUES
('STU001', 'Aarav',  'Sharma',  'aarav.sharma@example.com',  '9876543210', '2005-04-12', 'Male',   'Delhi, India',    '10th Grade'),
('STU002', 'Diya',   'Patel',   'diya.patel@example.com',    '9876543211', '2005-07-23', 'Female', 'Mumbai, India',   '10th Grade'),
('STU003', 'Vihaan', 'Reddy',   'vihaan.reddy@example.com',  '9876543212', '2005-01-05', 'Male',   'Hyderabad, India','10th Grade'),
('STU004', 'Anaya',  'Gupta',   'anaya.gupta@example.com',   '9876543213', '2005-09-18', 'Female', 'Bengaluru, India','10th Grade'),
('STU005', 'Kabir',  'Verma',   'kabir.verma@example.com',   '9876543214', '2005-11-30', 'Male',   'Pune, India',     '10th Grade');

-- ---------------------------------------------------------
-- Sample Subjects
-- ---------------------------------------------------------
INSERT INTO subjects (subject_code, subject_name, max_marks, credits)
VALUES
('MATH101', 'Mathematics', 100, 5),
('SCI101',  'Science',     100, 5),
('ENG101',  'English',     100, 4),
('SST101',  'Social Studies', 100, 4),
('CS101',   'Computer Science', 100, 4);

-- ---------------------------------------------------------
-- Sample Marks
-- (student_id / subject_id reference the auto-increment order above: 1-5 each)
-- ---------------------------------------------------------
INSERT INTO marks (student_id, subject_id, marks_obtained, exam_type) VALUES
(1, 1, 92.00, 'Final'), (1, 2, 88.00, 'Final'), (1, 3, 79.00, 'Final'), (1, 4, 85.00, 'Final'), (1, 5, 95.00, 'Final'),
(2, 1, 76.00, 'Final'), (2, 2, 82.00, 'Final'), (2, 3, 90.00, 'Final'), (2, 4, 70.00, 'Final'), (2, 5, 88.00, 'Final'),
(3, 1, 45.00, 'Final'), (3, 2, 60.00, 'Final'), (3, 3, 55.00, 'Final'), (3, 4, 40.00, 'Final'), (3, 5, 65.00, 'Final'),
(4, 1, 99.00, 'Final'), (4, 2, 94.00, 'Final'), (4, 3, 91.00, 'Final'), (4, 4, 89.00, 'Final'), (4, 5, 97.00, 'Final'),
(5, 1, 58.00, 'Final'), (5, 2, 63.00, 'Final'), (5, 3, 49.00, 'Final'), (5, 4, 55.00, 'Final'), (5, 5, 60.00, 'Final');

-- ---------------------------------------------------------
-- Sample Results (precomputed snapshot; app also recalculates live)
-- ---------------------------------------------------------
INSERT INTO results (student_id, total_marks, max_total_marks, percentage, grade, status) VALUES
(1, 439.00, 500.00, 87.80, 'A',  'Pass'),
(2, 406.00, 500.00, 81.20, 'A',  'Pass'),
(3, 265.00, 500.00, 53.00, 'D',  'Pass'),
(4, 470.00, 500.00, 94.00, 'A+', 'Pass'),
(5, 285.00, 500.00, 57.00, 'D',  'Pass');
