const mysql = require('mysql2');
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

async function seedAssignments() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'school_reports',
    waitForConnections: true,
    connectionLimit: 1,
    queueLimit: 0
  });

  const promisePool = pool.promise();
  const connection = await promisePool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Find all classes that have NO class_subjects
    const [orphanClasses] = await connection.query(`
      SELECT c.id, c.name, c.level, c.course_id, cr.code as course_code
      FROM classes c
      JOIN courses cr ON c.course_id = cr.id
      WHERE NOT EXISTS (SELECT 1 FROM class_subjects cs WHERE cs.class_id = c.id)
    `);
    console.log(`Found ${orphanClasses.length} classes with no class_subjects`);

    // 2. Find teachers
    const [teachers] = await connection.query('SELECT id FROM users WHERE role = ?', ['teacher']);
    console.log(`Found ${teachers.length} teachers`);
    const teacherId = teachers.length > 0 ? teachers[0].id : null;

    // 3. For each orphan class, create class_subjects for all matching subjects
    for (const cls of orphanClasses) {
      console.log(`Processing class ${cls.id} (${cls.name} - ${cls.course_code})`);

      const [courseSubjects] = await connection.query(
        'SELECT id FROM subjects WHERE code LIKE CONCAT(?, "%")',
        [cls.course_code]
      );

      for (const subj of courseSubjects) {
        await connection.query(
          'INSERT IGNORE INTO class_subjects (class_id, subject_id) VALUES (?, ?)',
          [cls.id, subj.id]
        );
      }
      console.log(`  Created ${courseSubjects.length} class_subjects for class ${cls.id}`);

      // Assign teacher if available
      if (teacherId) {
        await connection.query(
          'INSERT IGNORE INTO teacher_classes (teacher_id, class_id) VALUES (?, ?)',
          [teacherId, cls.id]
        );
        await connection.query(
          'UPDATE class_subjects SET teacher_id = ? WHERE class_id = ? AND teacher_id IS NULL',
          [teacherId, cls.id]
        );
        console.log(`  Assigned teacher ${teacherId} to class ${cls.id}`);
      }
    }

    // 4. Also ensure ALL classes have teacher_classes links
    const [allClasses] = await connection.query('SELECT id FROM classes');
    for (const cls of allClasses) {
      if (teacherId) {
        await connection.query(
          'INSERT IGNORE INTO teacher_classes (teacher_id, class_id) VALUES (?, ?)',
          [teacherId, cls.id]
        );
      }
    }

    if (teacherId) {
      // Also update any class_subjects with NULL teacher_id
      await connection.query(
        'UPDATE class_subjects SET teacher_id = ? WHERE teacher_id IS NULL',
        [teacherId]
      );
    }

    // 5. Create marks entries for all existing students
    const [students] = await connection.query(
      'SELECT id, class_id FROM students'
    );

    const [allTerms] = await connection.query(
      'SELECT id FROM academic_terms WHERE is_active = TRUE'
    );

    for (const student of students) {
      const [classSubjects] = await connection.query(
        'SELECT id FROM class_subjects WHERE class_id = ?',
        [student.class_id]
      );

      for (const cs of classSubjects) {
        for (const term of allTerms) {
          await connection.query(
            'INSERT IGNORE INTO marks (student_id, class_subject_id, academic_term_id, status) VALUES (?, ?, ?, ?)',
            [student.id, cs.id, term.id, 'draft']
          );
        }
      }
      console.log(`Created marks entries for student ${student.id} (${classSubjects.length} subjects x ${allTerms.length} terms)`);
    }

    await connection.commit();
    console.log('\n=== Seed complete ===');
    console.log(`- Created class_subjects for ${orphanClasses.length} orphan classes`);
    console.log(`- Assigned teacher ${teacherId || 'NONE'} to all classes`);
    console.log(`- Created marks entries for ${students.length} students`);

  } catch (error) {
    await connection.rollback();
    console.error('Seed failed:', error.message);
  } finally {
    connection.release();
    pool.end();
  }
}

seedAssignments();
