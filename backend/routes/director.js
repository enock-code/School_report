const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// Get director's assigned class
router.get('/my-class', auth(['director']), async (req, res) => {
  try {
    const [classes] = await promisePool.query(`
      SELECT c.*, at.name as term_name, at.academic_year, at.is_active,
             COUNT(DISTINCT s.id) as student_count,
             COUNT(DISTINCT cs.subject_id) as subject_count
      FROM classes c
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      LEFT JOIN students s ON c.id = s.class_id
      LEFT JOIN class_subjects cs ON c.id = cs.class_id
      WHERE c.teacher_id = ? AND at.is_active = TRUE
      GROUP BY c.id
    `, [req.user.id]);

    if (classes.length === 0) {
      return res.status(404).json({ message: 'No class assigned to this director' });
    }

    res.json(classes[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get students in director's class with grade status
router.get('/students', auth(['director']), async (req, res) => {
  try {
    // Get director's class
    const [classes] = await promisePool.query(
      'SELECT c.*, at.id as term_id FROM classes c JOIN academic_terms at ON c.academic_term_id = at.id WHERE c.teacher_id = ? AND at.is_active = TRUE',
      [req.user.id]
    );

    if (classes.length === 0) {
      return res.status(404).json({ message: 'No class assigned' });
    }

    const classId = classes[0].id;
    const termId = classes[0].term_id;

    // Get students with their grade status
    const [students] = await promisePool.query(`
      SELECT s.id, s.student_id, u.first_name, u.last_name,
             COUNT(DISTINCT cs.subject_id) as total_subjects,
             COUNT(DISTINCT m.id) as subjects_with_grades,
             AVG(m.test_marks * 0.4 + m.exam_marks * 0.6) as average_grade
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN class_subjects cs ON s.class_id = cs.class_id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.student_id = s.id AND m.academic_term_id = ?
      WHERE s.class_id = ?
      GROUP BY s.id
      ORDER BY u.first_name, u.last_name
    `, [termId, classId]);

    // Get missing grades alert
    const [missingGrades] = await promisePool.query(`
      SELECT s.id as student_id, u.first_name, u.last_name,
             sub.name as subject_name, sub.code as subject_code
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN class_subjects cs ON s.class_id = cs.class_id
      JOIN subjects sub ON cs.subject_id = sub.id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.student_id = s.id AND m.academic_term_id = ?
      WHERE s.class_id = ? AND m.id IS NULL
      ORDER BY u.first_name, sub.name
    `, [termId, classId]);

    // Get report card statuses
    const [reportCards] = await promisePool.query(
      'SELECT student_id, status FROM report_cards WHERE class_id = ? AND academic_term_id = ?',
      [classId, termId]
    );

    const reportCardMap = {};
    reportCards.forEach(rc => {
      reportCardMap[rc.student_id] = rc.status;
    });

    const studentsWithStatus = students.map(student => ({
      ...student,
      missing_subjects: missingGrades.filter(mg => mg.student_id === student.id).length,
      status: student.total_subjects > 0 && student.subjects_with_grades === student.total_subjects
        ? (student.average_grade >= 60 ? 'Pass' : 'Fail')
        : 'Pending',
      report_card_status: reportCardMap[student.id] || 'draft'
    }));

    res.json({
      students: studentsWithStatus,
      alerts: {
        missing_grades: missingGrades,
        missing_count: missingGrades.length
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student details with all subjects and grades
router.get('/student/:id', auth(['director']), async (req, res) => {
  try {
    // Verify student is in director's class
    const [classes] = await promisePool.query(
      'SELECT c.id FROM classes c JOIN academic_terms at ON c.academic_term_id = at.id WHERE c.teacher_id = ? AND at.is_active = TRUE',
      [req.user.id]
    );

    if (classes.length === 0) {
      return res.status(404).json({ message: 'No class assigned' });
    }

    const classId = classes[0].id;

    const [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.email, u.gender,
             c.name as class_name, crs.name as course_name, at.academic_year
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN classes c ON s.class_id = c.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      WHERE s.id = ? AND s.class_id = ?
    `, [req.params.id, classId]);

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found in your class' });
    }

    const student = students[0];

    // Get all subjects and grades
    const [grades] = await promisePool.query(`
      SELECT s.*, cs.id as class_subject_id, m.test_marks, m.exam_marks,
             m.status as grade_status, m.comments,
             (m.test_marks * 0.4 + m.exam_marks * 0.6) as final_grade,
             t.first_name as teacher_first, t.last_name as teacher_last
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.student_id = ?
      LEFT JOIN users t ON cs.teacher_id = t.id
      WHERE cs.class_id = ?
      ORDER BY s.name
    `, [student.id, classId]);

    // Calculate average
    const validGrades = grades.filter(g => g.final_grade !== null);
    const average = validGrades.length > 0
      ? validGrades.reduce((sum, g) => sum + parseFloat(g.final_grade), 0) / validGrades.length
      : null;

    res.json({
      student,
      subjects: grades,
      average: average ? parseFloat(average.toFixed(2)) : null,
      total_subjects: grades.length,
      completed_subjects: validGrades.length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Approve/reject grades for a student
router.post('/approve-grades/:studentId', auth(['director']), async (req, res) => {
  try {
    const { status, comments } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    // Verify student is in director's class
    const [classes] = await promisePool.query(
      'SELECT c.id FROM classes c JOIN academic_terms at ON c.academic_term_id = at.id WHERE c.teacher_id = ? AND at.is_active = TRUE',
      [req.user.id]
    );

    if (classes.length === 0) {
      return res.status(404).json({ message: 'No class assigned' });
    }

    const classId = classes[0].id;
    const termId = classes[0].academic_term_id;

    // Update or create report card
    const [existing] = await promisePool.query(
      'SELECT id FROM report_cards WHERE student_id = ? AND academic_term_id = ?',
      [req.params.studentId, termId]
    );

    if (existing.length > 0) {
      await promisePool.query(
        'UPDATE report_cards SET status = ?, director_id = ?, director_comments = ?, approved_at = NOW() WHERE id = ?',
        [status, req.user.id, comments, existing[0].id]
      );
    } else {
      await promisePool.query(
        'INSERT INTO report_cards (student_id, class_id, academic_term_id, status, director_id, director_comments, approved_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
        [req.params.studentId, classId, termId, status, req.user.id, comments]
      );
    }

    // Lock marks if approved
    if (status === 'approved') {
      await promisePool.query(
        'UPDATE marks SET status = "published" WHERE student_id = ? AND academic_term_id = ?',
        [req.params.studentId, termId]
      );
    }

    res.json({ message: `Grades ${status} successfully` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Generate report card data
router.get('/report-card/:studentId', auth(['director']), async (req, res) => {
  try {
    // Verify student is in director's class
    const [classes] = await promisePool.query(
      `SELECT c.id, c.name as class_name, at.academic_year, at.name as term_name, crs.name as course_name
      FROM classes c
      JOIN academic_terms at ON c.academic_term_id = at.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      WHERE c.teacher_id = ? AND at.is_active = TRUE`,
      [req.user.id]
    );

    if (classes.length === 0) {
      return res.status(404).json({ message: 'No class assigned' });
    }

    const classInfo = classes[0];
    const classId = classInfo.id;

    // Get student info
    const [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.gender
      FROM students s
      JOIN users u ON s.user_id = u.id
      WHERE s.id = ? AND s.class_id = ?
    `, [req.params.studentId, classId]);

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const student = students[0];

    // Get school settings
    const [settings] = await promisePool.query('SELECT * FROM school_settings LIMIT 1');

    // Get all subjects and grades
    const [grades] = await promisePool.query(`
      SELECT s.name as subject_name, s.code as subject_code,
             m.test_marks, m.exam_marks, m.comments,
             (m.test_marks * 0.4 + m.exam_marks * 0.6) as final_grade
      FROM class_subjects cs
      JOIN subjects s ON cs.subject_id = s.id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.student_id = ?
      WHERE cs.class_id = ?
      ORDER BY s.name
    `, [student.id, classId]);

    // Calculate average
    const validGrades = grades.filter(g => g.final_grade !== null);
    const average = validGrades.length > 0
      ? validGrades.reduce((sum, g) => sum + parseFloat(g.final_grade), 0) / validGrades.length
      : null;

    // Get report card status
    const [reportCards] = await promisePool.query(
      'SELECT * FROM report_cards WHERE student_id = ? AND class_id = ?',
      [student.id, classId]
    );

    res.json({
      student,
      class_info: classInfo,
      school: settings[0],
      subjects: grades,
      average: average ? parseFloat(average.toFixed(2)) : null,
      report_card: reportCards[0] || null,
      final_result: average >= 60 ? 'Pass' : average < 60 ? 'Fail' : 'Incomplete'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get alerts for director
router.get('/alerts', auth(['director']), async (req, res) => {
  try {
    const [classes] = await promisePool.query(
      'SELECT c.id, at.id as term_id FROM classes c JOIN academic_terms at ON c.academic_term_id = at.id WHERE c.teacher_id = ? AND at.is_active = TRUE',
      [req.user.id]
    );

    if (classes.length === 0) {
      return res.json({ alerts: [] });
    }

    const classId = classes[0].id;
    const termId = classes[0].term_id;

    // Missing grades
    const [missingGrades] = await promisePool.query(`
      SELECT COUNT(*) as count
      FROM students s
      JOIN class_subjects cs ON s.class_id = cs.class_id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.student_id = s.id AND m.academic_term_id = ?
      WHERE s.class_id = ? AND m.id IS NULL
    `, [termId, classId]);

    // Incomplete students
    const [incompleteStudents] = await promisePool.query(`
      SELECT COUNT(DISTINCT s.id) as count
      FROM students s
      JOIN class_subjects cs ON s.class_id = cs.class_id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.student_id = s.id AND m.academic_term_id = ?
      WHERE s.class_id = ? AND m.id IS NULL
    `, [termId, classId]);

    // Pending approvals
    const [pendingApprovals] = await promisePool.query(
      'SELECT COUNT(*) as count FROM report_cards WHERE class_id = ? AND academic_term_id = ? AND status = "pending_approval"',
      [classId, termId]
    );

    res.json({
      alerts: [
        { type: 'missing_grades', count: missingGrades[0].count, message: 'Missing grades from teachers' },
        { type: 'incomplete_students', count: incompleteStudents[0].count, message: 'Students with incomplete grades' },
        { type: 'pending_approvals', count: pendingApprovals[0].count, message: 'Report cards pending approval' }
      ]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
