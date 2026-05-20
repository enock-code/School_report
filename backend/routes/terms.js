const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', auth(), async (req, res) => {
  try {
    const [terms] = await promisePool.query('SELECT * FROM academic_terms ORDER BY academic_year DESC, term DESC');
    res.json(terms);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/active', auth(), async (req, res) => {
  try {
    const [terms] = await promisePool.query('SELECT * FROM academic_terms WHERE is_active = TRUE ORDER BY academic_year DESC, term DESC');
    res.json(terms);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', auth(['admin']), async (req, res) => {
  try {
    const { name, academicYear, term, startDate, endDate } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO academic_terms (name, academic_year, term, start_date, end_date) VALUES (?, ?, ?, ?, ?)',
      [name, academicYear, term, startDate, endDate]
    );
    res.status(201).json({ message: 'Academic term created successfully', termId: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/school-settings', auth(), async (req, res) => {
  try {
    const [settings] = await promisePool.query('SELECT * FROM school_settings LIMIT 1');
    res.json(settings[0] || {});
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/school-settings', auth(['admin']), async (req, res) => {
  try {
    const { schoolName, schoolAddress, schoolLogo, principalName, contactEmail, contactPhone } = req.body;
    await promisePool.query(
      `UPDATE school_settings SET school_name = ?, school_address = ?, school_logo = ?, 
       principal_name = ?, contact_email = ?, contact_phone = ? WHERE id = 1`,
      [schoolName, schoolAddress, schoolLogo, principalName, contactEmail, contactPhone]
    );
    res.json({ message: 'Settings updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', auth(['admin']), async (req, res) => {
  try {
    const { name, academicYear, term, startDate, endDate, isActive } = req.body;
    await promisePool.query(
      'UPDATE academic_terms SET name = ?, academic_year = ?, term = ?, start_date = ?, end_date = ?, is_active = ? WHERE id = ?',
      [name, academicYear, term, startDate, endDate, isActive, req.params.id]
    );
    res.json({ message: 'Academic term updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle semester active status (open/close)
router.put('/:id/toggle-active', auth(['admin']), async (req, res) => {
  try {
    const [terms] = await promisePool.query('SELECT id, is_active FROM academic_terms WHERE id = ?', [req.params.id]);
    if (terms.length === 0) return res.status(404).json({ message: 'Term not found' });
    const newStatus = !terms[0].is_active;
    await promisePool.query('UPDATE academic_terms SET is_active = ? WHERE id = ?', [newStatus, req.params.id]);
    res.json({ message: `Semester ${newStatus ? 'opened' : 'closed'} successfully`, is_active: newStatus });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get semester status with subject publication counts per class
router.get('/semester-status', auth(['admin', 'principal']), async (req, res) => {
  try {
    const [semesters] = await promisePool.query(`
      SELECT at.*,
        COUNT(DISTINCT cs.id) as total_class_subjects,
        COUNT(DISTINCT CASE WHEN m.status = 'published' THEN m.class_subject_id END) as published_subjects,
        COUNT(DISTINCT CASE WHEN m.status = 'draft' THEN m.class_subject_id END) as draft_subjects,
        COUNT(DISTINCT CASE WHEN m.id IS NULL THEN cs.id END) as pending_subjects
      FROM academic_terms at
      LEFT JOIN marks m ON at.id = m.academic_term_id
      LEFT JOIN class_subjects cs ON m.class_subject_id = cs.id
      GROUP BY at.id
      ORDER BY at.academic_year DESC, at.term DESC
    `);
    res.json(semesters);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get pending publication alerts per class/subject
router.get('/publication-pending', auth(['admin', 'principal']), async (req, res) => {
  try {
    const [pending] = await promisePool.query(`
      SELECT c.name as class_name, c.level, crs.name as course_name,
             s.name as subject_name, at.name as term_name, at.id as term_id
      FROM class_subjects cs
      JOIN classes c ON cs.class_id = c.id
      JOIN courses crs ON c.course_id = crs.id
      JOIN subjects s ON cs.subject_id = s.id
      CROSS JOIN academic_terms at
      WHERE at.is_active = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM marks m
          WHERE m.class_subject_id = cs.id AND m.academic_term_id = at.id AND m.status = 'published'
        )
      ORDER BY c.name, s.name
      LIMIT 50
    `);
    res.json(pending);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    await promisePool.query('DELETE FROM academic_terms WHERE id = ?', [req.params.id]);
    res.json({ message: 'Academic term deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/grading-scale', auth(), async (req, res) => {
  try {
    const [scale] = await promisePool.query('SELECT * FROM grading_scale ORDER BY min_marks DESC');
    res.json(scale);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/grading-scale', auth(['admin']), async (req, res) => {
  try {
    const { minMarks, maxMarks, grade, points, description } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO grading_scale (min_marks, max_marks, grade, points, description) VALUES (?, ?, ?, ?, ?)',
      [minMarks, maxMarks, grade, points, description]
    );
    res.status(201).json({ message: 'Grade added successfully', gradeId: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/grading-scale/:id', auth(['admin']), async (req, res) => {
  try {
    const { minMarks, maxMarks, grade, points, description } = req.body;
    await promisePool.query(
      'UPDATE grading_scale SET min_marks = ?, max_marks = ?, grade = ?, points = ?, description = ? WHERE id = ?',
      [minMarks, maxMarks, grade, points, description, req.params.id]
    );
    res.json({ message: 'Grade updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;