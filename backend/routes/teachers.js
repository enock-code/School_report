const express = require('express');
const bcrypt = require('bcryptjs');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// Admin: List all teachers with their assignments
router.get('/', auth(['admin', 'principal']), async (req, res) => {
  try {
    const { search, courseId, classId } = req.query;

    let query = `
      SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.gender,
             u.employee_id, u.is_active, u.created_at,
             GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') as class_names,
             GROUP_CONCAT(DISTINCT crs.name ORDER BY crs.name SEPARATOR ', ') as course_names
      FROM users u
      LEFT JOIN teacher_classes tc ON u.id = tc.teacher_id
      LEFT JOIN classes c ON tc.class_id = c.id
      LEFT JOIN teacher_courses tcc ON u.id = tcc.teacher_id
      LEFT JOIN courses crs ON tcc.course_id = crs.id
      WHERE u.role = 'teacher'
    `;

    const params = [];

    if (search) {
      query += ` AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.employee_id LIKE ? OR u.email LIKE ?)`;
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    query += ` GROUP BY u.id ORDER BY u.first_name, u.last_name`;

    const [teachers] = await promisePool.query(query, params);
    res.json(teachers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Create new teacher
router.post('/', auth(['admin']), async (req, res) => {
  const connection = await promisePool.getConnection();
  try {
    await connection.beginTransaction();

    const { email, password, firstName, lastName, phone, gender, classIds, subjectIds, courseIds } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ message: 'Required fields missing' });
    }

    const [existing] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await connection.query(
      'INSERT INTO users (email, password, role, first_name, last_name, phone, gender) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [email, hashedPassword, 'teacher', firstName, lastName, phone || null, gender || null]
    );

    const userId = result.insertId;
    const employeeId = `TCH${userId.toString().padStart(4, '0')}`;
    await connection.query('UPDATE users SET employee_id = ? WHERE id = ?', [employeeId, userId]);

    // Assign classes
    if (Array.isArray(classIds) && classIds.length > 0) {
      const classValues = classIds.map(classId => [userId, classId]);
      await connection.query('INSERT INTO teacher_classes (teacher_id, class_id) VALUES ?', [classValues]);
      // Auto-assign teacher to unassigned class_subjects for these classes
      await connection.query(
        'UPDATE class_subjects SET teacher_id = ? WHERE class_id IN (?) AND teacher_id IS NULL',
        [userId, classIds]
      );
    }

    // Assign subjects
    if (Array.isArray(subjectIds) && subjectIds.length > 0) {
      const subjectValues = subjectIds.map(subjectId => [userId, subjectId]);
      await connection.query('INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES ?', [subjectValues]);
    }

    // Assign courses
    if (Array.isArray(courseIds) && courseIds.length > 0) {
      const courseValues = courseIds.map(courseId => [userId, courseId]);
      await connection.query('INSERT INTO teacher_courses (teacher_id, course_id) VALUES ?', [courseValues]);
    }

    await connection.commit();
    connection.release();

    res.status(201).json({ message: 'Teacher created successfully', teacherId: userId, employeeId });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update teacher
router.put('/:id', auth(['admin']), async (req, res) => {
  const connection = await promisePool.getConnection();
  try {
    await connection.beginTransaction();

    const { firstName, lastName, phone, gender, classIds, subjectIds, courseIds } = req.body;

    const [teachers] = await connection.query('SELECT id FROM users WHERE id = ? AND role = ?', [req.params.id, 'teacher']);
    if (teachers.length === 0) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    await connection.query(
      'UPDATE users SET first_name = ?, last_name = ?, phone = ?, gender = ? WHERE id = ?',
      [firstName, lastName, phone || null, gender || null, req.params.id]
    );

    // Update class assignments
    if (classIds !== undefined) {
      await connection.query('DELETE FROM teacher_classes WHERE teacher_id = ?', [req.params.id]);
      if (Array.isArray(classIds) && classIds.length > 0) {
        const classValues = classIds.map(classId => [req.params.id, classId]);
        await connection.query('INSERT INTO teacher_classes (teacher_id, class_id) VALUES ?', [classValues]);
        // Auto-assign teacher to unassigned class_subjects for these classes
        await connection.query(
          'UPDATE class_subjects SET teacher_id = ? WHERE class_id IN (?) AND teacher_id IS NULL',
          [req.params.id, classIds]
        );
      }
    }

    // Update subject assignments
    if (subjectIds !== undefined) {
      await connection.query('DELETE FROM teacher_subjects WHERE teacher_id = ?', [req.params.id]);
      if (Array.isArray(subjectIds) && subjectIds.length > 0) {
        const subjectValues = subjectIds.map(subjectId => [req.params.id, subjectId]);
        await connection.query('INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES ?', [subjectValues]);
      }
    }

    // Update course assignments
    if (courseIds !== undefined) {
      await connection.query('DELETE FROM teacher_courses WHERE teacher_id = ?', [req.params.id]);
      if (Array.isArray(courseIds) && courseIds.length > 0) {
        const courseValues = courseIds.map(courseId => [req.params.id, courseId]);
        await connection.query('INSERT INTO teacher_courses (teacher_id, course_id) VALUES ?', [courseValues]);
      }
    }

    await connection.commit();
    connection.release();

    res.json({ message: 'Teacher updated successfully' });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete teacher
router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    const [teachers] = await promisePool.query('SELECT id FROM users WHERE id = ? AND role = ?', [req.params.id, 'teacher']);
    if (teachers.length === 0) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    await promisePool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'Teacher deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Bulk delete teachers
router.post('/bulk-delete', auth(['admin']), async (req, res) => {
  try {
    const { teacherIds } = req.body;

    if (!Array.isArray(teacherIds) || teacherIds.length === 0) {
      return res.status(400).json({ message: 'No teachers selected' });
    }

    await promisePool.query('DELETE FROM users WHERE id IN (?) AND role = ?', [teacherIds, 'teacher']);
    res.json({ message: `${teacherIds.length} teachers deleted successfully` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Bulk toggle status
router.post('/bulk-toggle-status', auth(['admin']), async (req, res) => {
  try {
    const { teacherIds, activate } = req.body;

    if (!Array.isArray(teacherIds) || teacherIds.length === 0) {
      return res.status(400).json({ message: 'No teachers selected' });
    }

    await promisePool.query('UPDATE users SET is_active = ? WHERE id IN (?) AND role = ?', [activate ? 1 : 0, teacherIds, 'teacher']);
    res.json({ message: `${teacherIds.length} teachers ${activate ? 'activated' : 'suspended'} successfully` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/me/classes', auth(['teacher']), async (req, res) => {
  try {
    const [classes] = await promisePool.query(`
      SELECT c.*, at.name as term_name, at.academic_year, crs.name as course_name
      FROM classes c
      JOIN teacher_classes tc ON c.id = tc.class_id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      WHERE tc.teacher_id = ?
      ORDER BY c.name
    `, [req.user.id]);

    res.json(classes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/me/subjects', auth(['teacher']), async (req, res) => {
  try {
    const [subjects] = await promisePool.query(`
      SELECT s.* FROM subjects s
      JOIN teacher_subjects ts ON s.id = ts.subject_id
      WHERE ts.teacher_id = ?
      ORDER BY s.name
    `, [req.user.id]);

    res.json(subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/me/courses', auth(['teacher']), async (req, res) => {
  try {
    const [courses] = await promisePool.query(`
      SELECT c.* FROM courses c
      JOIN teacher_courses tcc ON c.id = tcc.course_id
      WHERE tcc.teacher_id = ?
      ORDER BY c.name
    `, [req.user.id]);

    res.json(courses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/me/students', auth(['teacher']), async (req, res) => {
  try {
    const [students] = await promisePool.query(`
      SELECT DISTINCT s.*, u.first_name, u.last_name, u.email, u.photo, c.name as class_name
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN classes c ON s.class_id = c.id
      JOIN teacher_classes tc ON c.id = tc.class_id
      WHERE tc.teacher_id = ?
      ORDER BY c.name, u.first_name, u.last_name
    `, [req.user.id]);

    res.json(students);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/me/classes/:classId/students', auth(['teacher']), async (req, res) => {
  try {
    // First verify teacher is assigned to this class
    const [teacherClass] = await promisePool.query(
      'SELECT * FROM teacher_classes WHERE teacher_id = ? AND class_id = ?',
      [req.user.id, req.params.classId]
    );

    if (teacherClass.length === 0) {
      return res.status(403).json({ message: 'You are not assigned to this class' });
    }

    const [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.email, u.photo
      FROM students s
      JOIN users u ON s.user_id = u.id
      WHERE s.class_id = ?
      ORDER BY u.first_name, u.last_name
    `, [req.params.classId]);

    res.json(students);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher dashboard data: classes with subject and student counts
router.get('/me/dashboard', auth(['teacher']), async (req, res) => {
  try {
    const [classes] = await promisePool.query(`
      SELECT c.*, crs.name as course_name, at.name as term_name, at.academic_year,
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) as student_count,
        (SELECT COUNT(*) FROM class_subjects cs WHERE cs.class_id = c.id AND cs.teacher_id = ?) as subject_count
      FROM classes c
      JOIN teacher_classes tc ON c.id = tc.class_id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      WHERE tc.teacher_id = ?
      ORDER BY c.level, c.name
    `, [req.user.id, req.user.id]);

    for (const cls of classes) {
      const [subjects] = await promisePool.query(`
        SELECT cs.id, cs.subject_id, s.name as subject_name, s.code as subject_code,
          (SELECT COUNT(*) FROM students st WHERE st.class_id = cs.class_id) as student_count,
          (SELECT COUNT(*) FROM marks m WHERE m.class_subject_id = cs.id AND m.academic_term_id = (SELECT id FROM academic_terms WHERE is_active = TRUE LIMIT 1)) as marks_count
        FROM class_subjects cs
        JOIN subjects s ON cs.subject_id = s.id
        WHERE cs.class_id = ? AND cs.teacher_id = ?
        ORDER BY s.name
      `, [cls.id, req.user.id]);
      cls.subjects = subjects;
    }

    res.json(classes);
  } catch (error) {
    console.error('Dashboard error:', error.message);
    res.status(500).json({ message: 'Failed to load dashboard data. Check database connection.' });
  }
});

router.get('/me/class-subjects', auth(['teacher']), async (req, res) => {
  try {
    const [classSubjects] = await promisePool.query(`
      SELECT cs.*, s.name as subject_name, s.code as subject_code,
             c.name as class_name, c.level as class_level
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      JOIN classes c ON cs.class_id = c.id
      WHERE cs.teacher_id = ?
      ORDER BY c.name, s.name
    `, [req.user.id]);

    res.json(classSubjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', auth(['admin', 'principal']), async (req, res) => {
  try {
    const [teachers] = await promisePool.query(`
      SELECT id, email, first_name, last_name, phone, gender, employee_id, created_at
      FROM users
      WHERE id = ? AND role = 'teacher'
    `, [req.params.id]);

    if (teachers.length === 0) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    const teacher = teachers[0];

    const [subjects] = await promisePool.query(`
      SELECT s.* FROM subjects s
      JOIN teacher_subjects ts ON s.id = ts.subject_id
      WHERE ts.teacher_id = ?
    `, [teacher.id]);

    const [classes] = await promisePool.query(`
      SELECT c.* FROM classes c
      JOIN teacher_classes tc ON c.id = tc.class_id
      WHERE tc.teacher_id = ?
    `, [teacher.id]);

    const [courses] = await promisePool.query(`
      SELECT c.* FROM courses c
      JOIN teacher_courses tcc ON c.id = tcc.course_id
      WHERE tcc.teacher_id = ?
    `, [teacher.id]);

    teacher.subjects = subjects;
    teacher.classes = classes;
    teacher.courses = courses;

    res.json(teacher);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/me', auth(['teacher']), async (req, res) => {
  try {
    const { firstName, lastName, phone, gender, subjectIds, classIds, courseIds } = req.body;

    await promisePool.query(
      'UPDATE users SET first_name = ?, last_name = ?, phone = ?, gender = ? WHERE id = ?',
      [firstName, lastName, phone, gender, req.user.id]
    );

    if (subjectIds !== undefined) {
      await promisePool.query('DELETE FROM teacher_subjects WHERE teacher_id = ?', [req.user.id]);
      if (Array.isArray(subjectIds) && subjectIds.length > 0) {
        const subjectValues = subjectIds.map(subjectId => [req.user.id, subjectId]);
        await promisePool.query(
          'INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES ?',
          [subjectValues]
        );
      }
    }

    if (classIds !== undefined) {
      await promisePool.query('DELETE FROM teacher_classes WHERE teacher_id = ?', [req.user.id]);
      if (Array.isArray(classIds) && classIds.length > 0) {
        const classValues = classIds.map(classId => [req.user.id, classId]);
        await promisePool.query(
          'INSERT INTO teacher_classes (teacher_id, class_id) VALUES ?',
          [classValues]
        );
        await promisePool.query(
          'UPDATE class_subjects SET teacher_id = ? WHERE class_id IN (?) AND teacher_id IS NULL',
          [req.user.id, classIds]
        );
      }
    }

    if (courseIds !== undefined) {
      await promisePool.query('DELETE FROM teacher_courses WHERE teacher_id = ?', [req.user.id]);
      if (Array.isArray(courseIds) && courseIds.length > 0) {
        const courseValues = courseIds.map(courseId => [req.user.id, courseId]);
        await promisePool.query(
          'INSERT INTO teacher_courses (teacher_id, course_id) VALUES ?',
          [courseValues]
        );
      }
    }

    res.json({ message: 'Teacher profile updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
