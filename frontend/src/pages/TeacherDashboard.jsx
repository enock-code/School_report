import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Save, Send, Users, BookOpen, ChevronLeft, AlertCircle, CheckCircle, Search, School, GraduationCap } from 'lucide-react';

const TeacherDashboard = () => {
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [selectedTerm, setSelectedTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [view, setView] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [saveMsg, setSaveMsg] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dashboardRes, termsRes] = await Promise.all([
          axios.get('/api/teachers/me/dashboard'),
          axios.get('/api/terms')
        ]);
        setClasses(dashboardRes.data);
        setTerms(termsRes.data);
        if (termsRes.data.length > 0) {
          setSelectedTerm(termsRes.data[0].id);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedClass && selectedSubject && selectedTerm) {
      loadStudents();
    }
  }, [selectedClass, selectedSubject, selectedTerm]);

  const loadStudents = async () => {
    setLoading(true);
    setMessage('');
    setSearchQuery('');
    try {
      const res = await axios.get(`/api/marks/${selectedClass.id}/${selectedSubject.id}/${selectedTerm}`);
      setStudents(res.data);
      const marksMap = {};
      res.data.forEach(s => {
        marksMap[s.id] = {
          mac: s.mac || '',
          npp: s.npp || '',
          pt: s.pt || '',
          attendance: s.attendance || '',
          totalDays: s.total_days || '',
          comments: s.comments || ''
        };
      });
      setMarks(marksMap);
    } catch (err) {
      setMessageType('error');
      setMessage(err.response?.data?.message || 'Failed to load students');
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkChange = (studentId, field, value) => {
    setMarks(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value }
    }));
  };

  const calculateMT = (mac, npp, pt) => {
    const m = parseFloat(mac) || 0;
    const n = parseFloat(npp) || 0;
    const p = parseFloat(pt) || 0;
    return ((m + n + p) / 3).toFixed(1);
  };

  const validateMark = (val) => {
    if (val === '' || val === null || val === undefined) return true;
    const n = parseFloat(val);
    return !isNaN(n) && n >= 0 && n <= 20;
  };

  const clampMark = (val) => {
    if (val === '' || val === null || val === undefined) return '';
    const n = parseFloat(val);
    if (isNaN(n)) return '';
    return Math.min(20, Math.max(0, n));
  };

  const getGrade = (mt) => {
    if (mt >= 18) return 'A';
    if (mt >= 14) return 'B';
    if (mt >= 10) return 'C';
    if (mt >= 7) return 'D';
    return 'F';
  };

  const handleSingleSave = async (student) => {
    setSavingId(student.id);
    setSaveMsg(prev => ({ ...prev, [student.id]: '' }));
    try {
      await axios.post('/api/marks', {
        studentId: student.id,
        classSubjectId: selectedSubject.id,
        academicTermId: selectedTerm,
        mac: parseFloat(marks[student.id]?.mac) || 0,
        npp: parseFloat(marks[student.id]?.npp) || 0,
        pt: parseFloat(marks[student.id]?.pt) || 0,
        attendance: parseInt(marks[student.id]?.attendance) || 0,
        totalDays: parseInt(marks[student.id]?.totalDays) || 0,
        comments: marks[student.id]?.comments || ''
      });
      setSaveMsg(prev => ({ ...prev, [student.id]: 'saved' }));
      setTimeout(() => {
        setSaveMsg(prev => ({ ...prev, [student.id]: '' }));
        loadStudents();
      }, 1500);
    } catch (err) {
      setSaveMsg(prev => ({ ...prev, [student.id]: 'error' }));
      setTimeout(() => setSaveMsg(prev => ({ ...prev, [student.id]: '' })), 2000);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveMarks = async (status = 'draft') => {
    setLoading(true);
    setMessage('');
    try {
      const marksData = students.map(s => ({
        studentId: s.id,
        classSubjectId: selectedSubject.id,
        academicTermId: selectedTerm,
        mac: parseFloat(marks[s.id]?.mac) || 0,
        npp: parseFloat(marks[s.id]?.npp) || 0,
        pt: parseFloat(marks[s.id]?.pt) || 0,
        attendance: parseInt(marks[s.id]?.attendance) || 0,
        totalDays: parseInt(marks[s.id]?.totalDays) || 0,
        comments: marks[s.id]?.comments || ''
      }));

      const payload = { marks: marksData };
      if (status === 'published') payload.status = 'published';

      await axios.post('/api/marks/bulk', payload);

      if (status === 'published') {
        await axios.post('/api/marks/publish', {
          classSubjectId: selectedSubject.id,
          academicTermId: selectedTerm
        });
      }

      setMessageType('success');
      setMessage(status === 'published' ? 'Marks published! Students notified.' : 'Marks saved as draft!');
      setTimeout(() => loadStudents(), 1000);
    } catch (err) {
      setMessageType('error');
      setMessage(err.response?.data?.message || 'Error saving marks');
    } finally {
      setLoading(false);
    }
  };

  const openSubject = (cls, subj) => {
    setSelectedClass(cls);
    setSelectedSubject(subj);
    setView('marks');
  };

  const backToOverview = () => {
    setSelectedClass(null);
    setSelectedSubject(null);
    setStudents([]);
    setView('overview');
  };

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    const q = searchQuery.toLowerCase();
    return students.filter(s =>
      s.first_name?.toLowerCase().includes(q) ||
      s.last_name?.toLowerCase().includes(q) ||
      s.student_id?.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const totalStudentsAll = useMemo(() =>
    classes.reduce((sum, cls) => sum + (cls.student_count || 0), 0),
    [classes]
  );

  const totalSubjectsAll = useMemo(() =>
    classes.reduce((sum, cls) => sum + (cls.subjects?.length || 0), 0),
    [classes]
  );

  if (view === 'marks' && selectedClass && selectedSubject) {
    const studentsWithMarks = students.filter(s =>
      s.mac !== null || s.npp !== null || s.pt !== null
    ).length;

    return (
      <div>
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button className="btn btn-secondary btn-sm" onClick={backToOverview}>
              <ChevronLeft size={18} /> Back
            </button>
            <div>
              <h2 style={{ margin: 0 }}>{selectedSubject.subject_name}</h2>
              <p style={{ margin: '4px 0 0 0', color: '#666' }}>
                {selectedClass.level} - {selectedClass.name}
                {selectedClass.course_name ? ` (${selectedClass.course_name})` : ''}
                {' | '}<strong>{students.length}</strong> students
                {' | '}<strong>{studentsWithMarks}</strong> with marks
              </p>
            </div>
          </div>
          <div className="actions" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="form-select"
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              style={{ width: 'auto' }}
            >
              {terms.map(t => (
                <option key={t.id} value={t.id}>{t.name} - {t.academic_year}</option>
              ))}
            </select>
            <button className="btn btn-primary" onClick={() => handleSaveMarks('draft')} disabled={loading}>
              <Save size={18} /> {loading ? 'Saving...' : 'Save'}
            </button>
            <button className="btn btn-success" onClick={() => handleSaveMarks('published')} disabled={loading}>
              <Send size={18} /> {loading ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </div>

        {message && (
          <div className={`alert ${messageType === 'error' ? 'alert-error' : 'alert-success'}`}
               style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
               onClick={() => setMessage('')}>
            {messageType === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
            <span style={{ flex: 1 }}>{message}</span>
            <span style={{ fontSize: '12px', opacity: 0.7 }}>x</span>
          </div>
        )}

        <div className="card" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: '320px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#999' }} />
              <input
                type="text"
                className="form-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search students by name or ID..."
                style={{ paddingLeft: '32px' }}
              />
            </div>
            <span style={{ fontSize: '0.85rem', color: '#666' }}>
              Showing {filteredStudents.length} of {students.length} students
              {studentsWithMarks > 0 ? ` | ${studentsWithMarks} graded` : ''}
            </span>
          </div>
        </div>

        <div className="card">
          {loading && students.length === 0 ? (
            <div className="empty-state"><p>Loading students...</p></div>
          ) : filteredStudents.length > 0 ? (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ minWidth: '160px' }}>Student</th>
                    <th>ID</th>
                    <th style={{ width: '80px' }}>MAC (0-20)</th>
                    <th style={{ width: '80px' }}>NPP (0-20)</th>
                    <th style={{ width: '80px' }}>PT (0-20)</th>
                    <th style={{ width: '70px' }}>MT</th>
                    <th style={{ width: '55px' }}>Grade</th>
                    <th style={{ width: '50px' }}>Att</th>
                    <th style={{ width: '50px' }}>Days</th>
                    <th>Comments</th>
                    <th style={{ width: '65px' }}>Status</th>
                    <th style={{ width: '70px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map(student => {
                    const mt = calculateMT(marks[student.id]?.mac, marks[student.id]?.npp, marks[student.id]?.pt);
                    const grade = getGrade(parseFloat(mt));
                    const hasExistingMarks = student.mac !== null || student.npp !== null || student.pt !== null;
                    const hasUnsaved = marks[student.id]?.mac || marks[student.id]?.npp || marks[student.id]?.pt;
                    return (
                      <tr key={student.id} style={hasExistingMarks ? { background: '#f0fdf4' } : {}}>
                        <td style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {student.photo ? (
                            <img src={`/uploads/${student.photo}`} alt=""
                                 style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{
                              width: '30px', height: '30px', borderRadius: '50%',
                              background: '#e8f0fe', color: '#1a73e8',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: '11px', fontWeight: 600, flexShrink: 0
                            }}>
                              {((student.first_name?.[0] || '') + (student.last_name?.[0] || '')).toUpperCase()}
                            </div>
                          )}
                          <span style={{ fontWeight: 500 }}>{student.first_name} {student.last_name}</span>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: '#666', fontFamily: 'monospace' }}>{student.student_id}</td>
                        <td>
                          <input type="number" min="0" max="20" step="0.1"
                            value={marks[student.id]?.mac ?? ''}
                            onChange={(e) => handleMarkChange(student.id, 'mac', e.target.value)}
                            onBlur={(e) => handleMarkChange(student.id, 'mac', clampMark(e.target.value))}
                            className="mark-input" placeholder="0" />
                        </td>
                        <td>
                          <input type="number" min="0" max="20" step="0.1"
                            value={marks[student.id]?.npp ?? ''}
                            onChange={(e) => handleMarkChange(student.id, 'npp', e.target.value)}
                            onBlur={(e) => handleMarkChange(student.id, 'npp', clampMark(e.target.value))}
                            className="mark-input" placeholder="0" />
                        </td>
                        <td>
                          <input type="number" min="0" max="20" step="0.1"
                            value={marks[student.id]?.pt ?? ''}
                            onChange={(e) => handleMarkChange(student.id, 'pt', e.target.value)}
                            onBlur={(e) => handleMarkChange(student.id, 'pt', clampMark(e.target.value))}
                            className="mark-input" placeholder="0" />
                        </td>
                        <td style={{ fontWeight: 'bold', textAlign: 'center', fontSize: '1rem' }}>{mt}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`grade-badge grade-${grade.toLowerCase()}`}>{grade}</span>
                        </td>
                        <td>
                          <input type="number" min="0"
                            value={marks[student.id]?.attendance ?? ''}
                            onChange={(e) => handleMarkChange(student.id, 'attendance', e.target.value)}
                            className="mark-input-sm" placeholder="0" />
                        </td>
                        <td>
                          <input type="number" min="0"
                            value={marks[student.id]?.totalDays ?? ''}
                            onChange={(e) => handleMarkChange(student.id, 'totalDays', e.target.value)}
                            className="mark-input-sm" placeholder="0" />
                        </td>
                        <td>
                          <input type="text"
                            value={marks[student.id]?.comments || ''}
                            onChange={(e) => handleMarkChange(student.id, 'comments', e.target.value)}
                            style={{ width: '120px', padding: '4px 6px', border: '1px solid var(--border)', borderRadius: '4px', fontSize: '0.8rem' }}
                            placeholder="Comment..." />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {student.status === 'published' ? (
                            <span className="status-badge status-published">Published</span>
                          ) : hasExistingMarks ? (
                            <span className="status-badge status-draft">Draft</span>
                          ) : hasUnsaved ? (
                            <span className="status-badge status-unsaved">Unsaved</span>
                          ) : (
                            <span className="status-badge status-pending">Pending</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {saveMsg[student.id] === 'saved' ? (
                            <span style={{ color: 'green', fontSize: '0.75rem' }}>Saved</span>
                          ) : saveMsg[student.id] === 'error' ? (
                            <span style={{ color: 'red', fontSize: '0.75rem' }}>Failed</span>
                          ) : (
                            <button className="btn btn-sm btn-outline-primary"
                              onClick={() => handleSingleSave(student)}
                              disabled={savingId === student.id}
                              title="Save this student's marks">
                              {savingId === student.id ? (
                                <span className="spinner-border spinner-border-sm" role="status" />
                              ) : (
                                'Save'
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <Users size={48} />
              <h3>{searchQuery ? 'No students match your search' : 'No Students Found'}</h3>
              <p>Students registered in this class will appear automatically based on their course, grade, and class. No manual addition needed.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <School size={24} /> Teacher Dashboard
          </h2>
          <p>Select a subject to enter marks for your students</p>
        </div>
      </div>

      {classes.length > 0 && (
        <div className="card" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '24px', padding: '8px 0', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ padding: '8px', borderRadius: '8px', background: '#e8f0fe' }}>
                <Users size={20} color="#1a73e8" />
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold', lineHeight: 1.2 }}>{classes.length}</div>
                <div style={{ fontSize: '0.8rem', color: '#666' }}>Classes</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ padding: '8px', borderRadius: '8px', background: '#d1fae5' }}>
                <Users size={20} color="#065f46" />
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold', lineHeight: 1.2 }}>{totalStudentsAll}</div>
                <div style={{ fontSize: '0.8rem', color: '#666' }}>Total Students</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ padding: '8px', borderRadius: '8px', background: '#fef3c7' }}>
                <BookOpen size={20} color="#92400e" />
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold', lineHeight: 1.2 }}>{totalSubjectsAll}</div>
                <div style={{ fontSize: '0.8rem', color: '#666' }}>Subjects</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {message && (
        <div className={`alert ${messageType === 'error' ? 'alert-error' : 'alert-success'}`}
             style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
             onClick={() => setMessage('')}>
          {messageType === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
          <span style={{ flex: 1 }}>{message}</span>
          <span style={{ fontSize: '12px', opacity: 0.7 }}>x</span>
        </div>
      )}

      {classes.length === 0 && !loading && (
        <div className="card">
          <div className="empty-state">
            <BookOpen size={48} />
            <h3>No Classes Assigned</h3>
            <p>You haven't been assigned to any classes yet. Contact the administrator to get assigned.</p>
            <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '8px' }}>
              Once assigned, registered students will appear here automatically.
            </p>
          </div>
        </div>
      )}

      {classes.map(cls => (
        <div key={cls.id} className="card" style={{ marginTop: '16px' }}>
          <div className="card-header">
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <GraduationCap size={20} color="var(--primary)" />
                {cls.level} - {cls.name}
                {cls.course_name ? <span style={{ fontSize: '0.85rem', color: '#666', fontWeight: 'normal', marginLeft: '4px' }}>({cls.course_name})</span> : ''}
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: '#666' }}>
                {cls.term_name} {cls.academic_year}
                {' | '}<strong>{cls.student_count}</strong> student{cls.student_count !== 1 ? 's' : ''}
                {' | '}<strong>{cls.subjects?.length || 0}</strong> subject{cls.subjects?.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          {cls.subjects && cls.subjects.length > 0 ? (
            <div className="subject-grid">
              {cls.subjects.map(subj => {
                const pct = subj.student_count > 0 ? (subj.marks_count / subj.student_count) * 100 : 0;
                return (
                  <div key={subj.id} className="subject-card" onClick={() => openSubject(cls, subj)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{subj.subject_name}</strong>
                      <BookOpen size={18} color="var(--primary)" />
                    </div>
                    <div className="subject-meta">
                      <span><Users size={14} /> {subj.student_count} students</span>
                      {subj.marks_count > 0 && <span className="text-success">✓ {subj.marks_count} graded</span>}
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{
                        width: `${Math.min(100, pct)}%`,
                        background: pct >= 100 ? '#10b981' : pct > 0 ? '#f59e0b' : '#e0e0e0'
                      }} />
                    </div>
                    <div className="subject-footer">
                      {subj.marks_count > 0
                        ? `${subj.marks_count}/${subj.student_count} graded (${Math.round(pct)}%)`
                        : 'No marks yet — click to start'}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-subjects">
              No subjects assigned. Contact the administrator.
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default TeacherDashboard;