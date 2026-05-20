const express = require('express');
const bcrypt = require('bcryptjs');
const xlsx = require('xlsx');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');
const { enforceMarksAccess } = require('../middleware/financeAccess');
const multer = require('multer');
const path = require('path');

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

router.get('/', auth(['admin', 'principal', 'teacher']), async (req, res) => {
  try {
    const { classId, courseId, search, academic_year, grade, paymentStatus, accountStatus } = req.query;
    
    let query = `
      SELECT s.*, u.first_name, u.last_name, u.email, u.photo, u.gender,
             c.name as class_name, c.level as grade_level, crs.name as course_name, at.academic_year,
             COUNT(sf.id) as total_months,
             SUM(CASE WHEN sf.status = 'paid' THEN 1 ELSE 0 END) as paid_months,
             SUM(CASE WHEN sf.status = 'unpaid' THEN 1 ELSE 0 END) as unpaid_months,
             MAX(sf.status) as latest_payment_status
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      LEFT JOIN student_fees sf ON s.id = sf.student_id AND (sf.academic_year = ? OR ? IS NULL)
    `;
    const params = [academic_year, academic_year];
    let whereAdded = false;

    if (academic_year) {
      query += ' WHERE at.academic_year = ?';
      params.push(academic_year);
      whereAdded = true;
    }

    if (courseId) {
      query += whereAdded ? ' AND crs.id = ?' : ' WHERE crs.id = ?';
      params.push(courseId);
      whereAdded = true;
    }

    if (classId) {
      query += whereAdded ? ' AND s.class_id = ?' : ' WHERE s.class_id = ?';
      params.push(classId);
      whereAdded = true;
    }

    if (grade) {
      query += whereAdded ? ' AND c.level = ?' : ' WHERE c.level = ?';
      params.push(grade);
      whereAdded = true;
    }

    if (search) {
      query += whereAdded ? ' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR s.student_id LIKE ?)' : ' WHERE (u.first_name LIKE ? OR u.last_name LIKE ? OR s.student_id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' GROUP BY s.id ORDER BY u.first_name, u.last_name';

    const [students] = await promisePool.query(query, params);
    
    // Determine account status for each student
    let studentsWithStatus = students.map(student => ({
      ...student,
      account_status: !student.is_active ? 'suspended' : (student.unpaid_months > 0 ? 'payment_pending' : 'active'),
      payment_summary: `${student.paid_months}/${student.total_months} months paid`
    }));

    // Filter by payment status if specified
    if (paymentStatus) {
      studentsWithStatus = studentsWithStatus.filter(s => {
        if (paymentStatus === 'paid') return s.latest_payment_status === 'paid';
        if (paymentStatus === 'unpaid') return s.latest_payment_status === 'unpaid' || !s.latest_payment_status;
        if (paymentStatus === 'partial') return s.latest_payment_status === 'partial';
        return true;
      });
    }

    // Filter by account status if specified
    if (accountStatus) {
      studentsWithStatus = studentsWithStatus.filter(s => s.account_status === accountStatus);
    }

    res.json(studentsWithStatus);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', auth(), async (req, res) => {
  try {
    const [students] = await promisePool.query(`
       SELECT s.*, u.first_name, u.last_name, u.email, u.photo, u.gender,
              c.name as class_name, crs.name as course_name, at.academic_year
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN classes c ON s.class_id = c.id
       LEFT JOIN courses crs ON c.course_id = crs.id
       LEFT JOIN academic_terms at ON c.academic_term_id = at.id
       WHERE s.id = ?
    `, [req.params.id]);

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    res.json(students[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', auth(['admin']), async (req, res) => {
  try {
    const { studentId, classId, firstName, lastName, email, gender, dateOfBirth, address, parentPhone } = req.body;

    if (!studentId || !classId || !firstName || !lastName) {
      return res.status(400).json({ message: 'Required fields missing' });
    }

    const [existingStudent] = await promisePool.query('SELECT id FROM students WHERE student_id = ?', [studentId]);
    if (existingStudent.length > 0) {
      return res.status(400).json({ message: 'Student ID already exists' });
    }

    let userId;
    const studentEmail = email || `${studentId}@school.com`;
    const [existingUser] = await promisePool.query('SELECT id FROM users WHERE email = ?', [studentEmail]);

    if (existingUser.length > 0) {
      userId = existingUser[0].id;
    } else {
      const hashedPassword = await bcrypt.hash('student123', 10);
      const [userResult] = await promisePool.query(
        'INSERT INTO users (email, password, role, first_name, last_name) VALUES (?, ?, ?, ?, ?)',
        [studentEmail, hashedPassword, 'student', firstName, lastName]
      );
      userId = userResult.insertId;
    }

    await promisePool.query(
      'INSERT INTO students (user_id, student_id, class_id) VALUES (?, ?, ?)',
      [userId, studentId, classId]
    );

    if (address || parentPhone || gender || dateOfBirth) {
      await promisePool.query(
        'UPDATE students SET address = ?, parent_phone = ?, gender = ?, date_of_birth = ? WHERE user_id = ?',
        [address || null, parentPhone || null, gender || null, dateOfBirth || null, userId]
      );
    }

    res.status(201).json({ message: 'Student created successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
});

router.put('/:id', auth(['admin']), async (req, res) => {
  try {
    const { firstName, lastName, email, gender, dateOfBirth, address, parentPhone, classId } = req.body;
    
    const [students] = await promisePool.query('SELECT user_id FROM students WHERE id = ?', [req.params.id]);
    
    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    const userId = students[0].user_id;
    
    await promisePool.query(
      'UPDATE users SET first_name = ?, last_name = ?, email = ? WHERE id = ?',
      [firstName, lastName, email, userId]
    );
    
    await promisePool.query(
      'UPDATE students SET class_id = ?, address = ?, parent_phone = ?, gender = ?, date_of_birth = ? WHERE id = ?',
      [classId, address, parentPhone, gender, dateOfBirth, req.params.id]
    );
    
    res.json({ message: 'Student updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    const [students] = await promisePool.query('SELECT user_id FROM students WHERE id = ?', [req.params.id]);
    
    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    await promisePool.query('DELETE FROM students WHERE id = ?', [req.params.id]);
    await promisePool.query('DELETE FROM users WHERE id = ?', [students[0].user_id]);

    res.json({ message: 'Student deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/import', auth(['admin']), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const workbook = xlsx.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    const imported = [];
    const errors = [];

    for (const row of data) {
      try {
        const studentId = row.student_id || row.studentId || row.ID;
        const firstName = row.first_name || row.firstName || row['First Name'];
        const lastName = row.last_name || row.lastName || row['Last Name'];
        const email = row.email || row.email || `${studentId}@school.com`;
        const classId = row.class_id || row.classId || 1;

        if (!studentId || !firstName || !lastName) {
          errors.push({ studentId, error: 'Missing required fields' });
          continue;
        }

        const [existing] = await promisePool.query('SELECT id FROM students WHERE student_id = ?', [studentId]);
        if (existing.length > 0) {
          errors.push({ studentId, error: 'Student ID already exists' });
          continue;
        }

        const hashedPassword = await bcrypt.hash('student123', 10);
        const [userResult] = await promisePool.query(
          'INSERT INTO users (email, password, role, first_name, last_name) VALUES (?, ?, ?, ?, ?)',
          [email, hashedPassword, 'student', firstName, lastName]
        );

        await promisePool.query(
          'INSERT INTO students (user_id, student_id, class_id) VALUES (?, ?, ?)',
          [userResult.insertId, studentId, classId]
        );

        imported.push({ studentId });
      } catch (err) {
        errors.push({ row, error: err.message });
      }
    }

    res.json({ message: 'Import completed', imported: imported.length, errors });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/export/template', auth(['admin']), (req, res) => {
  try {
    const template = [
      { student_id: 'STU001', first_name: 'John', last_name: 'Doe', email: 'john@example.com', class_id: 1 },
      { student_id: 'STU002', first_name: 'Jane', last_name: 'Smith', email: 'jane@example.com', class_id: 1 }
    ];

    const worksheet = xlsx.utils.json_to_sheet(template);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Students');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=student_template.xlsx');
    res.send(xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get own student profile
router.get('/me/profile', auth(['student']), async (req, res) => {
  try {
    const [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.email, u.photo, u.gender,
             c.name as class_name, crs.name as course_name, at.academic_year, at.name as term_name
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      WHERE s.user_id = ?
    `, [req.user.id]);

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    res.json(students[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's subjects
router.get('/me/subjects', auth(['student']), async (req, res) => {
  try {
    const [students] = await promisePool.query(
      'SELECT s.class_id FROM students s WHERE s.user_id = ?',
      [req.user.id]
    );

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const classId = students[0].class_id;

    const [subjects] = await promisePool.query(`
      SELECT s.*, cs.id as class_subject_id, u.first_name as teacher_first, u.last_name as teacher_last
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      LEFT JOIN users u ON cs.teacher_id = u.id
      WHERE cs.class_id = ?
      ORDER BY s.name
    `, [classId]);

    res.json(subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's attendance
router.get('/me/attendance', auth(['student']), async (req, res) => {
  try {
    const { year } = req.query;

    const [students] = await promisePool.query(
      'SELECT s.id, s.class_id FROM students s WHERE s.user_id = ?',
      [req.user.id]
    );

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const studentId = students[0].id;
    const classId = students[0].class_id;

    // Financial access check
    const allowed = await enforceMarksAccess(studentId, year || new Date().getFullYear().toString(), res);
    if (!allowed) return;

    let query = `
      SELECT m.attendance, m.total_days,
             m.status as grade_status, m.comments,
             s.name as subject_name, s.code as subject_code,
             at.name as term_name, at.academic_year
      FROM marks m
      JOIN class_subjects cs ON m.class_subject_id = cs.id
      JOIN subjects s ON cs.subject_id = s.id
      JOIN academic_terms at ON m.academic_term_id = at.id
      WHERE m.student_id = ? AND cs.class_id = ?
    `;
    const params = [studentId, classId];

    if (year) {
      query += ' AND at.academic_year = ?';
      params.push(year);
    }

    query += ' ORDER BY at.academic_year DESC, at.name DESC, s.name';

    const [attendance] = await promisePool.query(query, params);

    res.json(attendance);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's notifications
router.get('/me/notifications', auth(['student']), async (req, res) => {
  try {
    const [notifications] = await promisePool.query(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 50
    `, [req.user.id]);

    res.json(notifications);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark notification as read
router.put('/me/notifications/:id/read', auth(['student']), async (req, res) => {
  try {
    const [result] = await promisePool.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark all notifications as read
router.put('/me/notifications/read-all', auth(['student']), async (req, res) => {
  try {
    await promisePool.query(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
      [req.user.id]
    );

    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Export students list
router.get('/export/list', auth(['admin', 'principal']), async (req, res) => {
  try {
    const { classId, courseId, search, academic_year, grade } = req.query;
    
    let query = `
      SELECT s.student_id, u.first_name, u.last_name, u.email, u.phone, u.gender, u.is_active,
             c.name as class_name, c.level as grade_level, crs.name as course_name, at.academic_year,
             s.address, s.parent_phone, s.date_of_birth
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
    `;
    const params = [];
    let whereAdded = false;

    if (academic_year) {
      query += ' WHERE at.academic_year = ?';
      params.push(academic_year);
      whereAdded = true;
    }

    if (courseId) {
      query += whereAdded ? ' AND crs.id = ?' : ' WHERE crs.id = ?';
      params.push(courseId);
      whereAdded = true;
    }

    if (classId) {
      query += whereAdded ? ' AND s.class_id = ?' : ' WHERE s.class_id = ?';
      params.push(classId);
      whereAdded = true;
    }

    if (grade) {
      query += whereAdded ? ' AND c.level = ?' : ' WHERE c.level = ?';
      params.push(grade);
      whereAdded = true;
    }

    if (search) {
      query += whereAdded ? ' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR s.student_id LIKE ?)' : ' WHERE (u.first_name LIKE ? OR u.last_name LIKE ? OR s.student_id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY crs.name, c.level, c.name, u.first_name';

    const [students] = await promisePool.query(query, params);

    // Generate CSV
    const csv = [
      ['Student ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Gender', 'Course', 'Grade', 'Class', 'Year', 'Status', 'Address', 'Parent Phone', 'Date of Birth'],
      ...students.map(s => [
        s.student_id, s.first_name, s.last_name, s.email, s.phone || '', s.gender || '', 
        s.course_name || '', s.grade_level || '', s.class_name || '', s.academic_year || '',
        s.is_active ? 'Active' : 'Suspended', s.address || '', s.parent_phone || '', s.date_of_birth || ''
      ])
    ].map(row => row.join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=students_${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's class ranking
router.get('/:studentId/ranking/:year?', auth(), async (req, res) => {
  try {
    const { studentId, year } = req.params;

    // First get the student's class_id
    const [studentInfo] = await promisePool.query(`
      SELECT s.class_id, s.id as student_db_id
      FROM students s
      WHERE s.student_id = ?
    `, [studentId]);

    if (studentInfo.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const classId = studentInfo[0].class_id;
    const studentDbId = studentInfo[0].student_db_id;

    // Financial access check
    const allowed = await enforceMarksAccess(studentDbId, year || new Date().getFullYear().toString(), res);
    if (!allowed) return;

    // Calculate GA for all students in the class using per-term averages
    // GA = average of each subject's average across all published terms
    let query = `
      SELECT s.id as student_id, s.student_id,
             u.first_name, u.last_name,
             AVG((m.mac + m.npp + m.pt) / 3) as ga
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN marks m ON s.id = m.student_id AND m.status = 'published'
      LEFT JOIN academic_terms at ON m.academic_term_id = at.id
      WHERE s.class_id = ?
    `;
    const params = [classId];

    if (year) {
      query += ' AND at.academic_year = ?';
      params.push(year);
    }

    query += ' GROUP BY s.id, s.student_id, u.first_name, u.last_name ORDER BY ga DESC';

    const [rankings] = await promisePool.query(query, params);

    // Find current student's rank
    const rank = rankings.findIndex(r => r.student_id === studentDbId) + 1;

    res.json({ rank: rank > 0 ? rank : null, total: rankings.length });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;