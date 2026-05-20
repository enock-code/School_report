const { promisePool } = require('../db');

async function checkMarksAccess(studentDbId, academicYear) {
  // Always check marks_access first — admin lock should work independently of require_fee_for_report
  const [status] = await promisePool.query(
    'SELECT * FROM student_financial_status WHERE student_id = ?',
    [studentDbId]
  );

  if (status.length > 0) {
    const fs = status[0];
    // marks_access=false explicitly denies — override_access can re-grant
    // MySQL returns BOOLEAN as 0/1 (TINYINT), so check both number and boolean
    const marksAccessGranted = fs.marks_access === true || fs.marks_access === 1;
    const overrideGranted = fs.override_access === true || fs.override_access === 1;

    if (!marksAccessGranted && !overrideGranted) {
      return {
        allowed: false,
        reason: 'locked',
        message: 'Your academic results are temporarily locked due to pending school fee payments. Please contact administration.'
      };
    }
    // If override is granted, allow immediately
    if (overrideGranted) {
      return { allowed: true, reason: 'override' };
    }
    // If marks_access is true, allow
    if (marksAccessGranted) {
      return { allowed: true, reason: 'granted' };
    }
  }

  // Now check require_fee_for_report setting for automatic payment-based blocking
  const [settings] = await promisePool.query(
    'SELECT require_fee_for_report FROM financial_settings LIMIT 1'
  );
  const requireFee = settings[0]?.require_fee_for_report || false;

  if (!requireFee) {
    return { allowed: true, reason: 'fee_check_disabled' };
  }

  if (status.length > 0) {
    const fs = status[0];
    if (fs.payment_status === 'paid') {
      return { allowed: true, reason: 'paid' };
    }
    return {
      allowed: false,
      reason: 'unpaid_fees',
      message: 'Your academic results are temporarily locked due to pending school fee payments. Please contact administration.'
    };
  }

  const [fees] = await promisePool.query(
    'SELECT status FROM student_fees WHERE student_id = ? AND academic_year = ?',
    [studentDbId, academicYear]
  );

  if (fees.length > 0 && !fees.every(f => f.status === 'paid')) {
    return {
      allowed: false,
      reason: 'unpaid_fees',
      message: 'Your academic results are temporarily locked due to pending school fee payments. Please contact administration.'
    };
  }

  return { allowed: true, reason: 'no_financial_status_no_fees' };
}

async function enforceMarksAccess(studentDbId, academicYear, res) {
  const access = await checkMarksAccess(studentDbId, academicYear);
  if (!access.allowed) {
    res.status(403).json({
      access: 'locked',
      accessDenied: true,
      message: access.message
    });
    return false;
  }
  return true;
}

module.exports = { checkMarksAccess, enforceMarksAccess };
