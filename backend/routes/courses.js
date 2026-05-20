const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [courses] = await promisePool.query('SELECT * FROM courses ORDER BY name');
    res.json(courses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', auth(), async (req, res) => {
  try {
    const { name, code, description } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO courses (name, code, description) VALUES (?, ?, ?)',
      [name, code, description]
    );
    res.json({ id: result.insertId, name, code, description });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', auth(), async (req, res) => {
  try {
    const { name, code, description } = req.body;
    await promisePool.query(
      'UPDATE courses SET name = ?, code = ?, description = ? WHERE id = ?',
      [name, code, description, req.params.id]
    );
    res.json({ message: 'Course updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth(), async (req, res) => {
  try {
    await promisePool.query('DELETE FROM courses WHERE id = ?', [req.params.id]);
    res.json({ message: 'Course deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;