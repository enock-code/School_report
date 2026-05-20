const express = require('express');
const { promisePool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// Get financial settings
router.get('/settings', auth(['admin']), async (req, res) => {
  try {
    const [settings] = await promisePool.query('SELECT * FROM financial_settings LIMIT 1');
    res.json(settings[0] || { require_fee_for_report: false });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update financial settings
router.put('/settings', auth(['admin']), async (req, res) => {
  try {
    const { require_fee_for_report } = req.body;
    await promisePool.query(
      'UPDATE financial_settings SET require_fee_for_report = ? WHERE id = 1',
      [require_fee_for_report]
    );
    res.json({ message: 'Financial settings updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

async function checkFinancialAccess(studentDbId, academicYear) {
  // Always check marks_access first — admin lock must work regardless of require_fee_for_report
  const [status] = await promisePool.query(
    'SELECT * FROM student_financial_status WHERE student_id = ?',
    [studentDbId]
  );

  if (status.length > 0) {
    const fs = status[0];
    // MySQL returns BOOLEAN as 0/1 (TINYINT), so check both number and boolean
    const marksAccessGranted = fs.marks_access === true || fs.marks_access === 1;
    const overrideGranted = fs.override_access === true || fs.override_access === 1;

    if (!marksAccessGranted && !overrideGranted) {
      return { canAccess: false, message: 'Results unavailable due to pending payments.', status: fs.payment_status };
    }
    if (overrideGranted) {
      return { canAccess: true, message: 'Access granted by admin override' };
    }
    if (marksAccessGranted) {
      return { canAccess: true, message: 'Marks access granted by admin' };
    }
  }

  // Now check require_fee_for_report setting for automatic payment-based blocking
  const [settings] = await promisePool.query('SELECT require_fee_for_report FROM financial_settings LIMIT 1');
  const requireFee = settings[0]?.require_fee_for_report || false;

  if (!requireFee) {
    return { canAccess: true, message: 'Fee check disabled' };
  }

  if (status.length > 0) {
    const fs = status[0];
    if (fs.payment_status === 'paid') {
      return { canAccess: true, message: 'All fees paid' };
    }
    return { canAccess: false, message: 'Payment required', status: fs.payment_status };
  }

  const [fees] = await promisePool.query(
    `SELECT * FROM student_fees 
     WHERE student_id = ? AND academic_year = ?`,
    [studentDbId, academicYear]
  );

  const allPaid = fees.length > 0 && fees.every(fee => fee.status === 'paid');
  return {
    canAccess: allPaid,
    message: allPaid ? 'All fees paid' : 'Some fees are unpaid'
  };
}

// Get student financial status (used by student dashboard)
router.get('/student/:studentId/status', auth(), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { academic_year } = req.query;
    const year = academic_year || new Date().getFullYear().toString();

    // Resolve the student's database ID from the visible student_id string
    const [studentRows] = await promisePool.query(
      'SELECT id FROM students WHERE student_id = ?',
      [studentId]
    );

    if (studentRows.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const studentDbId = studentRows[0].id;
    const access = await checkFinancialAccess(studentDbId, year);

    const [fees] = await promisePool.query(
      `SELECT * FROM student_fees 
       WHERE student_id = ? AND academic_year = ?`,
      [studentDbId, year]
    );

    res.json({
      canAccessReport: access.canAccess,
      message: access.message,
      fees
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/finance/students - List ALL students with financial status (admin panel)
router.get('/students', auth(['admin', 'principal']), async (req, res) => {
  try {
    const { search, courseId, classId, paymentStatus, marksAccessFilter } = req.query;

    let query = `
      SELECT 
        s.id, s.student_id,
        u.first_name, u.last_name, u.email, u.photo,
        c.name as class_name, c.level as grade,
        crs.name as course_name,
        COALESCE(fs.payment_status, 'unpaid') as payment_status,
        COALESCE(fs.marks_access, TRUE) as marks_access,
        COALESCE(fs.unpaid_months, 0) as unpaid_months,
        COALESCE(fs.override_access, FALSE) as override_access,
        (SELECT COUNT(*) FROM student_fees sf WHERE sf.student_id = s.id AND sf.status = 'unpaid') as unpaid_fee_months,
        (SELECT COUNT(*) FROM student_fees sf WHERE sf.student_id = s.id) as total_fee_months
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN student_financial_status fs ON s.id = fs.student_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR s.student_id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (courseId) {
      query += ' AND crs.id = ?';
      params.push(courseId);
    }

    if (classId) {
      query += ' AND s.class_id = ?';
      params.push(classId);
    }

    if (paymentStatus) {
      query += ' AND fs.payment_status = ?';
      params.push(paymentStatus);
    }

    if (marksAccessFilter === 'locked') {
      query += ' AND (fs.marks_access = FALSE OR fs.marks_access IS NULL)';
    } else if (marksAccessFilter === 'unlocked') {
      query += ' AND (fs.marks_access = TRUE OR fs.marks_access IS NULL)';
    }

    query += ' ORDER BY u.first_name, u.last_name';

    const [students] = await promisePool.query(query, params);
    res.json(students);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/finance/student/:studentId/status - Update payment status
router.put('/student/:studentId/status', auth(['admin']), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { payment_status, unpaid_months } = req.body;

    const [existing] = await promisePool.query(
      'SELECT id FROM student_financial_status WHERE student_id = ?',
      [studentId]
    );

    if (existing.length > 0) {
      await promisePool.query(
        `UPDATE student_financial_status 
         SET payment_status = ?, unpaid_months = ?
         WHERE student_id = ?`,
        [payment_status || 'unpaid', unpaid_months || 0, studentId]
      );
    } else {
      await promisePool.query(
        `INSERT INTO student_financial_status (student_id, payment_status, unpaid_months)
         VALUES (?, ?, ?)`,
        [studentId, payment_status || 'unpaid', unpaid_months || 0]
      );
    }

    res.json({ message: 'Payment status updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/finance/student/:studentId/marks-access - Toggle marks access
router.put('/student/:studentId/marks-access', auth(['admin']), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { marks_access } = req.body;

    const [existing] = await promisePool.query(
      'SELECT id FROM student_financial_status WHERE student_id = ?',
      [studentId]
    );

    if (existing.length > 0) {
      await promisePool.query(
        'UPDATE student_financial_status SET marks_access = ? WHERE student_id = ?',
        [marks_access, studentId]
      );
    } else {
      await promisePool.query(
        'INSERT INTO student_financial_status (student_id, marks_access) VALUES (?, ?)',
        [studentId, marks_access]
      );
    }

    res.json({ success: true, marks_access });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/finance/student/:studentId/override - Grant/revoke override access
router.post('/student/:studentId/override', auth(['admin']), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { override } = req.body;

    const [existing] = await promisePool.query(
      'SELECT id FROM student_financial_status WHERE student_id = ?',
      [studentId]
    );

    if (existing.length > 0) {
      await promisePool.query(
        'UPDATE student_financial_status SET override_access = ? WHERE student_id = ?',
        [override ? true : false, studentId]
      );
    } else {
      await promisePool.query(
        'INSERT INTO student_financial_status (student_id, override_access) VALUES (?, ?)',
        [studentId, override ? true : false]
      );
    }

    res.json({ message: `Override ${override ? 'granted' : 'revoked'} successfully` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/finance/student-monthly-fee - Add/update monthly fee record
router.post('/student-monthly-fee', auth(['admin', 'principal']), async (req, res) => {
  try {
    const { student_id, academic_year, month, amount_paid, total_required, status } = req.body;

    const [existing] = await promisePool.query(
      'SELECT id FROM student_fees WHERE student_id = ? AND academic_year = ? AND month = ?',
      [student_id, academic_year, month]
    );

    if (existing.length > 0) {
      await promisePool.query(
        'UPDATE student_fees SET amount_paid = ?, total_required = ?, status = ?, payment_date = ? WHERE id = ?',
        [amount_paid, total_required, status, status === 'paid' ? new Date() : null, existing[0].id]
      );
    } else {
      await promisePool.query(
        'INSERT INTO student_fees (student_id, academic_year, month, amount_paid, total_required, status) VALUES (?, ?, ?, ?, ?, ?)',
        [student_id, academic_year, month, amount_paid, total_required, status]
      );
    }

    // Also sync the financial_status table
    const [allFees] = await promisePool.query(
      'SELECT status FROM student_fees WHERE student_id = ? AND academic_year = ?',
      [student_id, academic_year]
    );

    const allPaid = allFees.length > 0 && allFees.every(f => f.status === 'paid');
    const anyUnpaid = allFees.some(f => f.status === 'unpaid');
    const overallStatus = allPaid ? 'paid' : anyUnpaid ? 'unpaid' : 'partial';
    const unpaidCount = allFees.filter(f => f.status === 'unpaid').length;

    const [existingStatus] = await promisePool.query(
      'SELECT id FROM student_financial_status WHERE student_id = ?',
      [student_id]
    );

    if (existingStatus.length > 0) {
      await promisePool.query(
        'UPDATE student_financial_status SET payment_status = ?, unpaid_months = ? WHERE student_id = ?',
        [overallStatus, unpaidCount, student_id]
      );
    } else {
      await promisePool.query(
        'INSERT INTO student_financial_status (student_id, payment_status, unpaid_months) VALUES (?, ?, ?)',
        [student_id, overallStatus, unpaidCount]
      );
    }

    res.json({ message: 'Fee record updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all unpaid students summary (for dashboard overview)
router.get('/unpaid', auth(['admin', 'principal']), async (req, res) => {
  try {
    const [unpaid] = await promisePool.query(`
      SELECT s.id, s.student_id, u.first_name, u.last_name,
             c.name as class_name, crs.name as course_name,
             COALESCE(fs.unpaid_months, 0) as unpaid_months,
             (SELECT COUNT(*) FROM student_fees sf WHERE sf.student_id = s.id AND sf.status = 'paid') as paid_months,
             (SELECT COALESCE(SUM(sf.total_required), 0) FROM student_fees sf WHERE sf.student_id = s.id) as total_due,
             (SELECT COALESCE(SUM(sf.amount_paid), 0) FROM student_fees sf WHERE sf.student_id = s.id) as total_paid,
             COALESCE(fs.payment_status, 'unpaid') as payment_status,
             COALESCE(fs.marks_access, TRUE) as marks_access
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN courses crs ON c.course_id = crs.id
      LEFT JOIN student_financial_status fs ON s.id = fs.student_id
      WHERE fs.payment_status IN ('unpaid', 'partial') OR fs.id IS NULL
      ORDER BY fs.unpaid_months DESC
      LIMIT 50
    `);
    res.json(unpaid);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get full fee history for one student
router.get('/student/:studentId/fees', auth(['admin', 'principal']), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { academic_year } = req.query;

    let query = `SELECT sf.* FROM student_fees sf WHERE sf.student_id = ?`;
    const params = [studentId];

    if (academic_year) {
      query += ' AND sf.academic_year = ?';
      params.push(academic_year);
    }

    query += ' ORDER BY sf.academic_year, sf.month';

    const [fees] = await promisePool.query(query, params);
    res.json(fees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get class fee records
router.get('/class/:classId/fees', auth(['admin', 'principal', 'teacher']), async (req, res) => {
  try {
    const { classId } = req.params;
    const { academic_year } = req.query;

    const [fees] = await promisePool.query(`
      SELECT 
        s.id, s.student_id, u.first_name, u.last_name,
        sf.academic_year, sf.month, sf.amount_paid, sf.total_required, sf.status
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN student_fees sf ON s.id = sf.student_id AND sf.academic_year = ?
      WHERE s.class_id = ?
      ORDER BY u.first_name, sf.month
    `, [academic_year, classId]);

    res.json(fees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
