import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit, Trash2, Search } from 'lucide-react';

const Subjects = () => {
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', code: '' });
  const [classSubjectForm, setClassSubjectForm] = useState({ classId: '', subjectId: '', teacherId: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [subjectsRes, classesRes, teachersRes] = await Promise.all([
        axios.get('/api/subjects'),
        axios.get('/api/classes'),
        axios.get('/api/users/teachers')
      ]);
      setSubjects(subjectsRes.data);
      setClasses(classesRes.data);
      setTeachers(teachersRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/subjects', form);
      setShowModal(false);
      fetchData();
      setForm({ name: '', code: '' });
    } catch (err) {
      alert('Error saving subject');
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this subject?')) {
      try {
        await axios.delete(`/api/subjects/${id}`);
        fetchData();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAssignSubject = async (e) => {
    e.preventDefault();
    if (!classSubjectForm.classId || !classSubjectForm.subjectId) {
      alert('Please select both a class and a subject');
      return;
    }
    try {
      await axios.post('/api/subjects/class', { ...classSubjectForm, teacherId: classSubjectForm.teacherId || null });
      alert('Subject assigned to class successfully');
      setClassSubjectForm({ classId: '', subjectId: '', teacherId: '' });
    } catch (err) {
      alert(err.response?.data?.message || 'Error assigning subject');
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <h2>Subjects Management</h2>
        <p>Manage subjects and class assignments</p>
      </div>

      <div className="card">
        <div className="header-row">
          <h3>Subjects</h3>
          <button className="btn btn-primary" onClick={() => { setEditingId(null); setForm({ name: '', code: '' }); setShowModal(true); }}>
            <Plus size={18} /> Add Subject
          </button>
        </div>

        {subjects.length > 0 ? (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Subject Name</th>
                  <th>Code</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map(subject => (
                  <tr key={subject.id}>
                    <td>{subject.name}</td>
                    <td>{subject.code || '-'}</td>
                    <td>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(subject.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Search size={48} />
            <p>No subjects found.</p>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Assign Subject to Class</h3>
        </div>
        <form onSubmit={handleAssignSubject}>
          <div className="filter-bar">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <select className="form-select" value={classSubjectForm.classId} onChange={e => setClassSubjectForm({ ...classSubjectForm, classId: e.target.value })}>
                <option value="">Select Class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <select className="form-select" value={classSubjectForm.subjectId} onChange={e => setClassSubjectForm({ ...classSubjectForm, subjectId: e.target.value })}>
                <option value="">Select Subject</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <select className="form-select" value={classSubjectForm.teacherId} onChange={e => setClassSubjectForm({ ...classSubjectForm, teacherId: e.target.value })}>
                <option value="">Select Teacher</option>
                {teachers.map(t => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Assign</button>
          </div>
        </form>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Subject</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Subject Name</label>
                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Subject Code</label>
                <input className="form-input" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Add Subject</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Subjects;