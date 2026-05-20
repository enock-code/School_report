import { useState, useEffect } from 'react';
import axios from 'axios';
import { Download, Search, FileText } from 'lucide-react';

const Reports = () => {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [classesRes, termsRes] = await Promise.all([
        axios.get('/api/classes'),
        axios.get('/api/terms')
      ]);
      setClasses(classesRes.data);
      setTerms(termsRes.data);
      if (termsRes.data.length > 0) setSelectedTerm(termsRes.data[0].id);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const fetchStudents = async () => {
      if (selectedClass) {
        try {
          const res = await axios.get(`/api/classes/${selectedClass}/students`);
          setStudents(res.data);
        } catch (err) {
          console.error(err);
        }
      }
    };
    fetchStudents();
  }, [selectedClass]);

  const fetchReport = async () => {
    if (!selectedStudent || !selectedTerm) return;
    setLoading(true);
    setError('');
    setReport(null);
    try {
      const res = await axios.get(`/api/reports/${selectedStudent}/${selectedTerm}`);
      setReport(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!selectedStudent || !selectedTerm) return;
    try {
      const res = await axios.get(`/api/reports/pdf/${selectedStudent}/${selectedTerm}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `report_${selectedStudent}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
    }
  };

  const getGradeColor = (grade) => {
    const colors = { A: '#10B981', B: '#3B82F6', C: '#F59E0B', D: '#F97316', F: '#EF4444' };
    return colors[grade] || '#6B7280';
  };

  return (
    <div>
      <div className="page-header">
        <h2>Reports & Report Cards</h2>
        <p>View and generate student report cards</p>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Class</label>
            <select className="form-select" value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSelectedStudent(''); setReport(null); }}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Term</label>
            <select className="form-select" value={selectedTerm} onChange={e => { setSelectedTerm(e.target.value); setReport(null); }}>
              <option value="">Select Term</option>
              {terms.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Student</label>
            <select className="form-select" value={selectedStudent} onChange={e => { setSelectedStudent(e.target.value); setReport(null); }} disabled={!selectedClass}>
              <option value="">Select Student</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={fetchReport} disabled={!selectedStudent || !selectedTerm || loading} style={{ marginTop: 'auto' }}>
            <Search size={18} /> {loading ? 'Loading...' : 'View Report'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {report && (
        <>
          <div className="card">
            <div className="card-header">
              <h3>Report Card Preview</h3>
              <button className="btn btn-primary" onClick={handleDownload}>
                <Download size={18} /> Download PDF
              </button>
            </div>

            <div style={{ background: '#FFD700', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
              <h2 style={{ textAlign: 'center', margin: 0 }}>{report.settings.school_name}</h2>
              <p style={{ textAlign: 'center', margin: '4px 0' }}>{report.settings.school_address}</p>
              <p style={{ textAlign: 'center', margin: 0 }}>Report Card - {report.term.name}</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
              <div>
                <p><strong>Student Name:</strong> {report.student.first_name} {report.student.last_name}</p>
                <p><strong>Student ID:</strong> {report.student.student_id}</p>
              </div>
              <div>
                <p><strong>Class:</strong> {report.student.class_name}</p>
                <p><strong>Academic Year:</strong> {report.term.academic_year}</p>
              </div>
            </div>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>MAC</th>
                    <th>NPP</th>
                    <th>PT</th>
                    <th>Total (MT)</th>
                    <th>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {report.marks.map((m, i) => (
                    <tr key={i}>
                      <td>{m.subject_name}</td>
                      <td>{m.mac.toFixed(2)}</td>
                      <td>{m.npp.toFixed(2)}</td>
                      <td>{m.pt.toFixed(2)}</td>
                      <td><strong>{m.total.toFixed(2)}</strong></td>
                      <td style={{ color: getGradeColor(m.grade), fontWeight: 'bold' }}>{m.grade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {report.marks.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginTop: '20px', padding: '20px', background: '#1F2937', borderRadius: '8px', color: 'white' }}>
                <div><p><strong>Total:</strong> {report.summary.totalMarks}</p></div>
                <div><p><strong>Average:</strong> {report.summary.average}</p></div>
                <div><p><strong>Grade:</strong> {report.summary.grade}</p></div>
                <div><p><strong>Attendance:</strong> {report.summary.attendancePercent}%</p></div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>
                <p>No marks available for this student in the selected term.</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Reports;