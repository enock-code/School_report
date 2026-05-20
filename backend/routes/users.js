const express = require('express');
const bcrypt = require('bcryptjs');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', auth(['admin', 'principal']), async (req, res) => {
  try {
    const [users] = await promisePool.query(
      'SELECT id, email, role, first_name, last_name, phone, photo, created_at FROM users WHERE role != ?',
      ['admin']
    );
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/teachers', auth(['admin', 'principal']), async (req, res) => {
  try {
    const format = req.query.format || 'json';

    const [teachers] = await promisePool.query(`
      SELECT u.id, u.employee_id, u.email, u.first_name, u.last_name, u.phone, u.gender, u.is_active, u.created_at,
             GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') as class_names,
             GROUP_CONCAT(DISTINCT crs.name ORDER BY crs.name SEPARATOR ', ') as course_names
      FROM users u
      LEFT JOIN teacher_classes tc ON u.id = tc.teacher_id
      LEFT JOIN classes c ON tc.class_id = c.id
      LEFT JOIN teacher_courses tcc ON u.id = tcc.teacher_id
      LEFT JOIN courses crs ON tcc.course_id = crs.id
      WHERE u.role = 'teacher'
      GROUP BY u.id
      ORDER BY u.first_name, u.last_name
    `);

    if (format === 'csv') {
      const csv = [
        ['Employee ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Gender', 'Status', 'Classes', 'Courses', 'Created At'],
        ...teachers.map(t => [
          t.employee_id || '',
          t.first_name || '',
          t.last_name || '',
          t.email || '',
          t.phone || '',
          t.gender || '',
          t.is_active ? 'Active' : 'Suspended',
          t.class_names || '',
          t.course_names || '',
          t.created_at || ''
        ])
      ].map(row => row.join(',')).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=teachers_${Date.now()}.csv`);
      res.send(csv);
    } else {
      res.json(teachers);
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', auth(), async (req, res) => {
  try {
    const [users] = await promisePool.query(
      'SELECT id, email, role, first_name, last_name, phone, photo, created_at FROM users WHERE id = ?',
      [req.params.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(users[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', auth(['admin']), async (req, res) => {
  try {
    const { email, password, role, firstName, lastName, phone } = req.body;
    
    const [existing] = await promisePool.query(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      return res.status(400).json({ message: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await promisePool.query(
      'INSERT INTO users (email, password, role, first_name, last_name, phone) VALUES (?, ?, ?, ?, ?, ?)',
      [email, hashedPassword, role, firstName, lastName, phone]
    );

    res.status(201).json({ message: 'User created successfully', userId: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', auth(), async (req, res) => {
  try {
    const { firstName, lastName, phone, photo } = req.body;
    
    await promisePool.query(
      'UPDATE users SET first_name = ?, last_name = ?, phone = ?, photo = ? WHERE id = ?',
      [firstName, lastName, phone, photo, req.params.id]
    );

    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    await promisePool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle user active status (suspend/activate)
router.put('/:id/toggle-status', auth(['admin']), async (req, res) => {
  try {
    const [users] = await promisePool.query(
      'SELECT is_active FROM users WHERE id = ?',
      [req.params.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const newStatus = !users[0].is_active;
    await promisePool.query(
      'UPDATE users SET is_active = ? WHERE id = ?',
      [newStatus, req.params.id]
    );

    res.json({
      message: `User ${newStatus ? 'activated' : 'suspended'} successfully`,
      is_active: newStatus
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;