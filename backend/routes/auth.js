const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password, studentId } = req.body;

    let query, params;

    if (studentId) {
      query = `
        SELECT u.*, s.student_id, s.class_id FROM users u
        LEFT JOIN students s ON u.id = s.user_id
        WHERE s.student_id = ?
      `;
      params = [studentId];
    } else {
      query = `
        SELECT u.*, s.student_id, s.class_id FROM users u
        LEFT JOIN students s ON u.id = s.user_id
        WHERE u.email = ?
      `;
      params = [email];
    }

    const [users] = await promisePool.query(query, params);

    if (users.length === 0) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, firstName: user.first_name, lastName: user.last_name },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.first_name,
        lastName: user.last_name,
        photo: user.photo,
        studentId: user.student_id || null,
        classId: user.class_id || null
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/register', async (req, res) => {
  console.log('=== REGISTER V12 - Simplified Student Registration ===');
  const connection = await promisePool.getConnection();

  try {
    await connection.beginTransaction();

    const { password, role, firstName, lastName, gender, studentId: manualStudentId, course, grade, className, dateOfBirth } = req.body;

    console.log('Role:', role, 'FirstName:', firstName, 'Course:', course, 'Grade:', grade, 'Class:', className);

    const isTeacher = role === 'teacher';

    if (isTeacher) {
      const { email, classIds, subjectIds, courseIds } = req.body;
      if (!email) {
        await connection.rollback();
        connection.release();
        return res.status(400).json({ message: 'Email is required for teachers' });
      }

      const [existing] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existing.length > 0) {
        await connection.rollback();
        connection.release();
        return res.status(400).json({ message: 'Email already exists' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const [result] = await connection.query(
        'INSERT INTO users (email, password, role, first_name, last_name, gender) VALUES (?, ?, ?, ?, ?, ?)',
        [email, hashedPassword, 'teacher', firstName, lastName, gender || null]
      );
      const userId = result.insertId;

      const employeeId = `TCH${userId.toString().padStart(4, '0')}`;
      await connection.query('UPDATE users SET employee_id = ? WHERE id = ?', [employeeId, userId]);

      if (Array.isArray(courseIds) && courseIds.length > 0) {
        const courseValues = courseIds.map(courseId => [userId, courseId]);
        await connection.query('INSERT INTO teacher_courses (teacher_id, course_id) VALUES ?', [courseValues]);
      }

      if (Array.isArray(classIds) && classIds.length > 0) {
        const classValues = classIds.map(classId => [userId, classId]);
        await connection.query('INSERT INTO teacher_classes (teacher_id, class_id) VALUES ?', [classValues]);
        await connection.query(
          'UPDATE class_subjects SET teacher_id = ? WHERE class_id IN (?) AND teacher_id IS NULL',
          [userId, classIds]
        );
      }

      if (Array.isArray(subjectIds) && subjectIds.length > 0) {
        const subjectValues = subjectIds.map(subjectId => [userId, subjectId]);
        await connection.query('INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES ?', [subjectValues]);
      }

      await connection.commit();
      connection.release();

      return res.status(201).json({
        message: 'Teacher registered successfully',
        userId,
        employeeId
      });
    }

    // Student registration (simplified)
    if (!firstName || !lastName || !password || !gender || !course || !grade || !className) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ message: 'Missing required fields: firstName, lastName, password, gender, course, grade, className' });
    }

    // Find course by code
    const [courses] = await connection.query('SELECT id FROM courses WHERE code = ?', [course]);
    if (courses.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ message: 'Invalid course. Use: IT, BIO, ECO, PRI, SEC' });
    }
    const courseId = courses[0].id;

    // Get or create active academic term
    let [terms] = await connection.query('SELECT id FROM academic_terms WHERE is_active = TRUE LIMIT 1');
    let termId;
    if (terms.length === 0) {
      const [termResult] = await connection.query(
        'INSERT INTO academic_terms (name, academic_year, term, is_active) VALUES (?, ?, ?, ?)',
        ['Current Term', new Date().getFullYear().toString(), 1, true]
      );
      termId = termResult.insertId;
    } else {
      termId = terms[0].id;
    }

    // Find or create class
    let [classes] = await connection.query(
      'SELECT id FROM classes WHERE level = ? AND name = ? AND course_id = ? AND academic_term_id = ?',
      [grade, className, courseId, termId]
    );
    let classId;
    if (classes.length === 0) {
      const [classResult] = await connection.query(
        'INSERT INTO classes (name, level, course_id, academic_term_id) VALUES (?, ?, ?, ?)',
        [className, grade, courseId, termId]
      );
      classId = classResult.insertId;
    } else {
      classId = classes[0].id;
    }

    // Auto-create class_subjects for ALL subjects matching this course
    const [courseData] = await connection.query('SELECT code FROM courses WHERE id = ?', [courseId]);
    const courseCode = courseData[0]?.code || '';
    const [existingSubjects] = await connection.query(
      'SELECT subject_id FROM class_subjects WHERE class_id = ?',
      [classId]
    );
    const existingSubjectIds = new Set(existingSubjects.map(s => s.subject_id));
    // Find subjects whose code starts with the course code (e.g., IT101, IT102 for course IT)
    const [courseSubjects] = await connection.query(
      'SELECT id FROM subjects WHERE code LIKE CONCAT(?, "%")',
      [courseCode]
    );
    for (const subj of courseSubjects) {
      if (!existingSubjectIds.has(subj.id)) {
        await connection.query(
          'INSERT IGNORE INTO class_subjects (class_id, subject_id) VALUES (?, ?)',
          [classId, subj.id]
        );
      }
    }

    // Auto-assign teachers to class_subjects — match by subject expertise first, then fallback
    const [unassignedSubjects] = await connection.query(
      'SELECT cs.id, cs.subject_id FROM class_subjects cs WHERE cs.class_id = ? AND cs.teacher_id IS NULL',
      [classId]
    );

    if (unassignedSubjects.length > 0) {
      for (const cs of unassignedSubjects) {
        let teacherId = null;

        // Priority 1: Teacher who teaches this subject (via teacher_subjects)
        const [subjectTeachers] = await connection.query(`
          SELECT DISTINCT u.id FROM users u
          JOIN teacher_subjects ts ON u.id = ts.teacher_id
          WHERE ts.subject_id = ? AND u.role = 'teacher'
          LIMIT 1
        `, [cs.subject_id]);

        if (subjectTeachers.length > 0) {
          teacherId = subjectTeachers[0].id;
        }

        // Priority 2: Teacher already assigned to this class (via teacher_classes)
        if (!teacherId) {
          const [classTeachers] = await connection.query(`
            SELECT tc.teacher_id FROM teacher_classes tc
            JOIN users u ON tc.teacher_id = u.id
            WHERE tc.class_id = ? AND u.role = 'teacher'
            LIMIT 1
          `, [classId]);
          if (classTeachers.length > 0) {
            teacherId = classTeachers[0].teacher_id;
          }
        }

        // Priority 3: Any teacher in the system
        if (!teacherId) {
          const [anyTeacher] = await connection.query(
            'SELECT id FROM users WHERE role = ? LIMIT 1',
            ['teacher']
          );
          if (anyTeacher.length > 0) {
            teacherId = anyTeacher[0].id;
          }
        }

        if (teacherId) {
          await connection.query(
            'UPDATE class_subjects SET teacher_id = ? WHERE id = ?',
            [teacherId, cs.id]
          );
          await connection.query(
            'INSERT IGNORE INTO teacher_classes (teacher_id, class_id) VALUES (?, ?)',
            [teacherId, classId]
          );
        }
      }
    }

    // Auto-assign avatar based on gender
    const avatarUrl = gender === 'male' ? '/avatars/male.png' : gender === 'female' ? '/avatars/female.png' : null;

    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate unique email for students
    const studentEmail = `student_${Date.now()}_${Math.random().toString(36).slice(2, 8)}@school.local`;

    const [result] = await connection.query(
      'INSERT INTO users (email, password, role, first_name, last_name, gender, photo) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [studentEmail, hashedPassword, 'student', firstName, lastName, gender, avatarUrl]
    );
    const userId = result.insertId;

    // Auto-generate student ID
    const studentId = manualStudentId || `STU${userId.toString().padStart(4, '0')}`;

    const [studentResult] = await connection.query(
      'INSERT INTO students (user_id, student_id, class_id, date_of_birth) VALUES (?, ?, ?, ?)',
      [userId, studentId, classId, dateOfBirth || null]
    );
    const studentDbId = studentResult.insertId;

    // Create mark records for all class subjects and terms
    const [classSubjects] = await connection.query(
      'SELECT cs.id as class_subject_id FROM class_subjects cs WHERE cs.class_id = ?',
      [classId]
    );

    const [allTerms] = await connection.query(
      'SELECT id FROM academic_terms WHERE is_active = TRUE'
    );

    for (const cs of classSubjects) {
      for (const term of allTerms) {
        await connection.query(
          'INSERT IGNORE INTO marks (student_id, class_subject_id, academic_term_id, status) VALUES (?, ?, ?, ?)',
          [studentDbId, cs.class_subject_id, term.id, 'draft']
        );
      }
    }

    // Create notification for student with their ID
    await connection.query(
      'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
      [userId, 'Conta Criada com Sucesso!', 'Bem-vindo! O seu Student ID e: ' + studentId + '. Guarde este numero para fazer login.', 'registration']
    );

    // Notify admin
    const [admins] = await connection.query('SELECT id FROM users WHERE role = "admin"');
    for (const admin of admins) {
      await connection.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
        [admin.id, 'Novo Estudante Registrado', 'O estudante ' + firstName + ' ' + lastName + ' (' + studentId + ') registrou-se no sistema.', 'new_student']
      );
    }

    // Notify teachers of the class
    const [teachers] = await connection.query(
      'SELECT u.id FROM users u JOIN teacher_classes tc ON u.id = tc.teacher_id WHERE tc.class_id = ? AND u.role = ?',
      [classId, 'teacher']
    );

    const [classNameData] = await connection.query('SELECT name, level FROM classes WHERE id = ?', [classId]);
    const classNameText = classNameData[0] ? classNameData[0].level + ' - ' + classNameData[0].name : 'Unknown';

    for (const teacher of teachers) {
      await connection.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
        [teacher.id, 'Novo Estudante na Turma', 'O estudante ' + firstName + ' ' + lastName + ' (' + studentId + ') juntou-se a turma ' + classNameText + '.', 'new_student_class']
      );
    }

    await connection.commit();
    connection.release();

    res.status(201).json({
      message: 'Student registered successfully',
      userId,
      studentId
    });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('REGISTER ERROR:', error.message, 'Code:', error.code);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Student ID already exists' });
    }
    res.status(500).json({ message: error.message || 'Server error' });
  }
});

router.get('/me', auth(), async (req, res) => {
  try {
    const [users] = await promisePool.query(
      'SELECT id, email, role, first_name, last_name, phone, photo, gender, employee_id, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = users[0];

    if (user.role === 'teacher') {
      const [subjects] = await promisePool.query(
        `SELECT s.* FROM subjects s
         JOIN teacher_subjects ts ON s.id = ts.subject_id
         WHERE ts.teacher_id = ?`,
        [user.id]
      );

      const [classes] = await promisePool.query(
        `SELECT c.* FROM classes c
         JOIN teacher_classes tc ON c.id = tc.class_id
         WHERE tc.teacher_id = ?`,
        [user.id]
      );

      const [courses] = await promisePool.query(
        `SELECT c.* FROM courses c
         JOIN teacher_courses tcc ON c.id = tcc.course_id
         WHERE tcc.teacher_id = ?`,
        [user.id]
      );

      user.subjects = subjects;
      user.classes = classes;
      user.courses = courses;
    }

    if (user.role === 'student') {
      const [students] = await promisePool.query(
        'SELECT student_id, class_id FROM students WHERE user_id = ?',
        [user.id]
      );
      if (students.length > 0) {
        user.studentId = students[0].student_id;
        user.classId = students[0].class_id;
      }
    }

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
