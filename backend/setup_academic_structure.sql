-- Academic Structure Setup for School in Angola
-- This script creates the complete academic structure

USE school_reports;

-- Clear existing data (optional - comment out if you want to keep existing data)
-- DELETE FROM class_subjects;
-- DELETE FROM teacher_classes;
-- DELETE FROM teacher_courses;
-- DELETE FROM teacher_subjects;
-- DELETE FROM students;
-- DELETE FROM marks;
-- DELETE FROM classes;
-- DELETE FROM academic_terms;
-- DELETE FROM courses;
-- DELETE FROM subjects;

-- ==================== COURSES ====================
-- Update existing courses and add new ones
INSERT INTO courses (name, code, description) VALUES
('Information Technology', 'IT', 'Information Technology Course - 10th, 11th, 12th Grade'),
('Biological Science', 'BIO', 'Biological Science Course - 10th Grade only'),
('Economic Science', 'ECO', 'Economic Science Course - 10th, 11th, 12th Grade'),
('Secondary School', 'SEC', 'Secondary School - 7th, 8th, 9th Grade'),
('Primary School', 'PRI', 'Primary School - 1st to 6th Grade')
ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description);

-- ==================== ACADEMIC TERMS ====================
-- Create academic year 2025-2026 with terms
INSERT INTO academic_terms (name, academic_year, term, start_date, end_date, is_active) VALUES
('First Term 2025', '2025-2026', 1, '2025-09-01', '2025-12-15', FALSE),
('Second Term 2026', '2025-2026', 2, '2026-01-05', '2026-04-15', FALSE),
('Third Term 2026', '2025-2026', 3, '2026-04-27', '2026-07-30', TRUE)
ON DUPLICATE KEY UPDATE is_active=VALUES(is_active);

-- ==================== SUBJECTS ====================
-- Insert subjects for each course
INSERT INTO subjects (name, code) VALUES
-- IT Course Subjects (10th, 11th, 12th)
('Programming Fundamentals', 'IT101'),
('Web Development', 'IT102'),
('Database Systems', 'IT103'),
('Computer Networks', 'IT201'),
('Software Engineering', 'IT202'),
('Mobile Development', 'IT301'),
('AI & Machine Learning', 'IT302'),

-- Biological Science Subjects (10th)
('Biology', 'BIO101'),
('Chemistry', 'BIO102'),
('Physics', 'BIO103'),

-- Economic Science Subjects (10th, 11th, 12th)
('Economics', 'ECO101'),
('Accounting', 'ECO102'),
('Business Studies', 'ECO201'),
('Mathematics for Economics', 'ECO202'),
('Finance', 'ECO301'),

-- Secondary School Subjects (7th, 8th, 9th)
('Mathematics', 'SEC101'),
('Portuguese', 'SEC102'),
('English', 'SEC103'),
('History', 'SEC104'),
('Geography', 'SEC105'),
('Physics', 'SEC201'),
('Chemistry', 'SEC202'),
('Biology', 'SEC203'),

-- Primary School Subjects (1st to 6th)
('Mathematics', 'PRI101'),
('Portuguese', 'PRI102'),
('Science', 'PRI103'),
('Social Studies', 'PRI104'),
('Arts', 'PRI105'),
('Physical Education', 'PRI106')
ON DUPLICATE KEY UPDATE code=VALUES(code);

-- ==================== CLASSES ====================
-- Get course IDs
SET @it_course = (SELECT id FROM courses WHERE code = 'IT');
SET @bio_course = (SELECT id FROM courses WHERE code = 'BIO');
SET @eco_course = (SELECT id FROM courses WHERE code = 'ECO');
SET @sec_course = (SELECT id FROM courses WHERE code = 'SEC');
SET @pri_course = (SELECT id FROM courses WHERE code = 'PRI');

-- Get active academic term
SET @active_term = (SELECT id FROM academic_terms WHERE is_active = TRUE LIMIT 1);

-- ==================== IT COURSE CLASSES ====================
-- 10th Grade IT
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('10th A', '10th Grade', @active_term, @it_course),
('10th B', '10th Grade', @active_term, @it_course),
('10th C', '10th Grade', @active_term, @it_course),
('10th D', '10th Grade', @active_term, @it_course),
('10th E', '10th Grade', @active_term, @it_course),
('10th F', '10th Grade', @active_term, @it_course);

-- 11th Grade IT
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('11th A', '11th Grade', @active_term, @it_course),
('11th B', '11th Grade', @active_term, @it_course),
('11th C', '11th Grade', @active_term, @it_course);

-- 12th Grade IT
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('12th A', '12th Grade', @active_term, @it_course),
('12th B', '12th Grade', @active_term, @it_course);

-- ==================== BIOLOGICAL SCIENCE CLASSES ====================
-- 10th Grade BIO (A only)
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('10th A', '10th Grade', @active_term, @bio_course);

-- ==================== ECONOMIC SCIENCE CLASSES ====================
-- 10th Grade ECO
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('10th A', '10th Grade', @active_term, @eco_course);

-- 11th Grade ECO
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('11th B', '11th Grade', @active_term, @eco_course);

-- 12th Grade ECO
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('12th A', '12th Grade', @active_term, @eco_course);

-- ==================== SECONDARY SCHOOL CLASSES ====================
-- 7th Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('7th A', '7th Grade', @active_term, @sec_course),
('7th B', '7th Grade', @active_term, @sec_course);

-- 8th Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('8th A', '8th Grade', @active_term, @sec_course),
('8th B', '8th Grade', @active_term, @sec_course);

-- 9th Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('9th A', '9th Grade', @active_term, @sec_course),
('9th B', '9th Grade', @active_term, @sec_course);

-- ==================== PRIMARY SCHOOL CLASSES ====================
-- 1st Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('1st A', '1st Grade', @active_term, @pri_course),
('1st B', '1st Grade', @active_term, @pri_course);

-- 2nd Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('2nd A', '2nd Grade', @active_term, @pri_course),
('2nd B', '2nd Grade', @active_term, @pri_course);

-- 3rd Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('3rd A', '3rd Grade', @active_term, @pri_course),
('3rd B', '3rd Grade', @active_term, @pri_course);

-- 4th Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('4th A', '4th Grade', @active_term, @pri_course),
('4th B', '4th Grade', @active_term, @pri_course);

-- 5th Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('5th A', '5th Grade', @active_term, @pri_course),
('5th B', '5th Grade', @active_term, @pri_course);

-- 6th Grade
INSERT INTO classes (name, level, academic_term_id, course_id) VALUES
('6th A', '6th Grade', @active_term, @pri_course),
('6th B', '6th Grade', @active_term, @pri_course);

-- ==================== ASSIGN SUBJECTS TO CLASSES ====================
-- IT Course: Assign IT subjects to all IT classes
SET @prog_fund = (SELECT id FROM subjects WHERE code = 'IT101');
SET @web_dev = (SELECT id FROM subjects WHERE code = 'IT102');
SET @db_sys = (SELECT id FROM subjects WHERE code = 'IT103');
SET @networks = (SELECT id FROM subjects WHERE code = 'IT201');
SET @se = (SELECT id FROM subjects WHERE code = 'IT202');
SET @mobile = (SELECT id FROM subjects WHERE code = 'IT301');
SET @ai = (SELECT id FROM subjects WHERE code = 'IT302');

-- Assign to 10th IT classes
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @it_course AND c.level = '10th Grade'
AND s.code IN ('IT101', 'IT102', 'IT103');

-- Assign to 11th IT classes
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @it_course AND c.level = '11th Grade'
AND s.code IN ('IT201', 'IT202');

-- Assign to 12th IT classes
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @it_course AND c.level = '12th Grade'
AND s.code IN ('IT301', 'IT302');

-- Bio Course: Assign Bio subjects
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @bio_course
AND s.code IN ('BIO101', 'BIO102', 'BIO103');

-- Eco Course: Assign Eco subjects
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @eco_course AND c.level = '10th Grade'
AND s.code IN ('ECO101', 'ECO102');

INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @eco_course AND c.level = '11th Grade'
AND s.code IN ('ECO201', 'ECO202');

INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @eco_course AND c.level = '12th Grade'
AND s.code IN ('ECO301');

-- Secondary School: Assign subjects
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @sec_course AND c.level = '7th Grade'
AND s.code IN ('SEC101', 'SEC102', 'SEC103', 'SEC104', 'SEC105');

INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @sec_course AND c.level = '8th Grade'
AND s.code IN ('SEC101', 'SEC102', 'SEC103', 'SEC201', 'SEC202', 'SEC203');

INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @sec_course AND c.level = '9th Grade'
AND s.code IN ('SEC101', 'SEC102', 'SEC103', 'SEC201', 'SEC202', 'SEC203');

-- Primary School: Assign subjects
INSERT IGNORE INTO class_subjects (class_id, subject_id)
SELECT c.id, s.id FROM classes c, subjects s
WHERE c.course_id = @pri_course
AND s.code IN ('PRI101', 'PRI102', 'PRI103', 'PRI104', 'PRI105', 'PRI106');

-- Display summary
SELECT 'Courses created:' as '';
SELECT * FROM courses;

SELECT 'Academic Terms:' as '';
SELECT * FROM academic_terms;

SELECT 'Classes created:' as '';
SELECT c.id, c.name, c.level, co.name as course, at.academic_year
FROM classes c
JOIN courses co ON c.course_id = co.id
JOIN academic_terms at ON c.academic_term_id = at.id
ORDER BY co.name, c.level, c.name;

SELECT 'Subjects per Course:' as '';
SELECT co.name as course, COUNT(DISTINCT s.id) as subject_count
FROM courses co
LEFT JOIN subjects s ON (
  (co.code='IT' AND s.code LIKE 'IT%') OR
  (co.code='BIO' AND s.code LIKE 'BIO%') OR
  (co.code='ECO' AND s.code LIKE 'ECO%') OR
  (co.code='SEC' AND s.code LIKE 'SEC%') OR
  (co.code='PRI' AND s.code LIKE 'PRI%')
)
GROUP BY co.id;

SELECT 'Class-Subject assignments:' as '';
SELECT COUNT(*) as total_assignments FROM class_subjects;
