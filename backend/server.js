const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./db');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const classRoutes = require('./routes/classes');
const subjectRoutes = require('./routes/subjects');
const marksRoutes = require('./routes/marks');
const reportsRoutes = require('./routes/reports');
const analyticsRoutes = require('./routes/analytics');
const studentRoutes = require('./routes/students');
const termRoutes = require('./routes/terms');
const courseRoutes = require('./routes/courses');
const teacherRoutes = require('./routes/teachers');
const directorRoutes = require('./routes/director');
const notificationRoutes = require('./routes/notifications');
const financeRoutes = require('./routes/finance');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/marks', marksRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/terms', termRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/director', directorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/finance', financeRoutes);

app.use(express.static(path.join(__dirname, '../frontend/dist')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Sistema de Gestão E Lançamento de Notas API is running' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();