const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');
const { enforceMarksAccess } = require('../middleware/financeAccess');

const router = express.Router();

router.get('/student/:studentId/:year?', auth(), async (req, res) => {
  try {
    const { studentId, year } = req.params;
    const { termId } = req.query;

    // Financial access check
    const [studentRows] = await promisePool.query(
      'SELECT id FROM students WHERE student_id = ?',
      [studentId]
    );
    if (studentRows.length > 0) {
      const allowed = await enforceMarksAccess(studentRows[0].id, year || new Date().getFullYear().toString(), res);
      if (!allowed) return;
    }

    let query = `
      SELECT m.*, sub.name as subject_name, sub.code, cs.class_id, at.name as term_name
      FROM marks m
      JOIN class_subjects cs ON m.class_subject_id = cs.id
      JOIN subjects sub ON cs.subject_id = sub.id
      JOIN students s ON m.student_id = s.id
      LEFT JOIN academic_terms at ON m.academic_term_id = at.id
      WHERE s.student_id = ? AND m.status = 'published'
    `;
    const params = [studentId];

    if (year) {
      query += ' AND at.academic_year = ?';
      params.push(year);
    }

    if (termId) {
      query += ' AND m.academic_term_id = ?';
      params.push(termId);
    }

    query += ' ORDER BY sub.name';

    const [marks] = await promisePool.query(query, params);
    res.json(marks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /student/:studentId/:year/dashboard - Aggregated marks per subject with semester isolation
// Only returns published semesters; never computes future semesters
router.get('/student/:studentId/:year/dashboard', auth(), async (req, res) => {
  try {
    const { studentId, year } = req.params;

    // Financial access check (always enforced regardless of role)
    const [studentRows] = await promisePool.query(
      'SELECT id FROM students WHERE student_id = ?',
      [studentId]
    );
    if (studentRows.length > 0) {
      const allowed = await enforceMarksAccess(studentRows[0].id, year, res);
      if (!allowed) return;
    }

    const [marks] = await promisePool.query(`
      SELECT m.*, sub.name as subject_name, sub.code, cs.id as class_subject_id,
             at.term as term_number, at.name as term_name, at.id as term_id
      FROM marks m
      JOIN class_subjects cs ON m.class_subject_id = cs.id
      JOIN subjects sub ON cs.subject_id = sub.id
      JOIN students s ON m.student_id = s.id
      JOIN academic_terms at ON m.academic_term_id = at.id
      WHERE s.student_id = ? AND at.academic_year = ? AND m.status = 'published'
      ORDER BY sub.name, at.term
    `, [studentId, year]);

    // Group marks by subject
    const subjectMap = {};
    for (const mark of marks) {
      const key = mark.class_subject_id;
      if (!subjectMap[key]) {
        subjectMap[key] = {
          subject_name: mark.subject_name,
          subject_code: mark.code,
          class_subject_id: mark.class_subject_id,
          terms: {}
        };
      }
      const mac = parseFloat(mark.mac) || 0;
      const npp = parseFloat(mark.npp) || 0;
      const pt = parseFloat(mark.pt) || 0;
      const mt = (mac + npp + pt) / 3;
      subjectMap[key].terms[mark.term_number] = {
        mt: Math.round(mt * 100) / 100,
        mac: mark.mac,
        npp: mark.npp,
        pt: mark.pt
      };
    }

    // Compute MF only when all 3 terms exist
    const result = Object.values(subjectMap).map(subject => {
      const hasTerm1 = !!subject.terms[1];
      const hasTerm2 = !!subject.terms[2];
      const hasTerm3 = !!subject.terms[3];

      let mf = null;
      if (hasTerm1 && hasTerm2 && hasTerm3) {
        mf = Math.round(((subject.terms[1].mt + subject.terms[2].mt + subject.terms[3].mt) / 3) * 100) / 100;
      }

      return {
        subject_name: subject.subject_name,
        subject_code: subject.subject_code,
        class_subject_id: subject.class_subject_id,
        terms: subject.terms,
        mf,
        has_term1: hasTerm1,
        has_term2: hasTerm2,
        has_term3: hasTerm3
      };
    });

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:classId/:subjectId/:termId', auth(['teacher', 'admin', 'principal']), async (req, res) => {
  try {
    const { classId, subjectId, termId } = req.params;

    // If teacher, verify they are assigned to this class and subject
    if (req.user.role === 'teacher') {
      const [teacherAssignment] = await promisePool.query(
        `SELECT cs.id FROM class_subjects cs
         JOIN teacher_classes tc ON cs.class_id = tc.class_id
         WHERE cs.id = ? AND tc.teacher_id = ?`,
        [subjectId, req.user.id]
      );

      if (teacherAssignment.length === 0) {
        return res.status(403).json({ message: 'You are not assigned to this class/subject' });
      }
    }

    const [students] = await promisePool.query(`
      SELECT s.id, s.student_id, u.first_name, u.last_name, u.photo,
             m.id as mark_id, m.mac, m.npp, m.pt, m.attendance, m.total_days, m.comments, m.status
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN marks m ON m.student_id = s.id AND m.class_subject_id = ? AND m.academic_term_id = ?
      WHERE s.class_id = ?
      ORDER BY u.first_name, u.last_name
    `, [subjectId, termId, classId]);

    res.json(students);
  } catch (error) {
    console.error('Error loading students/marks:', error.message);
    res.status(500).json({ message: 'Failed to load students or marks. Database query error.' });
  }
});

router.post('/', auth(['teacher']), async (req, res) => {
  try {
    const { studentId, classSubjectId, academicTermId, mac, npp, pt, attendance, totalDays, comments } = req.body;

    const [existing] = await promisePool.query(
      'SELECT id FROM marks WHERE student_id = ? AND class_subject_id = ? AND academic_term_id = ?',
      [studentId, classSubjectId, academicTermId]
    );

    let result;
    if (existing.length >0) {
      await promisePool.query(
        `UPDATE marks SET mac = ?, npp = ?, pt = ?, attendance = ?, total_days = ?, comments = ?, status = 'draft'
         WHERE student_id = ? AND class_subject_id = ? AND academic_term_id = ?`,
        [mac, npp, pt, attendance, totalDays, comments, studentId, classSubjectId, academicTermId]
      );
      result = { id: existing[0].id };
    } else {
      [result] = await promisePool.query(
        `INSERT INTO marks (student_id, class_subject_id, academic_term_id, mac, npp, pt, attendance, total_days, comments)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [studentId, classSubjectId, academicTermId, mac, npp, pt, attendance, totalDays, comments]
      );
    }

    res.status(201).json({ message: 'Marks saved successfully', markId: result.insertId || result.id });
  } catch (error) {
    console.error('Error saving single mark:', error.message);
    res.status(500).json({ message: 'Failed to save marks. Verify student assignment and input values.' });
  }
});

router.post('/bulk', auth(['teacher']), async (req, res) => {
  try {
    const { marks, status } = req.body;
    const markStatus = status || 'draft';

    // Get all class_subject_ids from the request
    const classSubjectIds = [...new Set(marks.map(m => m.classSubjectId))];

    // Verify teacher is assigned to all these class subjects
    const [assignments] = await promisePool.query(
      `SELECT cs.id FROM class_subjects cs
       JOIN teacher_classes tc ON cs.class_id = tc.class_id
       WHERE cs.id IN (?) AND tc.teacher_id = ?`,
      [classSubjectIds, req.user.id]
    );

    if (assignments.length !== classSubjectIds.length) {
      return res.status(403).json({ message: 'You are not authorized to enter marks for one or more of these subjects' });
    }

    const results = [];

    for (const mark of marks) {
      const { studentId, classSubjectId, academicTermId, mac, npp, pt, attendance, totalDays, comments } = mark;

      const [existing] = await promisePool.query(
        'SELECT id FROM marks WHERE student_id = ? AND class_subject_id = ? AND academic_term_id = ?',
        [studentId, classSubjectId, academicTermId]
      );

      if (existing.length >0) {
        await promisePool.query(
          `UPDATE marks SET mac = ?, npp = ?, pt = ?, attendance = ?, total_days = ?, comments = ?, status = ?
           WHERE student_id = ? AND class_subject_id = ? AND academic_term_id = ?`,
          [mac, npp, pt, attendance, totalDays, comments, markStatus, studentId, classSubjectId, academicTermId]
        );
      } else {
        await promisePool.query(
          `INSERT INTO marks (student_id, class_subject_id, academic_term_id, mac, npp, pt, attendance, total_days, comments, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [studentId, classSubjectId, academicTermId, mac, npp, pt, attendance, totalDays, comments, markStatus]
        );
      }
      results.push({ studentId });
    }

    res.json({ message: 'Marks saved successfully', results });
  } catch (error) {
    console.error('Error saving bulk marks:', error.message);
    res.status(500).json({ message: 'Failed to save marks. Some records may not have been saved.' });
  }
});

// Publish all marks for a class_subject + term
router.post('/publish', auth(['teacher']), async (req, res) => {
  try {
    const { classSubjectId, academicTermId } = req.body;

    const [assignment] = await promisePool.query(
      `SELECT cs.id FROM class_subjects cs
       JOIN teacher_classes tc ON cs.class_id = tc.class_id
       WHERE cs.id = ? AND tc.teacher_id = ?`,
      [classSubjectId, req.user.id]
    );

    if (assignment.length === 0) {
      return res.status(403).json({ message: 'You are not authorized to publish marks for this subject' });
    }

    const [result] = await promisePool.query(
      `UPDATE marks SET status = 'published' WHERE class_subject_id = ? AND academic_term_id = ?`,
      [classSubjectId, academicTermId]
    );

    // Notify students
    const [students] = await promisePool.query(
      `SELECT s.user_id FROM students s
       JOIN marks m ON m.student_id = s.id
       WHERE m.class_subject_id = ? AND m.academic_term_id = ?`,
      [classSubjectId, academicTermId]
    );

    const [subjectInfo] = await promisePool.query(
      'SELECT s.name FROM subjects s JOIN class_subjects cs ON cs.subject_id = s.id WHERE cs.id = ?',
      [classSubjectId]
    );
    const subjectName = subjectInfo[0]?.name || 'Subject';

    for (const student of students) {
      if (student.user_id) {
        await promisePool.query(
          'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
          [student.user_id, 'Grades Published', `Your grades for ${subjectName} have been published.`, 'grades_published']
        );
      }
    }

    res.json({ message: `Published ${result.affectedRows} marks successfully`, count: result.affectedRows });
  } catch (error) {
    console.error('Error publishing marks:', error.message);
    res.status(500).json({ message: 'Failed to publish marks. Database error.' });
  }
});

router.put('/:id', auth(['teacher']), async (req, res) => {
  try {
    const { mac, npp, pt, attendance, totalDays, comments, status } = req.body;
    const { id } = req.params;

    // Get current mark to check if status is changing to published
    const [currentMark] = await promisePool.query(
      'SELECT m.*, s.user_id, sub.name as subject_name FROM marks m JOIN students s ON m.student_id = s.id JOIN class_subjects cs ON m.class_subject_id = cs.id JOIN subjects sub ON cs.subject_id = sub.id WHERE m.id = ?',
      [id]
    );

    await promisePool.query(
      'UPDATE marks SET mac = ?, npp = ?, pt = ?, attendance = ?, total_days = ?, comments = ?, status = ? WHERE id = ?',
      [mac, npp, pt, attendance, totalDays, comments, status, id]
    );

    // Create notification if status changed to published
    if (status === 'published' && currentMark.length > 0 && currentMark[0].status !== 'published') {
      await promisePool.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
        [currentMark[0].user_id, 'Grades Published', `Your grades for ${currentMark[0].subject_name} have been published`, 'grades_published']
      );
    }

    res.json({ message: 'Mark updated successfully' });
  } catch (error) {
    console.error('Error updating mark:', error.message);
    res.status(500).json({ message: 'Failed to update the mark record.' });
  }
});

router.delete('/:id', auth(['teacher']), async (req, res) => {
  try {
    await promisePool.query('DELETE FROM marks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Mark deleted successfully' });
  } catch (error) {
    console.error('Error deleting mark:', error.message);
    res.status(500).json({ message: 'Failed to delete the mark record.' });
  }
});

module.exports = router;