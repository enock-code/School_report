const express = require('express');
const PDFDocument = require('pdfkit');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');
const { enforceMarksAccess } = require('../middleware/financeAccess');

const router = express.Router();

router.get('/:studentId/:termId', auth(), async (req, res) => {
  try {
    const { studentId, termId } = req.params;

    // Check if report card is published (for students)
    if (req.user.role === 'student') {
      const [reportCards] = await promisePool.query(
        'SELECT status FROM report_cards WHERE student_id = ? AND academic_term_id = ?',
        [studentId, termId]
      );

      if (reportCards.length === 0 || reportCards[0].status !== 'published') {
        return res.status(403).json({ message: 'Report card not published yet' });
      }

      const [termInfo] = await promisePool.query('SELECT academic_year FROM academic_terms WHERE id = ?', [termId]);
      const academicYear = termInfo[0]?.academic_year || new Date().getFullYear().toString();

      // Resolve student database ID from the visible student_id string
      const [studentRows] = await promisePool.query(
        'SELECT id FROM students WHERE student_id = ?',
        [studentId]
      );
      if (studentRows.length === 0) {
        return res.status(404).json({ message: 'Student not found' });
      }
      const studentDbId = studentRows[0].id;
      const allowed = await enforceMarksAccess(studentDbId, academicYear, res);
      if (!allowed) return;
    }

    let [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.email, u.photo, u.phone,
             c.name as class_name, c.level
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN classes c ON s.class_id = c.id
      WHERE s.id = ?
    `, [studentId]);

    // If not found by id, try looking up by student_id string
    if (students.length === 0 && isNaN(studentId)) {
      [students] = await promisePool.query(`
        SELECT s.*, u.first_name, u.last_name, u.email, u.photo, u.phone,
               c.name as class_name, c.level
        FROM students s
        JOIN users u ON s.user_id = u.id
        JOIN classes c ON s.class_id = c.id
        WHERE s.student_id = ?
      `, [studentId]);
    }

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const student = students[0];

    // Get term info
    const [terms] = await promisePool.query('SELECT * FROM academic_terms WHERE id = ?', [termId]);
    const [settings] = await promisePool.query('SELECT * FROM school_settings LIMIT 1');

    const [marks] = await promisePool.query(`
      SELECT m.*, sub.name as subject_name, sub.code,
             t.first_name as teacher_first_name, t.last_name as teacher_last_name
      FROM marks m
      JOIN class_subjects cs ON m.class_subject_id = cs.id
      JOIN subjects sub ON cs.subject_id = sub.id
      LEFT JOIN users t ON cs.teacher_id = t.id
      WHERE m.student_id = ? AND m.academic_term_id = ? AND m.status = 'published'
      ORDER BY sub.name
    `, [studentId, termId]);

    // Calculate term averages per subject
    let totalMF = 0;
    const subjectMarks = marks.map(m => {
      const mac = parseFloat(m.mac) || 0;
      const npp = parseFloat(m.npp) || 0;
      const pt = parseFloat(m.pt) || 0;
      const total = (mac + npp + pt) / 3;
      totalMF += total;
      return { ...m, mac, npp, pt, total, grade: getGrade(total) };
    });

    const average = marks.length > 0 ? (totalMF / marks.length).toFixed(2) : 0;
    const overallGrade = getGrade(parseFloat(average));
    const attendance = marks.reduce((sum, m) => sum + (parseFloat(m.attendance) || 0), 0);
    const totalDays = marks.reduce((sum, m) => sum + (parseFloat(m.total_days) || 0), 0);
    const attendancePercent = totalDays > 0 ? ((attendance / totalDays) * 100).toFixed(0) : 0;

    res.json({
      student,
      marks: subjectMarks,
      term: terms[0] || {},
      settings: settings[0] || {},
      summary: {
        totalMarks: totalMF.toFixed(2),
        average,
        grade: overallGrade,
        attendance,
        totalDays,
        attendancePercent
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/pdf/:studentId/:termId', auth(), async (req, res) => {
  try {
    const { studentId, termId } = req.params;

    // Check if report card is published (for students)
    if (req.user.role === 'student') {
      const [reportCards] = await promisePool.query(
        'SELECT status FROM report_cards WHERE student_id = ? AND academic_term_id = ?',
        [studentId, termId]
      );

      if (reportCards.length === 0 || reportCards[0].status !== 'published') {
        return res.status(403).json({ message: 'Report card not published yet' });
      }

      const [termInfo] = await promisePool.query('SELECT academic_year FROM academic_terms WHERE id = ?', [termId]);
      const academicYear = termInfo[0]?.academic_year || new Date().getFullYear().toString();

      // Resolve student database ID from the visible student_id string
      const [studentRows] = await promisePool.query(
        'SELECT id FROM students WHERE student_id = ?',
        [studentId]
      );
      if (studentRows.length === 0) {
        return res.status(404).json({ message: 'Student not found' });
      }
      const studentDbId = studentRows[0].id;
      const allowed = await enforceMarksAccess(studentDbId, academicYear, res);
      if (!allowed) return;
    }

    let [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.photo,
             c.name as class_name, c.level
      FROM students s
      JOIN users u ON s.user_id = u.id
      JOIN classes c ON s.class_id = c.id
      WHERE s.id = ?
    `, [studentId]);

    // If not found by id, try looking up by student_id string
    if (students.length === 0 && isNaN(studentId)) {
      [students] = await promisePool.query(`
        SELECT s.*, u.first_name, u.last_name, u.photo,
               c.name as class_name, c.level
        FROM students s
        JOIN users u ON s.user_id = u.id
        JOIN classes c ON s.class_id = c.id
        WHERE s.student_id = ?
      `, [studentId]);
    }

    if (students.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const student = students[0];

    const [marks] = await promisePool.query(`
      SELECT m.*, sub.name as subject_name
      FROM marks m
      JOIN class_subjects cs ON m.class_subject_id = cs.id
      JOIN subjects sub ON cs.subject_id = sub.id
      WHERE m.student_id = ? AND m.academic_term_id = ? AND m.status = 'published'
      ORDER BY sub.name
    `, [studentId, termId]);

    const [terms] = await promisePool.query('SELECT * FROM academic_terms WHERE id = ?', [termId]);
    const [settings] = await promisePool.query('SELECT * FROM school_settings LIMIT 1');

    let totalMF = 0;
    const subjectMarks = marks.map(m => {
      const mac = parseFloat(m.mac) || 0;
      const npp = parseFloat(m.npp) || 0;
      const pt = parseFloat(m.pt) || 0;
      const total = (mac + npp + pt) / 3;
      totalMF += total;
      return { ...m, mac, npp, pt, total, grade: getGrade(total) };
    });

    const average = marks.length > 0 ? (totalMF / marks.length).toFixed(2) : 0;
    const overallGrade = getGrade(parseFloat(average));

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=report_${student.student_id}.pdf`);
    doc.pipe(res);

    doc.rect(0, 0, doc.page.width, 120).fill('#FFD700');
    doc.fillColor('#1F2937').fontSize(24).text(settings[0]?.school_name || 'School', 0, 40, { align: 'center' });
    doc.fontSize(12).text(settings[0]?.school_address || '', 0, 70, { align: 'center' });
    doc.text(`Report Card - ${terms[0]?.name || ''}`, 0, 90, { align: 'center' });

    doc.moveTo(50, 130).lineTo(550, 130).stroke('#E5E7EB');

    doc.fontSize(14).text('STUDENT INFORMATION', 50, 145, { underline: true });
    doc.fontSize(11);
    doc.text(`Name: ${student.first_name} ${student.last_name}`, 50, 165);
    doc.text(`Student ID: ${student.student_id}`, 300, 165);
    doc.text(`Class: ${student.class_name} - ${student.level}`, 50, 180);
    doc.text(`Academic Year: ${terms[0]?.academic_year || ''}`, 300, 180);

    const tableTop = 210;
    doc.fontSize(12).text('SUBJECT PERFORMANCE', 50, tableTop, { underline: true });

    const termName = terms[0]?.name || 'Term';

    const tableHeaderTop = tableTop + 20;
    doc.rect(50, tableHeaderTop, 500, 25).fill('#FEF3C7');
    doc.fillColor('#1F2937');
    doc.fontSize(10);
    doc.text('Subject', 55, tableHeaderTop + 8);
    doc.text('Nota (0-20)', 300, tableHeaderTop + 8);
    doc.text('Grade', 440, tableHeaderTop + 8);

    let y = tableHeaderTop + 30;
    subjectMarks.forEach((m, index) => {
      if (index % 2 === 0) {
        doc.rect(50, y - 5, 500, 20).fill('#F9FAFB');
      }
      doc.fillColor('#1F2937');
      doc.text(m.subject_name, 55, y, { width: 200 });
      doc.text(m.total.toFixed(2), 300, y, { width: 80 });
      doc.text(m.grade, 440, y, { width: 55 });
      y += 20;
    });

    y += 20;
    doc.rect(50, y, 500, 60).fill('#1F2937');
    doc.fillColor('#FFFFFF');
    doc.fontSize(11);
    doc.text(`Total: ${totalMF.toFixed(2)}`, 60, y + 10);
    doc.text(`Average: ${average}`, 200, y + 10);
    doc.text(`Grade: ${overallGrade}`, 350, y + 10);

    doc.text('Principal Signature', 400, y + 40);

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/publish', auth(['teacher', 'admin']), async (req, res) => {
  try {
    const { classId, subjectId, termId } = req.body;

    // Update marks status to published
    await promisePool.query(
      `UPDATE marks m
       JOIN students s ON m.student_id = s.id
       JOIN class_subjects cs ON m.class_subject_id = cs.id
       SET m.status = 'published'
       WHERE s.class_id = ? AND cs.subject_id = ? AND m.academic_term_id = ?`,
      [classId, subjectId, termId]
    );

    // Create notifications for students
    const [students] = await promisePool.query(
      `SELECT s.id, s.user_id, sub.name as subject_name
       FROM students s
       JOIN class_subjects cs ON s.class_id = cs.class_id
       JOIN subjects sub ON cs.subject_id = sub.id
       WHERE s.class_id = ? AND cs.subject_id = ?`,
      [classId, subjectId]
    );

    for (const student of students) {
      await promisePool.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
        [student.user_id, 'Grades Published', `Your grades for ${student.subject_name} have been published`, 'grades_published']
      );
    }

    res.json({ message: 'Reports published successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

function getGrade(marks) {
  if (marks >= 17) return 'A';
  if (marks >= 14) return 'B';
  if (marks >= 10) return 'C';
  if (marks >= 7) return 'D';
  return 'F';
}

module.exports = router;