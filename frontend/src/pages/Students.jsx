import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Plus, Edit, Trash2, Search, Upload, Download, ChevronDown, ChevronRight, UserX, UserCheck } from 'lucide-react';

const Students = () => {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterCourse, setFilterCourse] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterGrade, setFilterGrade] = useState('');
  const [filterAccountStatus, setFilterAccountStatus] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [expandedCourse, setExpandedCourse] = useState(null);
  const [academicYear, setAcademicYear] = useState('');
  const [exporting, setExporting] = useState(false);
  const [grades, setGrades] = useState([]);
  const [form, setForm] = useState({
    studentId: '', firstName: '', lastName: '', email: '', classId: '', gender: '', dateOfBirth: '', address: '', parentPhone: ''
  });

  useEffect(() => {
    fetchStudents();
    fetchClasses();
    fetchCourses();
  }, []);

  useEffect(() => {
    // Extract unique grades from classes
    const uniqueGrades = [...new Set(classes.map(c => c.level).filter(Boolean))].sort();
    setGrades(uniqueGrades);
  }, [classes]);

  const fetchStudents = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (filterClass) params.append('classId', filterClass);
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

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filterClass) params.append('classId', filterClass);
      if (academicYear) params.append('academic_year', academicYear);
      if (filterGrade) params.append('grade', filterGrade);
      if (search) params.append('search', search);
      
      const res = await axios.get(`/api/students/export/list?${params.toString()}`, {
        responseType: 'blob'
      });
      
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

  const handleToggleStatus = async (studentId, currentStatus) => {
    if (!confirm(`Are you sure you want to ${currentStatus ? 'suspend' : 'activate'} this student?`)) return;
    
    try {
      // Get user_id from student
      const [student] = students.filter(s => s.id === studentId);
      if (!student) return;
      
      const res = await axios.get('/api/users');
      const user = res.data.find(u => u.email === student.email);
      
      if (user) {
        await axios.put(`/api/users/${user.id}/toggle-status`);
        fetchStudents();
      }
    } catch (err) {
      console.error(err);
      alert('Failed to update status');
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchStudents(), 300);
    return () => clearTimeout(timer);
  }, [search, filterClass, filterGrade, filterStatus, filterAccountStatus, academicYear]);

  const filteredClasses = useMemo(() => {
    if (!form.classId) return classes;
    return classes;
  }, [classes, form.classId]);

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
        await axios.post('/api/students', form);
      }
      setShowModal(false);
      fetchStudents();
      setForm({ studentId: '', firstName: '', lastName: '', email: '', classId: '', gender: '', dateOfBirth: '', address: '', parentPhone: '' });
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving student');
    }
  };

  const handleEdit = async (id) => {
    try {
      const res = await axios.get(`/api/students/${id}`);
      setForm({
        studentId: res.data.student_id || '',
        firstName: res.data.first_name || '',
        lastName: res.data.last_name || '',
        email: res.data.email || '',
        classId: res.data.class_id || '',
        gender: res.data.gender || '',
        dateOfBirth: res.data.date_of_birth || '',
        address: res.data.address || '',
        parentPhone: res.data.parent_phone || ''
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

  const handleImport = async (e) => {
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);
    try {
      await axios.post('/api/students/import', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      fetchStudents();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <h2>Students Management</h2>
        <p>Manage student records</p>
      </div>

      <div className="card">
          <div className="header-row">
           <div className="filter-bar" style={{ marginBottom: 0, flexWrap: 'wrap' }}>
             <div className="form-group" style={{ marginBottom: 0 }}>
               <input
                 type="text"
                 className="form-input"
                 placeholder="Search students..."
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
               />
             </div>
             <div className="form-group" style={{ marginBottom: 0 }}>
               <select className="form-select" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
                 <option value="">All Years</option>
                 {[2024, 2025, 2026].map(year => (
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
                 <option value="">All Payment Status</option>
                 <option value="paid">Paid</option>
                 <option value="unpaid">Unpaid</option>
                 <option value="partial">Partial</option>
               </select>
             </div>
             <div className="form-group" style={{ marginBottom: 0 }}>
               <select className="form-select" value={filterAccountStatus} onChange={(e) => setFilterAccountStatus(e.target.value)}>
                 <option value="">All Account Status</option>
                 <option value="active">Active</option>
                 <option value="suspended">Suspended</option>
                 <option value="payment_pending">Payment Pending</option>
               </select>
             </div>
           </div>
           <div className="actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
             <label className="btn btn-secondary">
               <Upload size={18} /> Import
               <input type="file" accept=".xlsx,.csv" onChange={handleImport} style={{ display: 'none' }} />
             </label>
             <button className="btn btn-secondary" onClick={handleExport} disabled={exporting}>
               <Download size={18} /> {exporting ? 'Exporting...' : 'Export'}
             </button>
             <button className="btn btn-primary" onClick={() => { setEditingId(null); setForm({ studentId: '', firstName: '', lastName: '', email: '', classId: '', gender: '', dateOfBirth: '', address: '', parentPhone: '' }); setShowModal(true); }}>
               <Plus size={18} /> Add Student
             </button>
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
                  <th>Payment Status</th>
                  <th>Account Status</th>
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
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        background: student.latest_payment_status === 'paid' ? '#d1fae5' : 
                                   student.latest_payment_status === 'partial' ? '#fef3c7' : '#fee2e2',
                        color: student.latest_payment_status === 'paid' ? '#10b981' : 
                                student.latest_payment_status === 'partial' ? '#f59e0b' : '#ef4444',
                        fontWeight: '600'
                      }}>
                        {student.payment_summary || 'No payments'}
                      </span>
                    </td>
                    <td>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        background: student.account_status === 'active' ? '#d1fae5' : '#fee2e2',
                        color: student.account_status === 'active' ? '#10b981' : '#ef4444',
                        fontWeight: '600'
                      }}>
                        {student.account_status === 'active' ? 'Active' : student.account_status === 'suspended' ? 'Suspended' : 'Payment Pending'}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-secondary" style={{ padding: '6px 12px', marginRight: '8px' }} onClick={() => handleEdit(student.id)}>
                        <Edit size={16} />
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '6px 12px', marginRight: '8px' }} onClick={() => handleToggleStatus(student.id, student.is_active !== false)} title={student.is_active !== false ? 'Suspend' : 'Activate'}>
                        {student.is_active !== false ? <UserX size={16} /> : <UserCheck size={16} />}
                      </button>
                      <button className="btn btn-danger" style={{ padding: '6px 12px' }} onClick={() => handleDelete(student.id)}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Search size={48} />
            <p>No students found.</p>
          </div>
        )}
      </div>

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
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="form-input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>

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
                      {Object.entries(classesByCourse)
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([courseName, grades]) => (
                        <div key={courseName} style={{ borderBottom: '1px solid var(--border)' }}>
                          <div
                            onClick={() => handleCourseSelect(courseName)}
                            style={{
                              padding: '12px',
                              background: expandedCourse === courseName ? 'var(--primary-light)' : '#f9f9f9',
                              cursor: 'pointer',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              fontWeight: '500'
                            }}
                          >
                            <span>{courseName}</span>
                            {expandedCourse === courseName ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </div>
                          {expandedCourse === courseName && (
                            <div style={{ padding: '8px 8px 8px 16px' }}>
                              {Object.entries(grades)
                                .sort(([a], [b]) => a.localeCompare(b))
                                .map(([grade, gradeClasses]) => (
                                <div key={grade} style={{ marginBottom: '8px' }}>
                                  <div style={{ padding: '6px 12px', fontWeight: '500', fontSize: '0.9rem', color: '#666' }}>{grade}</div>
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', paddingLeft: '12px' }}>
                                    {gradeClasses.map(cls => (
                                      <div
                                        key={cls.id}
                                        onClick={() => handleClassSelect(cls.id)}
                                        style={{
                                          padding: '8px 12px',
                                          border: form.classId === cls.id.toString() ? '2px solid var(--primary)' : '1px solid var(--border)',
                                          borderRadius: '6px',
                                          cursor: 'pointer',
                                          background: form.classId === cls.id.toString() ? 'var(--primary-light)' : 'white',
                                          fontSize: '0.85rem',
                                          textAlign: 'center',
                                          transition: 'all 0.2s'
                                        }}
                                      >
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
    </div>
  );
};

export default Students;
