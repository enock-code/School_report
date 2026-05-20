import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { BarChart3, BookOpen, Calendar, Bell, User, Download, CheckCircle, Lock } from 'lucide-react';
import axios from 'axios';

const StudentDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [studentCourse, setStudentCourse] = useState('');
  const [classRanking, setClassRanking] = useState(null);
  const [canAccessReport, setCanAccessReport] = useState(null);
  const [financialLoading, setFinancialLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const getTabFromPath = (pathname) => {
    if (pathname.includes('/grades')) return 'grades';
    if (pathname.includes('/attendance')) return 'attendance';
    if (pathname.includes('/notifications')) return 'notifications';
    if (pathname.includes('/profile')) return 'profile';
    return 'dashboard';
  };

  const activeTab = getTabFromPath(location.pathname);

  useEffect(() => {
    if (user?.studentId) {
      setLoading(true);
      setAccessDenied(false);
      setMarks([]);
      setAttendance([]);
      setClassRanking(null);
      setSubjects([]);
      fetchYears();
    }
  }, [location.pathname, user?.studentId]);

  useEffect(() => {
    if (user?.studentId && selectedYear) {
      checkFinancialAccess();
    }
  }, [user, selectedYear, location.pathname]);

  useEffect(() => {
    if (user?.studentId && selectedYear && canAccessReport === true && !accessDenied) {
      fetchData();
    } else if (canAccessReport === false || accessDenied) {
      setMarks([]);
      setAttendance([]);
      setClassRanking(null);
      setSubjects([]);
      setLoading(false);
    }
  }, [user, selectedYear, canAccessReport, accessDenied, location.pathname]);

  // Re-validate access on window focus for live admin changes
  useEffect(() => {
    const handleFocus = () => {
      if (user?.studentId && selectedYear) {
        checkFinancialAccess();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [user, selectedYear]);

  const fetchYears = async () => {
    try {
      const res = await axios.get('/api/terms');
      const data = Array.isArray(res.data) ? res.data : (res.data.value || []);
      const years = [...new Set(data.map(t => t.academic_year).filter(Boolean))].sort();
      setAcademicYears(years);
      if (years.length > 0) {
        const activeTerm = data.find(t => t.is_active);
        setSelectedYear(activeTerm ? activeTerm.academic_year : years[years.length - 1]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const checkFinancialAccess = async () => {
    try {
      setFinancialLoading(true);
      const res = await axios.get(`/api/finance/student/${user.studentId}/status`, {
        params: { academic_year: selectedYear }
      });
      if (res.data.canAccessReport) {
        setCanAccessReport(true);
        setAccessDenied(false);
      } else {
        setCanAccessReport(false);
        setAccessDenied(true);
        setMarks([]);
        setAttendance([]);
        setClassRanking(null);
        setSubjects([]);
      }
      setFinancialLoading(false);
    } catch (err) {
      console.error(err);
      setCanAccessReport(true);
      setAccessDenied(false);
      setFinancialLoading(false);
    }
  };

  const fetchData = async () => {
    try {
      let marksPromise;

      try {
        marksPromise = await axios.get(`/api/marks/student/${user.studentId}/${selectedYear}/dashboard`);
      } catch (marksErr) {
        if (marksErr.response?.status === 403 && marksErr.response?.data?.accessDenied) {
          setAccessDenied(true);
          setMarks([]);
          setLoading(false);
          return;
        } else {
          throw marksErr;
        }
      }

      const [subjectsRes, attendanceRes, notifRes, rankingRes, profileRes] = await Promise.all([
        axios.get(`/api/students/me/subjects`),
        axios.get(`/api/students/me/attendance`, { params: { year: selectedYear } }),
        axios.get(`/api/notifications`),
        axios.get(`/api/students/${user.studentId}/ranking/${selectedYear}`),
        axios.get(`/api/students/me/profile`)
      ]);

      setSubjects(subjectsRes.data);
      if (marksPromise && marksPromise.data) {
        setMarks(marksPromise.data);
        setAccessDenied(false);
      }
      setAttendance(attendanceRes.data);
      setNotifications(notifRes.data);
      setUnreadCount(notifRes.data.filter(n => !n.is_read).length);
      setClassRanking(rankingRes.data.rank || null);

      if (!studentCourse && profileRes.data.course_name) {
        setStudentCourse(profileRes.data.course_name);
      }

      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const calculateGA = () => {
    if (marks.length === 0) return 0;
    const subjectAverages = marks.map(m => {
      if (m.mf !== null) {
        return parseFloat(m.mf);
      }
      // Average all available published terms for this subject
      const termValues = Object.values(m.terms);
      if (termValues.length === 0) return 0;
      const sum = termValues.reduce((s, t) => s + (parseFloat(t.mt) || 0), 0);
      return sum / termValues.length;
    });
    const total = subjectAverages.reduce((sum, avg) => sum + avg, 0);
    return (total / subjectAverages.length).toFixed(1);
  };

  const calculateAttendanceRate = () => {
    if (attendance.length === 0) return 0;
    const totalDays = attendance.reduce((sum, a) => sum + (a.total_days || 0), 0);
    const attendedDays = attendance.reduce((sum, a) => sum + (a.attendance || 0), 0);
    return totalDays > 0 ? ((attendedDays / totalDays) * 100).toFixed(1) : 0;
  };

  const getStatus = (mf) => {
    const grade = parseFloat(mf) || 0;
    if (grade >= 14) return { text: 'Aprovado', color: '#10b981' };
    if (grade >= 10) return { text: 'Aprovado', color: '#10b981' };
    return { text: 'Reprovado', color: '#ef4444' };
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  const renderDashboard = () => (
    <div>
      <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '14px', background: 'var(--white)' }}
        >
          {academicYears.map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
        {studentCourse && (
          <span style={{ padding: '8px 16px', background: 'var(--secondary)', borderRadius: '8px', fontSize: '14px', color: 'var(--text-primary)' }}>
            📚 {studentCourse}
          </span>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '24px' }}>
        <div className="card" style={{ padding: '24px', borderRadius: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Média Geral (GA)</span>
            <BarChart3 size={24} color="var(--primary)" />
          </div>
          <h2 style={{ margin: 0, fontSize: '32px', color: 'var(--primary)' }}>{calculateGA()}</h2>
        </div>
        <div className="card" style={{ padding: '24px', borderRadius: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Disciplinas</span>
            <BookOpen size={24} color="#3b82f6" />
          </div>
          <h2 style={{ margin: 0, fontSize: '32px', color: 'var(--text-primary)' }}>{subjects.length}</h2>
        </div>
        <div className="card" style={{ padding: '24px', borderRadius: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Faltas</span>
            <Calendar size={24} color="var(--warning)" />
          </div>
          <h2 style={{ margin: 0, fontSize: '32px', color: 'var(--error)' }}>
            {attendance.reduce((sum, a) => sum + (a.total_days || 0), 0) - attendance.reduce((sum, a) => sum + (a.attendance || 0), 0)}
          </h2>
        </div>
        <div className="card" style={{ padding: '24px', borderRadius: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>🏆 Posição</span>
            <BarChart3 size={24} color="var(--warning)" />
          </div>
          <h2 style={{ margin: 0, fontSize: '32px', color: 'var(--warning)' }}>{classRanking ? `#${classRanking}` : '-'}</h2>
        </div>
      </div>

      <div className="card" style={{ borderRadius: '12px', marginTop: '24px' }}>
        <div className="card-header" style={{ padding: '20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>📄 Boletim de Notas</h3>
          {canAccessReport ? (
            <button className="btn btn-primary" onClick={() => window.open(`/api/reports/pdf/${user.studentId}/${selectedYear}`, '_blank')}>
              <Download size={18} /> Download PDF
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--warning)', fontSize: '14px' }}>
              <Lock size={16} /> Payment required
            </div>
          )}
        </div>
        <div style={{ padding: '20px' }}>
          {!canAccessReport ? (
            <div style={{ textAlign: 'center', padding: '20px' }}>
              <Lock size={48} color="var(--warning)" style={{ marginBottom: '16px' }} />
              <h4 style={{ color: 'var(--text-primary)', marginBottom: '8px' }}>Report Card Access Restricted</h4>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
                You must pay all monthly fees to access your report card.
              </p>
              <div style={{ background: 'var(--secondary)', padding: '12px 16px', borderRadius: '8px', fontSize: '14px', color: 'var(--text-primary)' }}>
                💰 Contact the administration to regularize your payments.
              </div>
            </div>
          ) : (
            <>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>O boletim oficial com todas as disciplinas e médias.</p>
              <button className="btn btn-secondary" onClick={() => navigate('/student/grades')}>
                Ver Boletim Completo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  const renderGrades = () => {
    // Determine which columns to show based on published semester data
    const showMT1 = marks.some(m => m.has_term1);
    const showMT2 = marks.some(m => m.has_term2);
    const showMT3 = marks.some(m => m.has_term3);
    const showMF = marks.some(m => m.mf !== null);

    return (
      <div className="card" style={{ borderRadius: '12px' }}>
        <div className="card-header" style={{ padding: '20px', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ margin: 0 }}>Minhas Notas</h3>
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Disciplina</th>
                {showMT1 && <th>MT1</th>}
                {showMT2 && <th>MT2</th>}
                {showMT3 && <th>MT3</th>}
                {showMF && <th>MF</th>}
                {(showMT1 || showMT2 || showMT3) && <th>Situação</th>}
              </tr>
            </thead>
            <tbody>
              {marks.length === 0 && (
                <tr>
                  <td colSpan={99} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>
                    Nenhuma nota publicada disponível.
                  </td>
                </tr>
              )}
              {marks.map((mark, index) => {
                // Get the latest available term MT for status evaluation
                const latestMT = mark.mf !== null
                  ? mark.mf
                  : Object.values(mark.terms)
                      .filter(Boolean)
                      .sort((a, b) => b.mt - a.mt)
                      .map(t => t.mt)[0] || null;
                const status = latestMT !== null ? getStatus(latestMT) : { text: 'Não disponível', color: '#9ca3af' };
                const term1 = mark.terms?.[1]?.mt;
                const term2 = mark.terms?.[2]?.mt;
                const term3 = mark.terms?.[3]?.mt;

                return (
                  <tr key={mark.class_subject_id || index}>
                    <td style={{ fontWeight: '500' }}>{mark.subject_name}</td>
                    {showMT1 && (
                      <td>{term1 !== undefined ? term1.toFixed(1) : '-'}</td>
                    )}
                    {showMT2 && (
                      <td>{term2 !== undefined ? term2.toFixed(1) : '-'}</td>
                    )}
                    {showMT3 && (
                      <td>{term3 !== undefined ? term3.toFixed(1) : '-'}</td>
                    )}
                    {showMF && (
                      <td style={{ fontWeight: 'bold', color: mark.mf !== null ? 'var(--success)' : 'var(--text-secondary)' }}>
                        {mark.mf !== null ? mark.mf.toFixed(1) : '-'}
                      </td>
                    )}
                    {(showMT1 || showMT2 || showMT3) && (
                      <td>
                        {latestMT !== null ? (
                          <span style={{
                            padding: '4px 12px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            background: status.color === '#10b981' ? '#d1fae5' : '#fee2e2',
                            color: status.color,
                            fontWeight: '600'
                          }}>
                            {status.text}
                          </span>
                        ) : (
                          <span style={{
                            padding: '4px 12px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            background: '#f3f4f6',
                            color: '#9ca3af',
                            fontWeight: '600'
                          }}>
                            Não disponível
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderAttendance = () => (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <Calendar size={32} color="var(--success)" style={{ marginBottom: '8px' }} />
          <h3 style={{ fontSize: '2rem', margin: '8px 0' }}>{calculateAttendanceRate()}%</h3>
          <p style={{ color: 'var(--text-secondary)' }}>Taxa de Frequência</p>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <span style={{ fontSize: '2rem', margin: '8px 0', color: 'var(--success)' }}>{attendance.reduce((sum, a) => sum + (a.attendance || 0), 0)}</span>
          <p style={{ color: 'var(--text-secondary)' }}>Dias Presenciados</p>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <span style={{ fontSize: '2rem', margin: '8px 0', color: 'var(--error)' }}>
            {attendance.reduce((sum, a) => sum + (a.total_days || 0), 0) - attendance.reduce((sum, a) => sum + (a.attendance || 0), 0)}
          </span>
          <p style={{ color: 'var(--text-secondary)' }}>Dias de Falta</p>
        </div>
      </div>
      <div className="card" style={{ borderRadius: '12px' }}>
        <div className="card-header">
          <h3>Registo de Frequência</h3>
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Disciplina</th>
                <th>Ano Letivo</th>
                <th>Dias Presenciados</th>
                <th>Total de Dias</th>
                <th>Taxa</th>
              </tr>
            </thead>
            <tbody>
              {attendance.map((record, index) => {
                const rate = record.total_days > 0 ? ((record.attendance / record.total_days) * 100).toFixed(1) : 0;
                return (
                  <tr key={index}>
                    <td>{record.subject_name}</td>
                    <td>{record.academic_year}</td>
                    <td>{record.attendance || 0}</td>
                    <td>{record.total_days || 0}</td>
                    <td style={{ color: rate >= 75 ? 'var(--success)' : 'var(--error)', fontWeight: 'bold' }}>{rate}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderNotifications = () => (
    <div className="card" style={{ borderRadius: '12px' }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0 }}>Avisos</h3>
        {unreadCount > 0 && (
          <button className="btn btn-secondary" onClick={async () => {
            await axios.put('/api/notifications/read-all');
            fetchData();
          }} style={{ fontSize: '12px' }}>
            Marcar todas como lidas
          </button>
        )}
      </div>
      {notifications.length > 0 ? (
        notifications.map(notif => (
          <div
            key={notif.id}
            onClick={async () => {
              if (!notif.is_read) {
                await axios.put(`/api/notifications/${notif.id}/read`);
                fetchData();
              }
            }}
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border)',
              background: notif.is_read ? 'transparent' : 'var(--secondary)',
              cursor: 'pointer',
              display: 'flex',
              gap: '12px'
            }}
          >
            {notif.is_read ? <CheckCircle size={20} color="var(--success)" /> : <Bell size={20} color="#3b82f6" />}
            <div style={{ flex: 1 }}>
              <p style={{ fontWeight: notif.is_read ? '400' : '600', marginBottom: '4px' }}>{notif.title}</p>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '4px' }}>{notif.message}</p>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', opacity: 0.7 }}>
                {new Date(notif.created_at).toLocaleDateString('pt-PT')}
              </p>
            </div>
          </div>
        ))
      ) : (
        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <Bell size={48} style={{ opacity: 0.3, marginBottom: '12px' }} />
          <p>Sem avisos</p>
        </div>
      )}
    </div>
  );

  const renderProfile = () => (
    <div className="card" style={{ borderRadius: '12px' }}>
      <div className="card-header">
        <h3>Meu Perfil</h3>
      </div>
      <div style={{ padding: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Nome</label>
            <p style={{ fontSize: '16px', fontWeight: '500' }}>{user?.firstName} {user?.lastName}</p>
          </div>
          <div>
            <label style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Email</label>
            <p style={{ fontSize: '16px' }}>{user?.email}</p>
          </div>
          <div>
            <label style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Student ID</label>
            <p style={{ fontSize: '16px', fontWeight: '600', color: 'var(--success)' }}>{user?.studentId}</p>
          </div>
          <div>
            <label style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Turma</label>
            <p style={{ fontSize: '16px' }}>{user?.classId || 'Not assigned'}</p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderFinancialRestriction = () => (
    <div className="card" style={{
      borderRadius: '12px', border: '2px solid var(--warning)', marginBottom: '24px',
      background: 'linear-gradient(135deg, #fef3c7, #fffbeb)'
    }}>
      <div style={{ padding: '32px', textAlign: 'center' }}>
        <Lock size={56} color="var(--warning)" style={{ marginBottom: '16px' }} />
        <h3 style={{ color: '#92400e', marginBottom: '12px', fontSize: '20px' }}>
          Academic Results Locked
        </h3>
        <p style={{ color: '#92400e', fontSize: '15px', maxWidth: '500px', margin: '0 auto 20px', lineHeight: '1.6' }}>
          Your academic results are temporarily locked due to pending school fee payments. Please contact administration.
        </p>
        <div style={{
          background: 'white', padding: '16px 24px', borderRadius: '8px',
          display: 'inline-block', fontSize: '14px', color: '#92400e',
          border: '1px solid #fde68a'
        }}>
          School Administration Office — Please contact the administration to regularize your payments.
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    if (accessDenied) {
      return renderFinancialRestriction();
    }
    switch (activeTab) {
      case 'dashboard': return renderDashboard();
      case 'grades': return renderGrades();
      case 'attendance': return renderAttendance();
      case 'notifications': return renderNotifications();
      case 'profile': return renderProfile();
      default: return renderDashboard();
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-light)', padding: '24px' }}>
      {renderContent()}
    </div>
  );
};

export default StudentDashboard;
