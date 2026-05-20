const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [subjects] = await promisePool.query('SELECT * FROM subjects ORDER BY name');
    res.json(subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/class/:classId', async (req, res) => {
  try {
    const [subjects] = await promisePool.query(`
      SELECT s.*, cs.id as class_subject_id, cs.teacher_id,
             CONCAT(t.first_name, ' ', t.last_name) as teacher_name
      FROM subjects s
      JOIN class_subjects cs ON s.id = cs.subject_id
      LEFT JOIN users t ON cs.teacher_id = t.id
      WHERE cs.class_id = ?
      ORDER BY s.name
    `, [req.params.classId]);
    res.json(subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', auth(['admin']), async (req, res) => {
  try {
    const { name, code } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO subjects (name, code) VALUES (?, ?)',
      [name, code]
    );
    res.status(201).json({ message: 'Subject created successfully', subjectId: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/class', auth(['admin', 'teacher']), async (req, res) => {
  try {
    const { classId, subjectId, teacherId } = req.body;

    if (!classId || !subjectId) {
      return res.status(400).json({ message: 'Class and subject are required' });
    }

    const teacherIdValue = teacherId || null;

    // Check for existing assignment
    const [existing] = await promisePool.query(
      'SELECT id FROM class_subjects WHERE class_id = ? AND subject_id = ?',
      [classId, subjectId]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Subject already assigned to this class' });
    }

    const [result] = await promisePool.query(
      'INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?, ?, ?)',
      [classId, subjectId, teacherIdValue]
    );
    // Also ensure teacher is linked to this class
    if (teacherIdValue) {
      await promisePool.query(
        'INSERT IGNORE INTO teacher_classes (teacher_id, class_id) VALUES (?, ?)',
        [teacherIdValue, classId]
      );
    }
    res.status(201).json({ message: 'Subject assigned to class successfully', id: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    await promisePool.query('DELETE FROM subjects WHERE id = ?', [req.params.id]);
    res.json({ message: 'Subject deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;