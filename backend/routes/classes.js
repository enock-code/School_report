const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [classes] = await promisePool.query(`
      SELECT c.*, CONCAT(t.first_name, ' ', t.last_name) as teacher_name,
             at.name as term_name, at.academic_year, crs.name as course_name
      FROM classes c
      LEFT JOIN users t ON c.teacher_id = t.id
      LEFT JOIN academic_terms at ON c.academic_term_id = at.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      ORDER BY c.id DESC
    `);
    res.json(classes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [classes] = await promisePool.query('SELECT * FROM classes WHERE id = ?', [req.params.id]);
    
    if (classes.length === 0) {
      return res.status(404).json({ message: 'Class not found' });
    }

    res.json(classes[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', auth(['admin']), async (req, res) => {
  try {
    const { name, level, academicTermId, teacherId, courseId } = req.body;

    const [result] = await promisePool.query(
      'INSERT INTO classes (name, level, academic_term_id, teacher_id, course_id) VALUES (?, ?, ?, ?, ?)',
      [name, level, academicTermId, teacherId, courseId]
    );

    res.status(201).json({ message: 'Class created successfully', classId: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', auth(['admin']), async (req, res) => {
  try {
    const { name, level, academicTermId, teacherId, courseId } = req.body;

    await promisePool.query(
      'UPDATE classes SET name = ?, level = ?, academic_term_id = ?, teacher_id = ?, course_id = ? WHERE id = ?',
      [name, level, academicTermId, teacherId, courseId, req.params.id]
    );

    res.json({ message: 'Class updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    await promisePool.query('DELETE FROM classes WHERE id = ?', [req.params.id]);
    res.json({ message: 'Class deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id/students', auth(), async (req, res) => {
  try {
    const [students] = await promisePool.query(`
      SELECT s.*, u.first_name, u.last_name, u.email, u.photo
      FROM students s
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.class_id = ?
      ORDER BY u.first_name, u.last_name
    `, [req.params.id]);
    res.json(students);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;