import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Footer from '../components/Footer';
import { Users, BookOpen, AlertTriangle, CheckCircle, XCircle, FileText, Printer, ChevronDown, ChevronRight, Lock } from 'lucide-react';

const DirectorDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [classInfo, setClassInfo] = useState(null);
  const [students, setStudents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [reportCard, setReportCard] = useState(null);
  const [showReportCard, setShowReportCard] = useState(false);
  const [expandedStudent, setExpandedStudent] = useState(null);
  const [approvalComments, setApprovalComments] = useState('');

  useEffect(() => {
    if (!user || user.role !== 'director') {
      navigate('/login');
      return;
    }
    fetchData();
  }, [user, navigate]);

  const fetchData = async () => {
    try {
      const [classRes, studentsRes, alertsRes] = await Promise.all([
        axios.get('/api/director/my-class'),
        axios.get('/api/director/students'),
        axios.get('/api/director/alerts')
      ]);
      setClassInfo(classRes.data);
      setStudents(studentsRes.data.students || []);
      setAlerts(studentsRes.data.alerts?.missing_grades || []);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const filteredStudents = useMemo(() => {
    switch (filter) {
      case 'completed':
        return students.filter(s => s.status === 'Pass' || s.status === 'Fail');
      case 'incomplete':
        return students.filter(s => s.missing_subjects > 0);
      case 'pending':
        return students.filter(s => s.report_card_status === 'pending_approval');
      default:
        return students;
    }
  }, [students, filter]);

  const handleViewStudent = async (studentId) => {
    try {
      const res = await axios.get(`/api/director/student/${studentId}`);
      setSelectedStudent(res.data);
      setExpandedStudent(expandedStudent === studentId ? null : studentId);
    } catch (err) {
      console.error(err);
    }
  };

  const handleApproveGrades = async (studentId, status) => {
    try {
      await axios.post(`/api/director/approve-grades/${studentId}`, {
        status,
        comments: approvalComments
      });
      alert(`Grades ${status} successfully`);
      setApprovalComments('');
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error');
    }
  };

  const handleGenerateReportCard = async (studentId) => {
    try {
      const res = await axios.get(`/api/director/report-card/${studentId}`);
      setReportCard(res.data);
      setShowReportCard(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePrintReportCard = () => {
    window.print();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  const totalStudents = students.length;
  const completedStudents = students.filter(s => s.missing_subjects === 0).length;
  const incompleteStudents = students.filter(s => s.missing_subjects > 0).length;
  const averageClassGrade = students.length > 0
    ? students.reduce((sum, s) => sum + (parseFloat(s.average_grade) || 0), 0) / students.length
    : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      <header style={{ background: 'var(--primary)', color: 'white', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img src="/logo.png" alt="Logo" style={{ width: '40px', height: '40px' }} />
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Class Director Dashboard</h2>
            <p style={{ margin: 0, fontSize: '0.85rem', opacity: 0.9 }}>{user?.firstName} {user?.lastName}</p>
          </div>
        </div>
        <button onClick={handleLogout} style={{ background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.5)', color: 'white', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' }}>
          Logout
        </button>
      </header>

      <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>

        {classInfo && (
          <div className="card" style={{ marginBottom: '20px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
            <h3 style={{ margin: '0 0 16px 0' }}>📊 Class Summary</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '16px', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{classInfo.name}</div>
                <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Class Name</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '16px', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{totalStudents}</div>
                <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Students</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '16px', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{classInfo.subject_count || 0}</div>
                <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Subjects</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '16px', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{classInfo.academic_year}</div>
                <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Academic Year</div>
              </div>
            </div>
          </div>
        )}

        {alerts.length > 0 && (
          <div className="card" style={{ marginBottom: '20px', border: '2px solid #ff9800', background: '#fff3e0' }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#e65100', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={20} /> Alerts - Missing Grades
            </h4>
            <div style={{ fontSize: '0.9rem' }}>
              {alerts.map((alert, idx) => (
                <div key={idx} style={{ padding: '8px', background: 'white', marginBottom: '4px', borderRadius: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span><strong>{alert.first_name} {alert.last_name}</strong> - {alert.subject_name} ({alert.subject_code})</span>
                  <span style={{ color: '#f44336', fontWeight: 'bold' }}>⚠️ Missing</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
            <h3 style={{ margin: 0 }}>📋 Student Status Table</h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setFilter('all')} style={{ padding: '6px 12px', background: filter === 'all' ? 'var(--primary)' : 'white', color: filter === 'all' ? 'white' : 'var(--primary)', border: '1px solid var(--primary)', borderRadius: '6px', cursor: 'pointer' }}>All ({students.length})</button>
              <button onClick={() => setFilter('completed')} style={{ padding: '6px 12px', background: filter === 'completed' ? 'var(--primary)' : 'white', color: filter === 'completed' ? 'white' : 'var(--primary)', border: '1px solid var(--primary)', borderRadius: '6px', cursor: 'pointer' }}>Completed ({completedStudents})</button>
              <button onClick={() => setFilter('incomplete')} style={{ padding: '6px 12px', background: filter === 'incomplete' ? 'var(--primary)' : 'white', color: filter === 'incomplete' ? 'white' : 'var(--primary)', border: '1px solid var(--primary)', borderRadius: '6px', cursor: 'pointer' }}>Incomplete ({incompleteStudents})</button>
              <button onClick={() => setFilter('pending')} style={{ padding: '6px 12px', background: filter === 'pending' ? 'var(--primary)' : 'white', color: filter === 'pending' ? 'white' : 'var(--primary)', border: '1px solid var(--primary)', borderRadius: '6px', cursor: 'pointer' }}>Pending</button>
            </div>
          </div>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Student ID</th>
                  <th>Subjects Completed</th>
                  <th>Missing</th>
                  <th>Average Grade</th>
                  <th>Status</th>
                  <th>Report Card</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map(student => (
                  <>
                    <tr key={student.id} style={{ background: student.missing_subjects > 0 ? '#fff3e0' : 'white' }}>
                      <td><strong>{student.first_name} {student.last_name}</strong></td>
                      <td>{student.student_id}</td>
                      <td>{student.subjects_with_grades}/{student.total_subjects}</td>
                      <td>
                        {student.missing_subjects > 0 ? (
                          <span style={{ color: '#f44336', fontWeight: 'bold' }}>⚠️ {student.missing_subjects}</span>
                        ) : (
                          <span style={{ color: '#4caf50' }}>✓ Complete</span>
                        )}
                      </td>
                      <td>
                        {student.average_grade ? (
                          <span style={{ color: student.average_grade >= 60 ? '#4caf50' : '#f44336', fontWeight: 'bold' }}>
                            {parseFloat(student.average_grade).toFixed(1)}%
                          </span>
                        ) : '-'}
                      </td>
                      <td>
                        <span style={{
                          padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem',
                          background: student.status === 'Pass' ? '#c8e6c9' : student.status === 'Fail' ? '#ffcdd2' : '#fff9c4',
                          color: student.status === 'Pass' ? '#2e7d32' : student.status === 'Fail' ? '#c62828' : '#f57f17'
                        }}>
                          {student.status}
                        </span>
                      </td>
                      <td>
                        {student.report_card_status === 'approved' ? (
                          <span style={{ color: '#4caf50' }}><CheckCircle size={16} /> Approved</span>
                        ) : student.report_card_status === 'published' ? (
                          <span style={{ color: '#2196f3' }}><FileText size={16} /> Published</span>
                        ) : (
                          <span style={{ color: '#ff9800' }}>Draft</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn btn-sm btn-secondary" onClick={() => handleViewStudent(student.id)}>
                            {expandedStudent === student.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Details
                          </button>
                          <button className="btn btn-sm btn-primary" onClick={() => handleGenerateReportCard(student.id)}>
                            <FileText size={14} /> Report Card
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedStudent === student.id && selectedStudent && selectedStudent.student.id === student.id && (
                      <tr>
                        <td colSpan="8" style={{ background: '#f9f9f9', padding: '16px' }}>
                          <div>
                            <h4 style={{ margin: '0 0 12px 0' }}>Subject Details</h4>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '8px' }}>
                              {selectedStudent.subjects.map(sub => (
                                <div key={sub.id} style={{ padding: '8px 12px', background: sub.final_grade ? 'white' : '#ffebee', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '0.85rem' }}>
                                  <div style={{ fontWeight: '600' }}>{sub.name} ({sub.code})</div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                                    <span>Test: {sub.test_marks || '-'}</span>
                                    <span>Exam: {sub.exam_marks || '-'}</span>
                                    <span style={{ fontWeight: 'bold', color: sub.final_grade >= 60 ? '#4caf50' : '#f44336' }}>
                                      {sub.final_grade ? parseFloat(sub.final_grade).toFixed(1) : 'N/A'}
                                    </span>
                                  </div>
                                  {sub.teacher_first && <div style={{ fontSize: '0.8rem', color: '#666', marginTop: '4px' }}>Teacher: {sub.teacher_first} {sub.teacher_last}</div>}
                                </div>
                              ))}
                            </div>
                            <div style={{ marginTop: '12px', padding: '12px', background: 'white', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <strong>Average: </strong>
                                <span style={{ color: selectedStudent.average >= 60 ? '#4caf50' : '#f44336', fontWeight: 'bold', fontSize: '1.1rem' }}>
                                  {selectedStudent.average ? selectedStudent.average.toFixed(1) + '%' : 'N/A'}
                                </span>
                                <span style={{ marginLeft: '16px', padding: '4px 12px', borderRadius: '4px', background: selectedStudent.average >= 60 ? '#c8e6c9' : '#ffcdd2', color: selectedStudent.average >= 60 ? '#2e7d32' : '#c62828' }}>
                                  {selectedStudent.final_result}
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button className="btn btn-sm btn-secondary" onClick={() => handleApproveGrades(student.id, 'approved')}>
                                  <CheckCircle size={14} /> Approve
                                </button>
                                <button className="btn btn-sm btn-danger" onClick={() => handleApproveGrades(student.id, 'rejected')}>
                                  <XCircle size={14} /> Reject
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showReportCard && reportCard && (
        <div className="modal-overlay" onClick={() => setShowReportCard(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '800px', maxHeight: '90vh', overflow: 'auto' }}>
            <div className="modal-header">
              <h3>Boletim de Notas</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowReportCard(false)}>X</button>
            </div>
            <div style={{ padding: '20px' }} id="report-card-content">
              <div style={{ textAlign: 'center', marginBottom: '20px', borderBottom: '2px solid #333', paddingBottom: '20px' }}>
                <h2 style={{ margin: '0 0 8px 0' }}>{reportCard.school?.school_name || 'School Name'}</h2>
                <p style={{ margin: 0, color: '#666' }}>{reportCard.school?.school_address || ''}</p>
                <h3 style={{ margin: '16px 0 0 0', color: 'var(--primary)' }}>BOLETIM DE NOTAS</h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div>
                  <p><strong>Student:</strong> {reportCard.student.first_name} {reportCard.student.last_name}</p>
                  <p><strong>Student ID:</strong> {reportCard.student.student_id}</p>
                </div>
                <div>
                  <p><strong>Class:</strong> {reportCard.class_info.class_name}</p>
                  <p><strong>Academic Year:</strong> {reportCard.class_info.academic_year}</p>
                </div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
                <thead>
                  <tr style={{ background: '#f5f5f5' }}>
                    <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Subject</th>
                    <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>Test (40%)</th>
                    <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>Exam (60%)</th>
                    <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>Final Grade</th>
                    <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportCard.subjects.map((sub, idx) => (
                    <tr key={idx}>
                      <td style={{ border: '1px solid #ddd', padding: '8px' }}>{sub.subject_name} ({sub.subject_code})</td>
                      <td style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>{sub.test_marks || '-'}</td>
                      <td style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>{sub.exam_marks || '-'}</td>
                      <td style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center', fontWeight: 'bold' }}>
                        {sub.final_grade ? parseFloat(sub.final_grade).toFixed(1) : 'N/A'}
                      </td>
                      <td style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center', color: sub.final_grade >= 60 ? '#4caf50' : '#f44336' }}>
                        {sub.final_grade ? (sub.final_grade >= 60 ? 'Pass' : 'Fail') : 'Incomplete'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: '#f5f5f5', fontWeight: 'bold' }}>
                    <td colSpan="3" style={{ border: '1px solid #ddd', padding: '8px' }}>CLASS AVERAGE</td>
                    <td style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>{reportCard.average ? reportCard.average.toFixed(1) + '%' : 'N/A'}</td>
                    <td style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'center' }}>{reportCard.final_result}</td>
                  </tr>
                </tfoot>
              </table>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '30px' }}>
                <div>
                  <p><strong>Director's Comments:</strong></p>
                  <p style={{ border: '1px solid #ddd', padding: '12px', minHeight: '60px', borderRadius: '4px' }}>{reportCard.report_card?.director_comments || 'No comments yet.'}</p>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <p><strong>Director's Signature:</strong></p>
                  <div style={{ borderBottom: '1px solid #333', width: '200px', margin: '40px auto 8px' }}></div>
                  <p style={{ fontSize: '0.9rem', color: '#666' }}>{user?.firstName} {user?.lastName}</p>
                </div>
              </div>
            </div>

            <div style={{ padding: '16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={() => setShowReportCard(false)}>Close</button>
              <button className="btn btn-primary" onClick={handlePrintReportCard}>
                <Printer size={18} /> Print / Save as PDF
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default DirectorDashboard;
