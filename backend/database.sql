-- Sistema de Gestão E Lançamento de Notas Database
-- Compatible with MySQL 8.0+

-- Create Database
CREATE DATABASE IF NOT EXISTS school_reports;
USE school_reports;

-- Users Table
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'teacher', 'principal', 'student', 'parent') NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  photo VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Academic Terms Table
CREATE TABLE IF NOT EXISTS academic_terms (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  term INT NOT NULL,
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Classes Table
CREATE TABLE IF NOT EXISTS classes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  level VARCHAR(50) NOT NULL,
  academic_term_id INT,
  teacher_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id),
  FOREIGN KEY (teacher_id) REFERENCES users(id)
);

-- Subjects Table
CREATE TABLE IF NOT EXISTS subjects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Class Subjects Table
CREATE TABLE IF NOT EXISTS class_subjects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  class_id INT NOT NULL,
  subject_id INT NOT NULL,
  teacher_id INT,
  FOREIGN KEY (class_id) REFERENCES classes(id),
  FOREIGN KEY (subject_id) REFERENCES subjects(id),
  FOREIGN KEY (teacher_id) REFERENCES users(id),
  UNIQUE KEY unique_class_subject (class_id, subject_id)
);

-- Students Table
CREATE TABLE IF NOT EXISTS students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  student_id VARCHAR(50) UNIQUE NOT NULL,
  class_id INT,
  gender ENUM('male', 'female'),
  date_of_birth DATE,
  address TEXT,
  parent_phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- Marks Table
CREATE TABLE IF NOT EXISTS marks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  student_id INT NOT NULL,
  class_subject_id INT NOT NULL,
  academic_term_id INT NOT NULL,
  test_marks DECIMAL(5,2),
  exam_marks DECIMAL(5,2),
  attendance INT DEFAULT 0,
  total_days INT DEFAULT 0,
  comments TEXT,
  status ENUM('draft', 'published') DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (class_subject_id) REFERENCES class_subjects(id),
  FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id),
  UNIQUE KEY unique_student_marks (student_id, class_subject_id, academic_term_id)
);

-- Grading Scale Table
CREATE TABLE IF NOT EXISTS grading_scale (
  id INT PRIMARY KEY AUTO_INCREMENT,
  min_marks INT NOT NULL,
  max_marks INT NOT NULL,
  grade CHAR(1) NOT NULL,
  points DECIMAL(3,2),
  description VARCHAR(100)
);

-- School Settings Table
CREATE TABLE IF NOT EXISTS school_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  school_name VARCHAR(255),
  school_address TEXT,
  school_logo VARCHAR(500),
  principal_name VARCHAR(100),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert Initial Data
INSERT INTO grading_scale (min_marks, max_marks, grade, points, description) VALUES
(90, 100, 'A', 4.00, 'Excellent'),
(80, 89, 'B', 3.00, 'Very Good'),
(70, 79, 'C', 2.00, 'Good'),
(60, 69, 'D', 1.00, 'Pass'),
(0, 59, 'F', 0.00, 'Fail');

INSERT INTO school_settings (school_name, school_address, principal_name) VALUES
('Excellence School', '123 Education Street, Learning City', 'Dr. Principal');

INSERT INTO academic_terms (name, academic_year, term, start_date, end_date, is_active) VALUES
('Term 1 2026', '2026', 1, '2026-01-01', '2026-04-30', TRUE),
('Term 2 2026', '2026', 2, '2026-05-01', '2026-08-31', TRUE),
('Term 3 2026', '2026', 3, '2026-09-01', '2026-12-31', TRUE);

-- Insert Demo Users (password is admin123 encrypted with bcrypt)
INSERT INTO users (email, password, role, first_name, last_name) VALUES
('admin@school.com', '$2a$10$NGQYsLF1GV4q7AcjZUunxOKIlcQbtG2txl50fSt4pHyyCJ6cs6Hke', 'admin', 'Admin', 'User'),
('teacher@school.com', '$2a$10$NGQYsLF1GV4q7AcjZUunxOKIlcQbtG2txl50fSt4pHyyCJ6cs6Hke', 'teacher', 'John', 'Teacher'),
('principal@school.com', '$2a$10$NGQYsLF1GV4q7AcjZUunxOKIlcQbtG2txl50fSt4pHyyCJ6cs6Hke', 'principal', 'Jane', 'Principal');

INSERT INTO subjects (name, code) VALUES
('Mathematics', 'MATH'),
('English', 'ENG'),
('Science', 'SCI'),
('History', 'HIST'),
('Geography', 'GEO');

-- Insert sample class
INSERT INTO classes (name, level, academic_term_id, teacher_id) VALUES
('Class A', 'Form 1', 1, 2),
('Class B', 'Form 1', 1, 2);

-- Assign subjects to class
INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES
(1, 1, 2),
(1, 2, 2),
(1, 3, 2),
(1, 4, 2),
(1, 5, 2);