const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', auth(['admin', 'principal']), async (req, res) => {
  let stats = {};
  let recentStudents = [];
  let teachersWithoutSubmission = [];
  let classesMissingGrades = [];
  let semesterStatus = [];
  let unpaidStudents = 0;

  // Isolate each query so one failure doesn't crash the entire endpoint
  try {
    const [[rows]] = await promisePool.query(`
      SELECT
        COALESCE((SELECT COUNT(*) FROM users WHERE role = 'student'), 0) as totalStudents,
        COALESCE((SELECT COUNT(*) FROM users WHERE role = 'teacher'), 0) as totalTeachers,
        COALESCE((SELECT COUNT(*) FROM classes), 0) as totalClasses,
        COALESCE((SELECT COUNT(*) FROM subjects), 0) as totalSubjects,
        COALESCE((SELECT COUNT(*) FROM academic_terms WHERE is_active = TRUE), 0) as activeSemesters,
        COALESCE((SELECT COUNT(DISTINCT academic_term_id) FROM marks WHERE status = 'published'), 0) as publishedTerms,
        COALESCE((SELECT COUNT(*) FROM marks WHERE status = 'draft'), 0) as pendingMarksCount,
        COALESCE((SELECT COUNT(*) FROM marks WHERE status = 'published'), 0) as publishedMarksCount,
        COALESCE((SELECT COUNT(DISTINCT student_id) FROM marks WHERE status = 'draft'), 0) as studentsWithPending,
        COALESCE((SELECT COUNT(DISTINCT student_id) FROM marks WHERE status = 'published'), 0) as studentsWithPublished
    `);
    stats = rows || {};
  } catch (error) {
    console.error('Analytics stats query failed:', error.message);
  }

  try {
    const [[{ count }]] = await promisePool.query(`
      SELECT COUNT(*) as count FROM student_fees WHERE status = 'unpaid'
    `);
    unpaidStudents = count || 0;
  } catch (error) {
    console.error('Analytics unpaidStudents query failed:', error.message);
  }

  try {
    const [rows] = await promisePool.query(`
       SELECT s.id, s.student_id, u.first_name, u.last_name, u.photo, u.created_at, u.is_active, u.email,
              COALESCE(c.name, 'Not assigned') as class_name,
              COALESCE(c.level, '—') as grade,
              COALESCE(crs.name, '—') as course_name
       FROM students s
       JOIN users u ON s.user_id = u.id
       LEFT JOIN classes c ON s.class_id = c.id
       LEFT JOIN courses crs ON c.course_id = crs.id
       ORDER BY s.id DESC LIMIT 10
    `);
    recentStudents = rows || [];
  } catch (error) {
    console.error('Analytics recentStudents query failed:', error.message);
  }

  try {
    const [rows] = await promisePool.query(`
      SELECT DISTINCT u.id, u.first_name, u.last_name, u.email
      FROM users u
      LEFT JOIN teacher_classes tc ON u.id = tc.teacher_id
      LEFT JOIN classes c ON tc.class_id = c.id
      LEFT JOIN class_subjects cs ON c.id = cs.class_id AND cs.teacher_id = u.id
      LEFT JOIN marks m ON cs.id = m.class_subject_id
        AND m.academic_term_id = (SELECT id FROM academic_terms WHERE is_active = TRUE LIMIT 1)
      WHERE u.role = 'teacher' AND u.is_active = TRUE
        AND m.id IS NULL
      GROUP BY u.id
      HAVING COUNT(cs.id) > 0
    `);
    teachersWithoutSubmission = rows || [];
  } catch (error) {
    console.error('Analytics teachersWithoutSubmission query failed:', error.message);
  }

  try {
    const [rows] = await promisePool.query(`
      SELECT c.id, c.name, c.level, COALESCE(crs.name, '—') as course_name,
             COUNT(DISTINCT cs.subject_id) as total_subjects,
             COUNT(DISTINCT m.id) as subjects_with_marks,
             COUNT(DISTINCT cs.subject_id) - COUNT(DISTINCT m.id) as missing_subjects
      FROM classes c
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN class_subjects cs ON c.id = cs.class_id
      LEFT JOIN marks m ON cs.id = m.class_subject_id
        AND m.academic_term_id = (SELECT id FROM academic_terms WHERE is_active = TRUE LIMIT 1)
      GROUP BY c.id
      HAVING missing_subjects > 0
      ORDER BY missing_subjects DESC
      LIMIT 10
    `);
    classesMissingGrades = rows || [];
  } catch (error) {
    console.error('Analytics classesMissingGrades query failed:', error.message);
  }

  try {
    const [rows] = await promisePool.query(`
      SELECT at.id, at.name, at.term, at.academic_year, at.is_active,
             COUNT(DISTINCT cs.id) as total_subjects,
             COUNT(DISTINCT CASE WHEN m.status = 'published' THEN m.id END) as published_count,
             COUNT(DISTINCT CASE WHEN m.status = 'draft' THEN m.id END) as draft_count
      FROM academic_terms at
      LEFT JOIN marks m ON at.id = m.academic_term_id
      LEFT JOIN class_subjects cs ON m.class_subject_id = cs.id
      GROUP BY at.id
      ORDER BY at.academic_year DESC, at.term DESC
    `);
    semesterStatus = rows || [];
  } catch (error) {
    console.error('Analytics semesterStatus query failed:', error.message);
  }

  res.json({
    totalStudents: stats.totalStudents || 0,
    totalTeachers: stats.totalTeachers || 0,
    totalClasses: stats.totalClasses || 0,
    totalSubjects: stats.totalSubjects || 0,
    activeSemesters: stats.activeSemesters || 0,
    publishedTerms: stats.publishedTerms || 0,
    pendingMarksCount: stats.pendingMarksCount || 0,
    publishedMarksCount: stats.publishedMarksCount || 0,
    studentsWithPending: stats.studentsWithPending || 0,
    studentsWithPublished: stats.studentsWithPublished || 0,
    unpaidStudents,
    recentStudents,
    teachersWithoutSubmission,
    classesMissingGrades,
    semesterStatus
  });
});

router.get('/class/:classId', auth(['admin', 'principal', 'teacher']), async (req, res) => {
  try {
    const { classId } = req.params;
    const { termId } = req.query;

    const [[classStats]] = await promisePool.query(`
      SELECT 
        (SELECT COUNT(*) FROM students WHERE class_id = ?) as studentCount,
        (SELECT COUNT(*) FROM class_subjects WHERE class_id = ?) as subjectCount
    `, [classId, classId]);

    const [subjectStats] = await promisePool.query(`
      SELECT sub.name,
        ROUND(AVG(COALESCE(m.test_marks, 0) * 0.4 + COALESCE(m.exam_marks, 0) * 0.6), 2) as avgMarks,
        ROUND(MIN(COALESCE(m.test_marks, 0) * 0.4 + COALESCE(m.exam_marks, 0) * 0.6), 2) as minMarks,
        ROUND(MAX(COALESCE(m.test_marks, 0) * 0.4 + COALESCE(m.exam_marks, 0) * 0.6), 2) as maxMarks
      FROM class_subjects cs
      JOIN subjects sub ON cs.subject_id = sub.id
      LEFT JOIN marks m ON cs.id = m.class_subject_id AND m.academic_term_id = ?
      WHERE cs.class_id = ?
      GROUP BY sub.id
    `, [termId || null, classId]);

    res.json({ ...classStats, subjectStats });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/top-students/:classId/:termId', auth(), async (req, res) => {
  try {
    const { classId, termId } = req.params;

    const [topStudents] = await promisePool.query(`
      SELECT s.id, s.student_id, u.first_name, u.last_name, u.photo,
        ROUND(AVG(m.test_marks * 0.4 + m.exam_marks * 0.6), 2) as avgMarks
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN marks m ON s.id = m.student_id
      WHERE s.class_id = ? AND m.academic_term_id = ?
      GROUP BY s.id
      ORDER BY avgMarks DESC
      LIMIT 10
    `, [classId, termId]);

    res.json(topStudents);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/failing-students/:classId/:termId', auth(['admin', 'principal', 'teacher']), async (req, res) => {
  try {
    const { classId, termId } = req.params;

    const [failing] = await promisePool.query(`
      SELECT s.id, s.student_id, u.first_name, u.last_name, u.photo,
        ROUND(AVG(m.test_marks * 0.4 + m.exam_marks * 0.6), 2) as avgMarks,
        sub.name as subject_name
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN marks m ON s.id = m.student_id
      JOIN class_subjects cs ON m.class_subject_id = cs.id
      JOIN subjects sub ON cs.subject_id = sub.id
      WHERE s.class_id = ? AND m.academic_term_id = ?
        AND (m.test_marks * 0.4 + m.exam_marks * 0.6) < 60
      GROUP BY s.id, sub.id
      ORDER BY s.id, avgMarks
    `, [classId, termId]);

    res.json(failing);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/courses', auth(), async (req, res) => {
  try {
    const [courses] = await promisePool.query(`
      SELECT 
        c.id,
        c.name,
        c.code,
        c.description,
        (SELECT COUNT(*) FROM students s JOIN classes cl ON s.class_id = cl.id WHERE cl.course_id = c.id) as studentCount,
        (SELECT COUNT(*) FROM classes cl WHERE cl.course_id = c.id) as classCount
      FROM courses c
      ORDER BY c.name
    `);

    const courseData = await Promise.all(courses.map(async (course) => {
      const [classes] = await promisePool.query(`
        SELECT id, name FROM classes WHERE course_id = ? ORDER BY name
      `, [course.id]);
      
      const studentsByClass = await Promise.all(classes.map(async (cls) => {
        const [[count]] = await promisePool.query(`
          SELECT COUNT(*) as count FROM students WHERE class_id = ?
        `, [cls.id]);
        return { ...cls, studentCount: count.count };
      }));

      return {
        ...course,
        classes,
        studentsByClass,
        totalStudents: studentsByClass.reduce((sum, c) => sum + c.studentCount, 0)
      };
    }));

    res.json(courseData);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;