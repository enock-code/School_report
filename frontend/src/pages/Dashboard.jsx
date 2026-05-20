import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Users, GraduationCap, BookOpen, TrendingUp, Award, AlertTriangle, Search, ChevronDown, ChevronRight, Edit, Trash2, UserX, UserCheck, Download, Plus, Eye, PenTool, BarChart3, Calendar, DollarSign, CheckCircle, XCircle, Clock, Lock, Unlock, RefreshCw, FileText, Bell } from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterCourse, setFilterCourse] = useState('');
  const [filterGrade, setFilterGrade] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterAccountStatus, setFilterAccountStatus] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [exporting, setExporting] = useState(false);
  const [grades, setGrades] = useState([]);
  const [activeSection, setActiveSection] = useState('overview');

  // Teacher management state
  const [teachers, setTeachers] = useState([]);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [selectedTeachers, setSelectedTeachers] = useState([]);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState(null);
  const [teacherForm, setTeacherForm] = useState({ email: '', password: '', firstName: '', lastName: '', phone: '', gender: '', classIds: [], subjectIds: [], courseIds: [] });
  const [exportingTeachers, setExportingTeachers] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [expandedCourse, setExpandedCourse] = useState(null);
  const [form, setForm] = useState({
    studentId: '', firstName: '', lastName: '', email: '', classId: '', gender: '', dateOfBirth: '', address: '', parentPhone: '', password: ''
  });
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const searchTimeout = useRef(null);

  // Semester management state
  const [semesters, setSemesters] = useState([]);
  const [pendingPublications, setPendingPublications] = useState([]);
  const [showSemesterModal, setShowSemesterModal] = useState(false);
  const [newSemester, setNewSemester] = useState({ name: '', academicYear: '', term: '', startDate: '', endDate: '' });

  // Financial state
  const [unpaidStudents, setUnpaidStudents] = useState([]);
  const [financialStudents, setFinancialStudents] = useState([]);
  const [finSearch, setFinSearch] = useState('');
  const [finFilterPayment, setFinFilterPayment] = useState('');
  const [finFilterMarksAccess, setFinFilterMarksAccess] = useState('');
  const [finLoading, setFinLoading] = useState(false);

  useEffect(() => {
    fetchStats();
    fetchClasses();
    fetchCourses();
    fetchStudents();
    fetchSemesters();
    fetchPendingPublications();
    fetchUnpaidStudents();

    const interval = setInterval(() => {
      fetchStats();
      fetchStudents();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleFocus = () => {
      fetchStats();
      fetchStudents();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      fetchStudents();
    }, 300);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [search, filterClass, filterGrade, filterStatus, filterAccountStatus, academicYear]);

  useEffect(() => {
    const uniqueGrades = [...new Set(classes.map(c => c.level).filter(Boolean))].sort();
    setGrades(uniqueGrades);
  }, [classes]);

  const fetchStats = async () => {
    try {
      const res = await axios.get('/api/analytics/dashboard');
      setStats(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (filterClass) params.append('classId', filterClass);
      if (filterCourse) params.append('courseId', filterCourse);
      if (academicYear) params.append('academic_year', academicYear);
      if (filterGrade) params.append('grade', filterGrade);
      if (filterStatus) params.append('paymentStatus', filterStatus);
      if (filterAccountStatus) params.append('accountStatus', filterAccountStatus);

      const res = await axios.get(`/api/students?${params.toString()}`);
      setStudents(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const res = await axios.get('/api/classes');
      setClasses(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await axios.get('/api/courses');
      setCourses(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSemesters = async () => {
    try {
      const res = await axios.get('/api/terms/semester-status');
      setSemesters(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPendingPublications = async () => {
    try {
      const res = await axios.get('/api/terms/publication-pending');
      setPendingPublications(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchUnpaidStudents = async () => {
    try {
      const res = await axios.get('/api/finance/unpaid');
      setUnpaidStudents(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchFinancialStudents = async () => {
    setFinLoading(true);
    try {
      const params = new URLSearchParams();
      if (finSearch) params.append('search', finSearch);
      if (finFilterPayment) params.append('paymentStatus', finFilterPayment);
      if (finFilterMarksAccess) params.append('marksAccessFilter', finFilterMarksAccess);

      const res = await axios.get(`/api/finance/students?${params.toString()}`);
      setFinancialStudents(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setFinLoading(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => fetchFinancialStudents(), 300);
    return () => clearTimeout(timeout);
  }, [finSearch, finFilterPayment, finFilterMarksAccess]);

  const handleUpdatePaymentStatus = async (studentId, status) => {
    try {
      await axios.put(`/api/finance/student/${studentId}/status`, {
        payment_status: status
      });
      fetchFinancialStudents();
      fetchUnpaidStudents();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update payment status');
    }
  };

  const handleToggleMarksAccess = async (studentId, currentAccess) => {
    try {
      const res = await axios.put(`/api/finance/student/${studentId}/marks-access`, {
        marks_access: !currentAccess
      });
      setFinancialStudents(prev => prev.map(s =>
        s.id === studentId ? { ...s, marks_access: res.data.marks_access } : s
      ));
      fetchFinancialStudents();
      fetchUnpaidStudents();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to toggle marks access');
    }
  };

  const handleToggleOverride = async (studentId, currentOverride) => {
    try {
      await axios.post(`/api/finance/student/${studentId}/override`, {
        override: !currentOverride
      });
      fetchFinancialStudents();
      fetchUnpaidStudents();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to toggle override');
    }
  };

  const handleToggleSemester = async (id) => {
    try {
      await axios.put(`/api/terms/${id}/toggle-active`);
      fetchSemesters();
      fetchStats();
    } catch (err) {
      alert('Failed to toggle semester');
    }
  };

  const handleCreateSemester = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/terms', newSemester);
      setShowSemesterModal(false);
      setNewSemester({ name: '', academicYear: '', term: '', startDate: '', endDate: '' });
      fetchSemesters();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating semester');
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filterClass) params.append('classId', filterClass);
      if (filterCourse) params.append('courseId', filterCourse);
      if (academicYear) params.append('academic_year', academicYear);
      if (filterGrade) params.append('grade', filterGrade);
      if (search) params.append('search', search);

      const res = await axios.get(`/api/students/export/list?${params.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `students_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
      alert('Failed to export students');
    } finally {
      setExporting(false);
    }
  };

  const handleToggleStatus = async (studentId, currentStatus, studentEmail = null) => {
    if (!confirm(`Are you sure you want to ${currentStatus ? 'suspend' : 'activate'} this student?`)) return;
    try {
      let email = studentEmail;
      if (!email) {
        const student = students.find(s => s.id === studentId);
        if (student) email = student.email;
      }
      if (!email && stats?.recentStudents) {
        const recentStudent = stats.recentStudents.find(s => s.id === studentId);
        if (recentStudent) email = recentStudent.email;
      }
      if (!email) return;

      const res = await axios.get('/api/users');
      const user = res.data.find(u => u.email === email);
      if (user) {
        await axios.put(`/api/users/${user.id}/toggle-status`);
        fetchStudents();
        fetchStats();
      }
    } catch (err) {
      console.error(err);
      alert('Failed to update status');
    }
  };

  const classesByCourse = useMemo(() => {
    const grouped = {};
    classes.forEach(cls => {
      const courseName = cls.course_name || 'Other';
      if (!grouped[courseName]) grouped[courseName] = {};
      const grade = cls.level || 'Other';
      if (!grouped[courseName][grade]) grouped[courseName][grade] = [];
      grouped[courseName][grade].push(cls);
    });
    return grouped;
  }, [classes]);

  const handleCourseSelect = (courseName) => {
    setExpandedCourse(expandedCourse === courseName ? null : courseName);
  };

  const handleClassSelect = (classId) => {
    setForm({ ...form, classId });
    setExpandedCourse(null);
  };

  const selectedClass = classes.find(c => c.id.toString() === form.classId.toString());

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await axios.put(`/api/students/${editingId}`, form);
      } else {
        const payload = {
          role: 'student',
          firstName: form.firstName,
          lastName: form.lastName,
          password: form.password,
          gender: form.gender,
          classId: form.classId
        };
        await axios.post('/api/auth/register', payload);
      }
      setShowModal(false);
      fetchStudents();
      fetchStats();
      setForm({ studentId: '', firstName: '', lastName: '', email: '', classId: '', gender: '', dateOfBirth: '', address: '', parentPhone: '', password: '' });
      setSelectedCourse('');
      setSelectedGrade('');
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving student');
    }
  };

  const handleView = async (id) => {
    try {
      const res = await axios.get(`/api/students/${id}`);
      const student = res.data;
      alert(`Student Details:\n\nID: ${student.student_id}\nName: ${student.first_name} ${student.last_name}\nEmail: ${student.email}\nCourse: ${student.course_name}\nClass: ${student.class_name}\nGender: ${student.gender || 'N/A'}\nDOB: ${student.date_of_birth || 'N/A'}`);
    } catch (err) {
      console.error(err);
      alert('Failed to load student details');
    }
  };

  const handleEdit = async (id) => {
    try {
      const res = await axios.get(`/api/students/${id}`);
      const student = res.data;
      setForm({
        studentId: student.student_id || '',
        firstName: student.first_name || '',
        lastName: student.last_name || '',
        email: student.email || '',
        classId: student.class_id || '',
        gender: student.gender || '',
        dateOfBirth: student.date_of_birth || '',
        address: student.address || '',
        parentPhone: student.parent_phone || '',
        password: ''
      });
      setEditingId(id);
      setShowModal(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this student?')) {
      try {
        await axios.delete(`/api/students/${id}`);
        fetchStudents();
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Teacher management functions
  const fetchTeachers = async () => {
    try {
      const params = new URLSearchParams();
      if (teacherSearch) params.append('search', teacherSearch);
      const res = await axios.get(`/api/teachers?${params.toString()}`);
      setTeachers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => fetchTeachers(), 300);
    return () => clearTimeout(timeout);
  }, [teacherSearch]);

  const handleEditTeacher = async (id) => {
    try {
      const res = await axios.get(`/api/teachers/${id}`);
      const teacher = res.data;
      setTeacherForm({
        email: teacher.email || '',
        password: '',
        firstName: teacher.first_name || '',
        lastName: teacher.last_name || '',
        phone: teacher.phone || '',
        gender: teacher.gender || '',
        classIds: teacher.classes?.map(c => c.id) || [],
        subjectIds: teacher.subjects?.map(s => s.id) || [],
        courseIds: teacher.courses?.map(c => c.id) || []
      });
      setEditingTeacherId(id);
      setShowTeacherModal(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTeacher = async (id) => {
    if (confirm('Are you sure you want to delete this teacher?')) {
      try {
        await axios.delete(`/api/teachers/${id}`);
        fetchTeachers();
        fetchStats();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleToggleTeacherStatus = async (id, currentStatus) => {
    if (!confirm(`Are you sure you want to ${currentStatus ? 'suspend' : 'activate'} this teacher?`)) return;
    try {
      await axios.put(`/api/users/${id}/toggle-status`);
      fetchTeachers();
      fetchStats();
    } catch (err) {
      console.error(err);
      alert('Failed to update status');
    }
  };

  const handleBulkToggleStatus = async (activate) => {
    if (!confirm(`Are you sure you want to ${activate ? 'activate' : 'suspend'} ${selectedTeachers.length} teachers?`)) return;
    setBulkLoading(true);
    try {
      await axios.post('/api/teachers/bulk-toggle-status', { teacherIds: selectedTeachers, activate });
      setSelectedTeachers([]);
      fetchTeachers();
      fetchStats();
    } catch (err) {
      console.error(err);
      alert('Failed to update teachers');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedTeachers.length} teachers?`)) return;
    setBulkLoading(true);
    try {
      await axios.post('/api/teachers/bulk-delete', { teacherIds: selectedTeachers });
      setSelectedTeachers([]);
      fetchTeachers();
      fetchStats();
    } catch (err) {
      console.error(err);
      alert('Failed to delete teachers');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleExportTeachers = async () => {
    setExportingTeachers(true);
    try {
      const res = await axios.get('/api/users/teachers', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `teachers_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
      alert('Failed to export teachers');
    } finally {
      setExportingTeachers(false);
    }
  };

  const handleTeacherSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingTeacherId) {
        await axios.put(`/api/teachers/${editingTeacherId}`, teacherForm);
      } else {
        await axios.post('/api/teachers', teacherForm);
      }
      setShowTeacherModal(false);
      fetchTeachers();
      fetchStats();
      setTeacherForm({ email: '', password: '', firstName: '', lastName: '', phone: '', gender: '', classIds: [], subjectIds: [], courseIds: [] });
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving teacher');
    }
  };

  if (loading) return <div style={{ padding: '20px' }}>{t('loading')}</div>;

  const sections = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'teachers', label: 'Teachers', icon: GraduationCap },
    { id: 'semesters', label: 'Semesters', icon: Calendar },
    { id: 'financial', label: 'Financial', icon: DollarSign },
    { id: 'monitoring', label: 'Monitoring', icon: Bell },
  ];

  const renderOverview = () => (
    <div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="stat-card" style={{ borderLeft: '4px solid var(--primary)' }}>
          <h4><Users size={18} /> Total Students</h4>
          <div className="value">{stats?.totalStudents || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <h4><GraduationCap size={18} /> Total Teachers</h4>
          <div className="value">{stats?.totalTeachers || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #8b5cf6' }}>
          <h4><BookOpen size={18} /> Total Classes</h4>
          <div className="value">{stats?.totalClasses || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <h4><Calendar size={18} /> Active Semesters</h4>
          <div className="value">{stats?.activeSemesters || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <h4><CheckCircle size={18} /> Published Marks</h4>
          <div className="value">{stats?.publishedMarksCount || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #f97316' }}>
          <h4><Clock size={18} /> Pending Marks</h4>
          <div className="value">{stats?.pendingMarksCount || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #ef4444' }}>
          <h4><DollarSign size={18} /> Unpaid Students</h4>
          <div className="value">{stats?.unpaidStudents || 0}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #6366f1' }}>
          <h4><Users size={18} /> Students w/ Results</h4>
          <div className="value">{stats?.studentsWithPublished || 0}</div>
        </div>
      </div>

      {/* Alerts Section */}
      {(stats?.teachersWithoutSubmission?.length > 0 || pendingPublications.length > 0) && (
        <div className="card" style={{ marginBottom: '20px', borderLeft: '4px solid #f59e0b', background: '#fffbeb' }}>
          <div className="card-header">
            <h3 style={{ color: '#92400e', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={20} /> Academic Alerts
            </h3>
          </div>
          <div style={{ padding: '16px' }}>
            {stats?.teachersWithoutSubmission?.length > 0 && (
              <div style={{ marginBottom: '12px' }}>
                <h4 style={{ fontSize: '14px', color: '#92400e', margin: '0 0 8px 0' }}>
                  <PenTool size={16} style={{ marginRight: '6px' }} /> Teachers who have not submitted marks:
                </h4>
                {stats.teachersWithoutSubmission.map(t => (
                  <div key={t.id} style={{ padding: '6px 12px', background: 'white', borderRadius: '6px', marginBottom: '4px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={14} color="#f59e0b" />
                    <span>{t.first_name} {t.last_name}</span>
                    <span style={{ color: '#666' }}>({t.email})</span>
                  </div>
                ))}
              </div>
            )}
            {pendingPublications.length > 0 && (
              <div>
                <h4 style={{ fontSize: '14px', color: '#92400e', margin: '0 0 8px 0' }}>
                  <FileText size={16} style={{ marginRight: '6px' }} /> Subjects pending publication:
                </h4>
                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  {pendingPublications.slice(0, 15).map((p, i) => (
                    <div key={i} style={{ padding: '6px 12px', background: 'white', borderRadius: '6px', marginBottom: '4px', fontSize: '13px' }}>
                      <span style={{ fontWeight: '500' }}>{p.class_name}</span> ({p.level}) - {p.subject_name}
                      <span style={{ color: '#666', marginLeft: '8px' }}>{p.term_name}</span>
                    </div>
                  ))}
                  {pendingPublications.length > 15 && (
                    <div style={{ padding: '6px 12px', fontSize: '13px', color: '#666' }}>
                      ...and {pendingPublications.length - 15} more
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Students (Self-Registration Monitoring) */}
      {stats?.recentStudents && stats.recentStudents.length > 0 && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={20} /> Recent Registrations
              <span style={{ fontSize: '12px', fontWeight: 'normal', color: '#666', marginLeft: '8px' }}>(auto-refreshes)</span>
            </h3>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Course</th>
                  <th>Grade</th>
                  <th>Class</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentStudents.map(student => (
                  <tr key={student.id}>
                    <td><strong>{student.student_id}</strong></td>
                    <td>{student.first_name} {student.last_name}</td>
                    <td>{student.course_name}</td>
                    <td>{student.grade}</td>
                    <td>{student.class_name}</td>
                    <td>
                      <span style={{
                        padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                        background: student.is_active !== false ? '#d1fae5' : '#fee2e2',
                        color: student.is_active !== false ? '#10b981' : '#ef4444', fontWeight: '600'
                      }}>
                        {student.is_active !== false ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleView(student.id)} title="View"><Eye size={14} /></button>
                      <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleEdit(student.id)} title="Edit"><Edit size={14} /></button>
                      <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleToggleStatus(student.id, student.is_active !== false, student.email)} title={student.is_active !== false ? 'Suspend' : 'Activate'}>
                        {student.is_active !== false ? <UserX size={14} /> : <UserCheck size={14} />}
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(student.id)} title="Delete"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Semester Status Overview */}
      {semesters.length > 0 && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={20} /> Academic Semesters
            </h3>
            <button className="btn btn-secondary btn-sm" onClick={() => setActiveSection('semesters')}>
              Manage Semesters
            </button>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Semester</th>
                  <th>Year</th>
                  <th>Term</th>
                  <th>Status</th>
                  <th>Published Subjects</th>
                  <th>Pending Subjects</th>
                </tr>
              </thead>
              <tbody>
                {semesters.map(s => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.academic_year}</td>
                    <td>{s.term}</td>
                    <td>
                      <span style={{
                        padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                        background: s.is_active ? '#d1fae5' : '#fee2e2',
                        color: s.is_active ? '#10b981' : '#ef4444', fontWeight: '600'
                      }}>
                        {s.is_active ? 'Active' : 'Closed'}
                      </span>
                    </td>
                    <td>{s.published_count || 0}</td>
                    <td>{s.pending_subjects || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  const renderStudentManagement = () => (
    <div className="card">
      <div className="card-header">
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={20} /> Student Management
          <span style={{ fontSize: '12px', fontWeight: 'normal', color: '#666' }}>({students.length} total)</span>
        </h3>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-secondary" onClick={handleExport} disabled={exporting}>
            <Download size={18} /> {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button className="btn btn-primary" onClick={() => { setEditingId(null); setForm({ studentId: '', firstName: '', lastName: '', email: '', classId: '', gender: '', dateOfBirth: '', address: '', parentPhone: '', password: '' }); setSelectedCourse(''); setSelectedGrade(''); setShowModal(true); }}>
            <Plus size={18} /> Add Student
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '20px', flexWrap: 'wrap' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <div className="input-with-icon">
            <Search size={18} className="input-icon" />
            <input type="text" className="form-input input-with-padding" placeholder="Search by name or ID..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <select className="form-select" value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)}>
            <option value="">All Courses</option>
            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <select className="form-select" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
            <option value="">All Years</option>
            {[2024, 2025, 2026, 2027].map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <select className="form-select" value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)}>
            <option value="">All Grades</option>
            {grades.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <select className="form-select" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.course_name} → {c.level} → {c.name} ({c.academic_year})</option>)}
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <select className="form-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Payment</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <select className="form-select" value={filterAccountStatus} onChange={(e) => setFilterAccountStatus(e.target.value)}>
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="payment_pending">Payment Pending</option>
          </select>
        </div>
      </div>

      {students.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Name</th>
                <th>Course</th>
                <th>Grade</th>
                <th>Class</th>
                <th>Year</th>
                <th>Payment</th>
                <th>Account</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => (
                <tr key={student.id}>
                  <td><strong>{student.student_id}</strong></td>
                  <td>{student.first_name} {student.last_name}</td>
                  <td>{student.course_name}</td>
                  <td>{student.grade_level || (student.class_name ? student.class_name.split(' ')[0] : '')}</td>
                  <td>{student.class_name}</td>
                  <td>{student.academic_year}</td>
                  <td>
                    <span style={{
                      padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                      background: student.latest_payment_status === 'paid' ? '#d1fae5' :
                        student.latest_payment_status === 'partial' ? '#fef3c7' : '#fee2e2',
                      color: student.latest_payment_status === 'paid' ? '#10b981' :
                        student.latest_payment_status === 'partial' ? '#f59e0b' : '#ef4444', fontWeight: '600'
                    }}>
                      {student.payment_summary || 'No payments'}
                    </span>
                  </td>
                  <td>
                    <span style={{
                      padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                      background: student.account_status === 'active' ? '#d1fae5' : '#fee2e2',
                      color: student.account_status === 'active' ? '#10b981' : '#ef4444', fontWeight: '600'
                    }}>
                      {student.account_status === 'active' ? 'Active' : student.account_status === 'suspended' ? 'Suspended' : 'Payment Pending'}
                    </span>
                  </td>
                  <td>
                    <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleEdit(student.id)} title="Edit"><Edit size={14} /></button>
                    <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleToggleStatus(student.id, student.is_active !== false)} title={student.is_active !== false ? 'Suspend' : 'Activate'}>
                      {student.is_active !== false ? <UserX size={14} /> : <UserCheck size={14} />}
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(student.id)} title="Delete"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <Users size={48} />
          <p>No students found. Students register themselves and appear here automatically.</p>
        </div>
      )}
    </div>
  );

  const renderTeacherManagement = () => (
    <div className="card">
      <div className="card-header">
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <GraduationCap size={20} /> Teacher/Staff Management
          <span style={{ fontSize: '12px', fontWeight: 'normal', color: '#666' }}>({teachers.length} total)</span>
        </h3>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-secondary" onClick={handleExportTeachers} disabled={exportingTeachers}>
            <Download size={18} /> {exportingTeachers ? 'Exporting...' : 'Export'}
          </button>
          <button className="btn btn-primary" onClick={() => { setEditingTeacherId(null); setTeacherForm({ email: '', password: '', firstName: '', lastName: '', phone: '', gender: '', classIds: [], subjectIds: [], courseIds: [] }); setShowTeacherModal(true); }}>
            <Plus size={18} /> Add Teacher
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '20px', flexWrap: 'wrap' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <div className="input-with-icon">
            <Search size={18} className="input-icon" />
            <input type="text" className="form-input input-with-padding" placeholder="Search by name, ID, or email..." value={teacherSearch} onChange={(e) => setTeacherSearch(e.target.value)} />
          </div>
        </div>
      </div>

      {teachers.length > 0 ? (
        <div>
          <div style={{ marginBottom: '12px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input type="checkbox" checked={selectedTeachers.length === teachers.length && teachers.length > 0} onChange={(e) => setSelectedTeachers(e.target.checked ? teachers.map(t => t.id) : [])} />
              Select All
            </label>
            {selectedTeachers.length > 0 && (
              <>
                <span style={{ fontSize: '14px', color: '#666', padding: '4px 8px', background: '#f3f4f6', borderRadius: '4px' }}>{selectedTeachers.length} selected</span>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleBulkToggleStatus(true)} disabled={bulkLoading}>Activate All</button>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleBulkToggleStatus(false)} disabled={bulkLoading}>Suspend All</button>
                  <button className="btn btn-danger btn-sm" onClick={handleBulkDelete} disabled={bulkLoading}><Trash2 size={14} /> Delete</button>
                </div>
              </>
            )}
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}><input type="checkbox" onChange={(e) => setSelectedTeachers(e.target.checked ? teachers.map(t => t.id) : [])} /></th>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Classes</th>
                  <th>Courses</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map(teacher => (
                  <tr key={teacher.id}>
                    <td><input type="checkbox" checked={selectedTeachers.includes(teacher.id)} onChange={(e) => { e.target.checked ? setSelectedTeachers([...selectedTeachers, teacher.id]) : setSelectedTeachers(selectedTeachers.filter(id => id !== teacher.id)); }} /></td>
                    <td><strong>{teacher.employee_id}</strong></td>
                    <td>{teacher.first_name} {teacher.last_name}</td>
                    <td>{teacher.email}</td>
                    <td>{teacher.class_names || 'None'}</td>
                    <td>{teacher.course_names || 'None'}</td>
                    <td>
                      <span style={{
                        padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                        background: teacher.is_active ? '#d1fae5' : '#fee2e2',
                        color: teacher.is_active ? '#10b981' : '#ef4444', fontWeight: '600'
                      }}>
                        {teacher.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleEditTeacher(teacher.id)}><Edit size={14} /></button>
                      <button className="btn btn-secondary btn-sm" style={{ marginRight: '4px' }} onClick={() => handleToggleTeacherStatus(teacher.id, teacher.is_active)}>
                        {teacher.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteTeacher(teacher.id)}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <PenTool size={48} />
          <p>No teachers found.</p>
        </div>
      )}
    </div>
  );

  const renderSemesterManagement = () => (
    <div>
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <h3 style={{ margin: 0 }}><Calendar size={20} /> Semester Management</h3>
          <button className="btn btn-primary" onClick={() => setShowSemesterModal(true)}>
            <Plus size={18} /> Create Semester
          </button>
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Academic Year</th>
                <th>Term</th>
                <th>Period</th>
                <th>Status</th>
                <th>Published Subjects</th>
                <th>Draft Subjects</th>
                <th>Pending Subjects</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {semesters.map(s => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.academic_year}</td>
                  <td>{s.term === 1 ? '1st' : s.term === 2 ? '2nd' : '3rd'}</td>
                  <td style={{ fontSize: '13px', color: '#666' }}>
                    {s.start_date ? new Date(s.start_date).toLocaleDateString() : '—'} to {s.end_date ? new Date(s.end_date).toLocaleDateString() : '—'}
                  </td>
                  <td>
                    <span style={{
                      padding: '4px 10px', borderRadius: '12px', fontSize: '11px',
                      background: s.is_active ? '#d1fae5' : '#fee2e2',
                      color: s.is_active ? '#10b981' : '#ef4444', fontWeight: '600'
                    }}>
                      {s.is_active ? 'Open' : 'Closed'}
                    </span>
                  </td>
                  <td><span style={{ fontWeight: 'bold', color: '#10b981' }}>{s.published_count || 0}</span></td>
                  <td><span style={{ fontWeight: 'bold', color: '#f59e0b' }}>{s.draft_count || 0}</span></td>
                  <td><span style={{ fontWeight: 'bold', color: '#ef4444' }}>{s.pending_subjects || 0}</span></td>
                  <td>
                    <button
                      className={`btn btn-sm ${s.is_active ? 'btn-danger' : 'btn-primary'}`}
                      onClick={() => handleToggleSemester(s.id)}
                    >
                      {s.is_active ? <Lock size={14} /> : <Unlock size={14} />}
                      {s.is_active ? ' Close' : ' Open'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Publications */}
      {pendingPublications.length > 0 && (
        <div className="card" style={{ borderLeft: '4px solid #f59e0b', background: '#fffbeb' }}>
          <div className="card-header">
            <h3 style={{ color: '#92400e', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={20} /> Subjects Pending Publication ({pendingPublications.length})
            </h3>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Grade</th>
                  <th>Course</th>
                  <th>Subject</th>
                  <th>Term</th>
                </tr>
              </thead>
              <tbody>
                {pendingPublications.map((p, i) => (
                  <tr key={i}>
                    <td>{p.class_name}</td>
                    <td>{p.level}</td>
                    <td>{p.course_name}</td>
                    <td>{p.subject_name}</td>
                    <td>{p.term_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  const renderFinancialControl = () => (
    <div>
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <DollarSign size={20} /> Fee Management / Financial Control
          </h3>
          <button className="btn btn-secondary" onClick={() => { fetchFinancialStudents(); fetchUnpaidStudents(); }}>
            <RefreshCw size={18} /> Refresh
          </button>
        </div>

        <div className="filter-bar" style={{ marginBottom: '20px', flexWrap: 'wrap', padding: '16px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <div className="input-with-icon">
              <Search size={18} className="input-icon" />
              <input type="text" className="form-input input-with-padding" placeholder="Search by name or ID..." value={finSearch} onChange={(e) => setFinSearch(e.target.value)} />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <select className="form-select" value={finFilterPayment} onChange={(e) => setFinFilterPayment(e.target.value)}>
              <option value="">All Payment Status</option>
              <option value="paid">Paid</option>
              <option value="partial">Partially Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <select className="form-select" value={finFilterMarksAccess} onChange={(e) => setFinFilterMarksAccess(e.target.value)}>
              <option value="">All Access</option>
              <option value="unlocked">Access Unlocked</option>
              <option value="locked">Access Locked</option>
            </select>
          </div>
        </div>

        {finLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#666' }}>Loading...</div>
        ) : financialStudents.length > 0 ? (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Course</th>
                  <th>Payment Status</th>
                  <th>Marks Access</th>
                  <th>Override</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {financialStudents.map(s => {
                  const isPaid = s.payment_status === 'paid';
                  const isPartial = s.payment_status === 'partial';
                  const isUnpaid = s.payment_status === 'unpaid';
                  const currentMarksAccess = s.marks_access === true || s.marks_access === 1;
                  const marksLocked = !currentMarksAccess;

                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.first_name} {s.last_name}</strong>
                        <div style={{ fontSize: '12px', color: '#666' }}>{s.student_id}</div>
                      </td>
                      <td>{s.class_name || '-'}</td>
                      <td>{s.course_name || '-'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            className={`btn btn-sm ${isPaid ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => handleUpdatePaymentStatus(s.id, 'paid')}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            title="Mark as Paid"
                          >
                            <CheckCircle size={12} /> Paid
                          </button>
                          <button
                            className={`btn btn-sm ${isPartial ? 'btn-warning' : 'btn-secondary'}`}
                            onClick={() => handleUpdatePaymentStatus(s.id, 'partial')}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            title="Mark as Partially Paid"
                          >
                            <Clock size={12} /> Partial
                          </button>
                          <button
                            className={`btn btn-sm ${isUnpaid ? 'btn-danger' : 'btn-secondary'}`}
                            onClick={() => handleUpdatePaymentStatus(s.id, 'unpaid')}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            title="Mark as Unpaid"
                          >
                            <XCircle size={12} /> Unpaid
                          </button>
                        </div>
                        {isUnpaid && s.unpaid_fee_months > 0 && (
                          <div style={{ fontSize: '11px', color: '#ef4444', marginTop: '4px' }}>
                            {s.unpaid_fee_months}/{s.total_fee_months} months unpaid
                          </div>
                        )}
                      </td>
                      <td>
                        {marksLocked ? (
                          <span style={{
                            padding: '4px 10px', borderRadius: '12px', fontSize: '11px',
                            background: '#fee2e2', color: '#ef4444', fontWeight: '600',
                            display: 'inline-flex', alignItems: 'center', gap: '4px'
                          }}>
                            <Lock size={12} /> Locked
                          </span>
                        ) : (
                          <span style={{
                            padding: '4px 10px', borderRadius: '12px', fontSize: '11px',
                            background: '#d1fae5', color: '#10b981', fontWeight: '600',
                            display: 'inline-flex', alignItems: 'center', gap: '4px'
                          }}>
                            <Unlock size={12} /> Unlocked
                          </span>
                        )}
                      </td>
                      <td>
                        {s.override_access ? (
                          <span style={{
                            padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                            background: '#fef3c7', color: '#f59e0b', fontWeight: '600'
                          }}>
                            Granted
                          </span>
                        ) : (
                          <span style={{
                            padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                            background: '#f3f4f6', color: '#9ca3af', fontWeight: '600'
                          }}>
                            None
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          <button
                            className={`btn btn-sm ${marksLocked ? 'btn-primary' : 'btn-warning'}`}
                            onClick={() => handleToggleMarksAccess(s.id, currentMarksAccess)}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            title={marksLocked ? 'Unlock Access' : 'Lock Access'}
                          >
                            {marksLocked ? <Unlock size={12} /> : <Lock size={12} />}
                            {marksLocked ? ' Unlock' : ' Lock'}
                          </button>
                          <button
                            className={`btn btn-sm ${s.override_access ? 'btn-danger' : 'btn-secondary'}`}
                            onClick={() => handleToggleOverride(s.id, s.override_access)}
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            title={s.override_access ? 'Revoke Override' : 'Grant Override'}
                          >
                            {s.override_access ? 'Revoke' : 'Override'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <DollarSign size={48} />
            <p>No students found matching your filters.</p>
          </div>
        )}
      </div>

      {/* Unpaid Students Summary */}
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={20} color="#ef4444" /> Unpaid Students Summary
          </h3>
        </div>
        {unpaidStudents.length > 0 ? (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Class</th>
                  <th>Course</th>
                  <th>Unpaid Months</th>
                  <th>Paid Months</th>
                  <th>Total Due</th>
                  <th>Total Paid</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {unpaidStudents.map(s => (
                  <tr key={s.id}>
                    <td><strong>{s.student_id}</strong></td>
                    <td>{s.first_name} {s.last_name}</td>
                    <td>{s.class_name}</td>
                    <td>{s.course_name}</td>
                    <td style={{ color: '#ef4444', fontWeight: 'bold' }}>{s.unpaid_months}</td>
                    <td style={{ color: '#10b981' }}>{s.paid_months}</td>
                    <td>${parseFloat(s.total_due || 0).toFixed(2)}</td>
                    <td>${parseFloat(s.total_paid || 0).toFixed(2)}</td>
                    <td>
                      <span style={{
                        padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                        background: s.unpaid_months === 0 ? '#d1fae5' : '#fee2e2',
                        color: s.unpaid_months === 0 ? '#10b981' : '#ef4444', fontWeight: '600'
                      }}>
                        {s.unpaid_months > 0 ? `Overdue (${s.unpaid_months}m)` : 'Up to date'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <DollarSign size={48} />
            <p>All students are up to date with payments.</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderMonitoring = () => (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
        {/* Teachers Without Submissions */}
        <div className="card" style={{ borderTop: '4px solid #f97316' }}>
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
              <PenTool size={18} color="#f97316" /> Teachers Without Marks
            </h3>
          </div>
          {stats?.teachersWithoutSubmission?.length > 0 ? (
            <div style={{ padding: '16px' }}>
              {stats.teachersWithoutSubmission.map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 'bold', color: '#92400e' }}>
                    {t.first_name?.[0]}{t.last_name?.[0]}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '500', fontSize: '14px' }}>{t.first_name} {t.last_name}</div>
                    <div style={{ fontSize: '12px', color: '#666' }}>{t.email}</div>
                  </div>
                  <AlertTriangle size={16} color="#f59e0b" />
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '24px', textAlign: 'center', color: '#666', fontSize: '14px' }}>
              <CheckCircle size={32} color="#10b981" style={{ marginBottom: '8px' }} />
              <p>All teachers have submitted marks.</p>
            </div>
          )}
        </div>

        {/* Classes Missing Grades */}
        <div className="card" style={{ borderTop: '4px solid #ef4444' }}>
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
              <AlertTriangle size={18} color="#ef4444" /> Classes Missing Grades
            </h3>
          </div>
          {stats?.classesMissingGrades?.length > 0 ? (
            <div style={{ padding: '16px' }}>
              {stats.classesMissingGrades.map(c => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                  <div>
                    <div style={{ fontWeight: '500', fontSize: '14px' }}>{c.name} ({c.level})</div>
                    <div style={{ fontSize: '12px', color: '#666' }}>{c.course_name}</div>
                  </div>
                  <span style={{
                    padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
                    background: '#fee2e2', color: '#ef4444', fontWeight: '600'
                  }}>
                    {c.missing_subjects} missing
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '24px', textAlign: 'center', color: '#666', fontSize: '14px' }}>
              <CheckCircle size={32} color="#10b981" style={{ marginBottom: '8px' }} />
              <p>All classes have complete grades.</p>
            </div>
          )}
        </div>

        {/* Students Without Results */}
        <div className="card" style={{ borderTop: '4px solid #3b82f6' }}>
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
              <Users size={18} color="#3b82f6" /> Students Without Results
            </h3>
          </div>
          <div style={{ padding: '24px', textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#3b82f6' }}>{stats?.studentsWithPending || 0}</div>
            <p style={{ color: '#666', fontSize: '14px', margin: '4px 0 0 0' }}>students with pending marks</p>
            <div style={{ marginTop: '16px', fontSize: '13px', color: '#666' }}>
              {stats?.studentsWithPublished || 0} students have published results
            </div>
          </div>
        </div>

        {/* Publication Summary */}
        <div className="card" style={{ borderTop: '4px solid #10b981' }}>
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
              <FileText size={18} color="#10b981" /> Publication Status
            </h3>
          </div>
          <div style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ color: '#666' }}>Published marks:</span>
              <span style={{ fontWeight: 'bold', color: '#10b981' }}>{stats?.publishedMarksCount || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ color: '#666' }}>Draft (pending):</span>
              <span style={{ fontWeight: 'bold', color: '#f59e0b' }}>{stats?.pendingMarksCount || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ color: '#666' }}>Semesters with publications:</span>
              <span style={{ fontWeight: 'bold' }}>{stats?.publishedTerms || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#666' }}>Pending publications:</span>
              <span style={{ fontWeight: 'bold', color: '#ef4444' }}>{pendingPublications.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeSection) {
      case 'overview': return renderOverview();
      case 'students': return renderStudentManagement();
      case 'teachers': return renderTeacherManagement();
      case 'semesters': return renderSemesterManagement();
      case 'financial': return renderFinancialControl();
      case 'monitoring': return renderMonitoring();
      default: return renderOverview();
    }
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img src="/logo.png" alt="Logo" style={{ width: '48px', height: '48px', objectFit: 'contain' }} />
          <div>
            <h2 style={{ marginBottom: '4px' }}>{t('appName')}</h2>
            <p style={{ margin: 0, fontSize: '13px', color: '#666' }}>School Administration Panel</p>
          </div>
        </div>
        <p style={{ marginTop: '16px' }}>{t('welcome')}, <strong>{user?.firstName} {user?.lastName}</strong> ({user?.role})</p>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', flexWrap: 'wrap', borderBottom: '2px solid var(--border)', paddingBottom: '8px' }}>
        {sections.map(section => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            className={`btn btn-sm ${activeSection === section.id ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px' }}
          >
            <section.icon size={16} />
            {section.label}
          </button>
        ))}
      </div>

      {renderContent()}

      {/* Student Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit Student' : 'Add Student'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Student ID *</label>
                <input className="form-input" value={form.studentId} onChange={e => setForm({ ...form, studentId: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">First Name *</label>
                  <input className="form-input" value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Last Name *</label>
                  <input className="form-input" value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} required />
                </div>
              </div>
              {!editingId && (
                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <input type="password" className="form-input" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Class Assignment *</label>
                <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden', marginTop: '8px' }}>
                  {!form.classId ? (
                    <div style={{ padding: '12px', color: '#666', fontSize: '0.9rem' }}>
                      Please select a class from the options below:
                    </div>
                  ) : (
                    <div style={{ padding: '12px', background: 'var(--primary-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: '500' }}>
                        Selected: {selectedClass?.course_name} → {selectedClass?.level} → {selectedClass?.name}
                        {selectedClass?.academic_year && <span style={{ marginLeft: '8px', padding: '2px 8px', background: '#e3f2fd', borderRadius: '4px', fontSize: '0.8rem' }}>{selectedClass.academic_year}</span>}
                      </span>
                      <button type="button" onClick={() => { setForm({ ...form, classId: '' }); setExpandedCourse(null); }} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer' }}>Change</button>
                    </div>
                  )}
                  {!form.classId && (
                    <div>
                      {Object.entries(classesByCourse).sort(([a], [b]) => a.localeCompare(b)).map(([courseName, gradeObj]) => (
                        <div key={courseName} style={{ borderBottom: '1px solid var(--border)' }}>
                          <div onClick={() => handleCourseSelect(courseName)} style={{ padding: '12px', background: expandedCourse === courseName ? 'var(--primary-light)' : '#f9f9f9', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '500' }}>
                            <span>{courseName}</span>
                            {expandedCourse === courseName ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </div>
                          {expandedCourse === courseName && (
                            <div style={{ padding: '8px 8px 8px 16px' }}>
                              {Object.entries(gradeObj).sort(([a], [b]) => a.localeCompare(b)).map(([grade, gradeClasses]) => (
                                <div key={grade} style={{ marginBottom: '8px' }}>
                                  <div style={{ padding: '6px 12px', fontWeight: '500', fontSize: '0.9rem', color: '#666' }}>{grade}</div>
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', paddingLeft: '12px' }}>
                                    {gradeClasses.map(cls => (
                                      <div key={cls.id} onClick={() => handleClassSelect(cls.id)} style={{ padding: '8px 12px', border: form.classId === cls.id.toString() ? '2px solid var(--primary)' : '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', background: form.classId === cls.id.toString() ? 'var(--primary-light)' : 'white', fontSize: '0.85rem', textAlign: 'center' }}>
                                        {cls.name}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select className="form-select" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Date of Birth</label>
                  <input type="date" className="form-input" value={form.dateOfBirth} onChange={e => setForm({ ...form, dateOfBirth: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <input className="form-input" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Parent Phone</label>
                <input className="form-input" value={form.parentPhone} onChange={e => setForm({ ...form, parentPhone: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>{editingId ? 'Update' : 'Add'} Student</button>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Modal */}
      {showTeacherModal && (
        <div className="modal-overlay" onClick={() => setShowTeacherModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>{editingTeacherId ? 'Edit Teacher' : 'Add Teacher'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowTeacherModal(false)}>X</button>
            </div>
            <form onSubmit={handleTeacherSubmit}>
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input type="email" className="form-input" value={teacherForm.email} onChange={e => setTeacherForm({ ...teacherForm, email: e.target.value })} required disabled={editingTeacherId} />
              </div>
              {!editingTeacherId && (
                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <input type="password" className="form-input" value={teacherForm.password} onChange={e => setTeacherForm({ ...teacherForm, password: e.target.value })} required />
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">First Name *</label>
                  <input className="form-input" value={teacherForm.firstName} onChange={e => setTeacherForm({ ...teacherForm, firstName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Last Name *</label>
                  <input className="form-input" value={teacherForm.lastName} onChange={e => setTeacherForm({ ...teacherForm, lastName: e.target.value })} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-input" value={teacherForm.phone} onChange={e => setTeacherForm({ ...teacherForm, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Gender</label>
                <select className="form-select" value={teacherForm.gender} onChange={e => setTeacherForm({ ...teacherForm, gender: e.target.value })}>
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>{editingTeacherId ? 'Update' : 'Add'} Teacher</button>
            </form>
          </div>
        </div>
      )}

      {/* Semester Modal */}
      {showSemesterModal && (
        <div className="modal-overlay" onClick={() => setShowSemesterModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>Create New Semester</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowSemesterModal(false)}>X</button>
            </div>
            <form onSubmit={handleCreateSemester}>
              <div className="form-group">
                <label className="form-label">Semester Name *</label>
                <input className="form-input" value={newSemester.name} onChange={e => setNewSemester({ ...newSemester, name: e.target.value })} required placeholder="e.g., First Term" />
              </div>
              <div className="form-group">
                <label className="form-label">Academic Year *</label>
                <input className="form-input" value={newSemester.academicYear} onChange={e => setNewSemester({ ...newSemester, academicYear: e.target.value })} required placeholder="e.g., 2026" />
              </div>
              <div className="form-group">
                <label className="form-label">Term Number *</label>
                <select className="form-select" value={newSemester.term} onChange={e => setNewSemester({ ...newSemester, term: e.target.value })} required>
                  <option value="">Select</option>
                  <option value="1">1st Semester</option>
                  <option value="2">2nd Semester</option>
                  <option value="3">3rd Semester</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Start Date</label>
                  <input type="date" className="form-input" value={newSemester.startDate} onChange={e => setNewSemester({ ...newSemester, startDate: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">End Date</label>
                  <input type="date" className="form-input" value={newSemester.endDate} onChange={e => setNewSemester({ ...newSemester, endDate: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Create Semester</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;