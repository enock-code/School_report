const mysql = require('mysql2');
require('dotenv').config();

const dbName = process.env.DB_NAME || 'school_reports';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: dbName,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

const promisePool = pool.promise();

async function initDatabase() {
  const connection = await promisePool.getConnection();
  
  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    await connection.query(`USE \`${dbName}\``);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT PRIMARY KEY AUTO_INCREMENT,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('admin', 'teacher', 'director', 'principal', 'student', 'parent') NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone VARCHAR(20),
        photo VARCHAR(500),
        gender ENUM('male', 'female', 'other'),
        employee_id VARCHAR(50) UNIQUE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Add is_active column if it doesn't exist (for existing databases)
    const [columns] = await connection.query(`
      SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'is_active'
    `, [dbName]);
    
    if (columns.length === 0) {
      await connection.query(`ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT TRUE`);
    }

    await connection.query(`
      CREATE TABLE IF NOT EXISTS academic_terms (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        academic_year VARCHAR(20) NOT NULL,
        term INT NOT NULL,
        start_date DATE,
        end_date DATE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        code VARCHAR(20) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(50) NOT NULL,
        level VARCHAR(50) NOT NULL,
        academic_term_id INT,
        teacher_id INT,
        course_id INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id),
        FOREIGN KEY (teacher_id) REFERENCES users(id),
        FOREIGN KEY (course_id) REFERENCES courses(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS subjects (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        code VARCHAR(20),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS class_subjects (
        id INT PRIMARY KEY AUTO_INCREMENT,
        class_id INT NOT NULL,
        subject_id INT NOT NULL,
        teacher_id INT,
        FOREIGN KEY (class_id) REFERENCES classes(id),
        FOREIGN KEY (subject_id) REFERENCES subjects(id),
        FOREIGN KEY (teacher_id) REFERENCES users(id),
        UNIQUE KEY unique_class_subject (class_id, subject_id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS students (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT,
        student_id VARCHAR(50) UNIQUE NOT NULL,
        class_id INT,
        gender ENUM('male', 'female'),
        date_of_birth DATE,
        address TEXT,
        parent_phone VARCHAR(20),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (class_id) REFERENCES classes(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS teacher_subjects (
        id INT PRIMARY KEY AUTO_INCREMENT,
        teacher_id INT NOT NULL,
        subject_id INT NOT NULL,
        FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
        UNIQUE KEY unique_teacher_subject (teacher_id, subject_id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS teacher_classes (
        id INT PRIMARY KEY AUTO_INCREMENT,
        teacher_id INT NOT NULL,
        class_id INT NOT NULL,
        FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
        UNIQUE KEY unique_teacher_class (teacher_id, class_id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS teacher_courses (
        id INT PRIMARY KEY AUTO_INCREMENT,
        teacher_id INT NOT NULL,
        course_id INT NOT NULL,
        FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
        UNIQUE KEY unique_teacher_course (teacher_id, course_id)
      )
    `);

    await connection.query(`
      INSERT IGNORE INTO courses (name, code, description) VALUES
      ('Information Technology', 'IT', 'Information Technology course'),
      ('Economics', 'ECO', 'Economics course'),
      ('Juridical Science', 'JUR', 'Juridical Science course'),
      ('Biology', 'BIO', 'Biology course'),
      ('Physical Science', 'PHY', 'Physical Science course'),
      ('Primary School', 'PRI', 'Primary School education'),
      ('Secondary School', 'SEC', 'Secondary School education')
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS marks (
        id INT PRIMARY KEY AUTO_INCREMENT,
        student_id INT NOT NULL,
        class_subject_id INT NOT NULL,
        academic_term_id INT NOT NULL,
        mac DECIMAL(5,2) COMMENT 'MAC - Continous Assessment',
        npp DECIMAL(5,2) COMMENT 'NPP - Practical Test',
        pt DECIMAL(5,2) COMMENT 'PT - Practical Work',
        attendance INT DEFAULT 0,
        total_days INT DEFAULT 0,
        comments TEXT,
        status ENUM('draft', 'published') DEFAULT 'draft',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id),
        FOREIGN KEY (class_subject_id) REFERENCES class_subjects(id),
        FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id),
        UNIQUE KEY unique_student_marks (student_id, class_subject_id, academic_term_id)
      )
    `);

    // Migration: drop old generated columns (mt1, mt2, mt3, mf) if they exist
    // These columns incorrectly computed (mac+npp+pt)/3 regardless of term
    const [oldCols] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'marks' AND COLUMN_NAME IN ('mf','mt3','mt2','mt1')`,
      [dbName]
    );
    if (oldCols.length > 0) {
      try {
        const dropCols = oldCols.map(c => `DROP COLUMN \`${c.COLUMN_NAME}\``).join(', ');
        await connection.query(`ALTER TABLE marks ${dropCols}`);
        console.log('Dropped old generated columns (mt1, mt2, mt3, mf) from marks table');
      } catch (err) {
        console.error('Error dropping generated columns:', err.message);
      }
    }

    await connection.query(`
      CREATE TABLE IF NOT EXISTS grading_scale (
        id INT PRIMARY KEY AUTO_INCREMENT,
        min_marks INT NOT NULL,
        max_marks INT NOT NULL,
        grade CHAR(1) NOT NULL,
        points DECIMAL(3,2),
        description VARCHAR(100)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS school_settings (
        id INT PRIMARY KEY AUTO_INCREMENT,
        school_name VARCHAR(255),
        school_address TEXT,
        school_logo VARCHAR(500),
        principal_name VARCHAR(100),
        contact_email VARCHAR(255),
        contact_phone VARCHAR(20),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await connection.query(`
      INSERT IGNORE INTO grading_scale (min_marks, max_marks, grade, points, description) VALUES
      (90, 100, 'A', 4.0, 'Excellent'),
      (80, 89, 'B', 3.0, 'Very Good'),
      (70, 79, 'C', 2.0, 'Good'),
      (60, 69, 'D', 1.0, 'Pass'),
      (0, 59, 'F', 0.0, 'Fail')
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS report_cards (
        id INT PRIMARY KEY AUTO_INCREMENT,
        student_id INT NOT NULL,
        class_id INT NOT NULL,
        academic_term_id INT NOT NULL,
        total_average DECIMAL(5,2),
        status ENUM('draft', 'pending_approval', 'approved', 'published') DEFAULT 'draft',
        director_id INT,
        director_comments TEXT,
        approved_at TIMESTAMP NULL,
        published_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
        FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id),
        FOREIGN KEY (director_id) REFERENCES users(id),
        UNIQUE KEY unique_student_term (student_id, academic_term_id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS director_approvals (
        id INT PRIMARY KEY AUTO_INCREMENT,
        director_id INT NOT NULL,
        class_id INT NOT NULL,
        academic_term_id INT NOT NULL,
        subject_id INT,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        comments TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (director_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
        FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id),
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
      )
    `);

    await connection.query(`
      INSERT IGNORE INTO school_settings (school_name, school_address, principal_name) VALUES
      ('Excellence School', '123 Education Street, Learning City', 'Dr. Principal')
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT PRIMARY KEY AUTO_INCREMENT,
        user_id INT NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT,
        type VARCHAR(50),
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS financial_settings (
        id INT PRIMARY KEY AUTO_INCREMENT,
        require_fee_for_report BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await connection.query(`
      INSERT IGNORE INTO financial_settings (require_fee_for_report) VALUES (FALSE)
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS student_financial_status (
        id INT PRIMARY KEY AUTO_INCREMENT,
        student_id INT NOT NULL,
        payment_status ENUM('paid', 'partial', 'unpaid') DEFAULT 'unpaid',
        marks_access BOOLEAN DEFAULT TRUE,
        unpaid_months INT DEFAULT 0,
        override_access BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
        UNIQUE KEY unique_student_financial (student_id)
      )
    `);

    // Migration: ensure student_financial_status has marks_access and override_access columns
    const [fsColumns] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'student_financial_status' AND COLUMN_NAME = 'marks_access'`,
      [dbName]
    );
    if (fsColumns.length === 0) {
      try {
        await connection.query('ALTER TABLE student_financial_status ADD COLUMN marks_access BOOLEAN DEFAULT TRUE AFTER payment_status');
        console.log('Added marks_access column to student_financial_status');
      } catch (err) {
        console.error('Error adding marks_access column:', err.message);
      }
    }

    const [overrideColumns] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'student_financial_status' AND COLUMN_NAME = 'override_access'`,
      [dbName]
    );
    if (overrideColumns.length === 0) {
      try {
        await connection.query('ALTER TABLE student_financial_status ADD COLUMN override_access BOOLEAN DEFAULT FALSE AFTER marks_access');
        console.log('Added override_access column to student_financial_status');
      } catch (err) {
        console.error('Error adding override_access column:', err.message);
      }
    }

    const [unpaidMonthsColumns] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'student_financial_status' AND COLUMN_NAME = 'unpaid_months'`,
      [dbName]
    );
    if (unpaidMonthsColumns.length === 0) {
      try {
        await connection.query('ALTER TABLE student_financial_status ADD COLUMN unpaid_months INT DEFAULT 0 AFTER override_access');
        console.log('Added unpaid_months column to student_financial_status');
      } catch (err) {
        console.error('Error adding unpaid_months column:', err.message);
      }
    }

    // Auto-create financial status records for existing students that lack one
    await connection.query(`
      INSERT IGNORE INTO student_financial_status (student_id, payment_status, marks_access)
      SELECT s.id, 'unpaid', TRUE
      FROM students s
      LEFT JOIN student_financial_status fs ON s.id = fs.student_id
      WHERE fs.id IS NULL
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS student_fees (
        id INT PRIMARY KEY AUTO_INCREMENT,
        student_id INT NOT NULL,
        academic_year VARCHAR(20) NOT NULL,
        month INT NOT NULL,
        amount_paid DECIMAL(10,2) DEFAULT 0,
        total_required DECIMAL(10,2) NOT NULL,
        payment_date DATE,
        status ENUM('unpaid', 'partial', 'paid') DEFAULT 'unpaid',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
        UNIQUE KEY unique_student_month (student_id, academic_year, month)
      )
    `);

    const [existingAdmin] = await connection.query("SELECT id FROM users WHERE email = 'admin@school.com'");
    if (existingAdmin.length === 0) {
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await connection.query(`
        INSERT INTO users (email, password, role, first_name, last_name) VALUES
        ('admin@school.com', ?, 'admin', 'Admin', 'User'),
        ('teacher@school.com', ?, 'teacher', 'John', 'Teacher'),
        ('principal@school.com', ?, 'principal', 'Jane', 'Principal')
      `, [hashedPassword, hashedPassword, hashedPassword]);
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { pool, promisePool, initDatabase };