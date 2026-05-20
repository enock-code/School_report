import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit, Trash2, Search } from 'lucide-react';

const Classes = () => {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [terms, setTerms] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', level: '', academicTermId: '', teacherId: '', courseId: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [classesRes, teachersRes, termsRes, coursesRes] = await Promise.all([
        axios.get('/api/classes'),
        axios.get('/api/users/teachers'),
        axios.get('/api/terms'),
        axios.get('/api/courses')
      ]);
      setClasses(classesRes.data);
      setTeachers(teachersRes.data);
      setTerms(termsRes.data);
      setCourses(coursesRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await axios.put(`/api/classes/${editingId}`, form);
      } else {
        await axios.post('/api/classes', form);
      }
      setShowModal(false);
      fetchData();
setForm({ name: '', level: '', academicTermId: '', teacherId: '', courseId: '' });
    } catch (err) {
      alert('Error saving class');
    }
  };

  const handleEdit = async (id) => {
    try {
      const res = await axios.get(`/api/classes/${id}`);
      setForm({
        name: res.data.name,
        level: res.data.level,
        academicTermId: res.data.academic_term_id || '',
        teacherId: res.data.teacher_id || '',
        courseId: res.data.course_id || ''
      });
      setEditingId(id);
      setShowModal(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this class?')) {
      try {
        await axios.delete(`/api/classes/${id}`);
        fetchData();
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <h2>Classes Management</h2>
        <p>Manage class sections</p>
      </div>

      <div className="card">
        <div className="header-row">
          <h3>Classes</h3>
          <button className="btn btn-primary" onClick={() => { setEditingId(null); setForm({ name: '', level: '', academicTermId: '', teacherId: '' }); setShowModal(true); }}>
            <Plus size={18} /> Add Class
          </button>
        </div>

        {classes.length > 0 ? (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Class Name</th>
<th>Level</th>
                    <th>Term</th>
                    <th>Course</th>
                    <th>Teacher</th>
                    <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {classes.map(cls => (
                  <tr key={cls.id}>
                    <td>{cls.name}</td>
                    <td>{cls.level}</td>
                    <td>{cls.teacher_name || '-'}</td>
                    <td>{cls.term_name || '-'}</td>
                    <td>{cls.course_name || '-'}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm btn-secondary" onClick={() => handleEdit(cls.id)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(cls.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Search size={48} />
            <p>No classes found.</p>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit Class' : 'Add Class'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Class Name</label>
                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Level</label>
                <select className="form-select" value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                  <option value="">Select Level</option>
                  <option value="Form 1">Form 1</option>
                  <option value="Form 2">Form 2</option>
                  <option value="Form 3">Form 3</option>
                  <option value="Form 4">Form 4</option>
                  <option value="Grade 1">Grade 1</option>
                  <option value="Grade 2">Grade 2</option>
                  <option value="Grade 3">Grade 3</option>
                  <option value="Grade 4">Grade 4</option>
                  <option value="Grade 5">Grade 5</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Academic Term</label>
                <select className="form-select" value={form.academicTermId} onChange={e => setForm({ ...form, academicTermId: e.target.value })}>
                  <option value="">Select Term</option>
                  {terms.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Class Teacher</label>
                <select className="form-select" value={form.teacherId} onChange={e => setForm({ ...form, teacherId: e.target.value })}>
                  <option value="">Select Teacher</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Course</label>
                <select className="form-select" value={form.courseId} onChange={e => setForm({ ...form, courseId: e.target.value })}>
                  <option value="">Select Course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>{editingId ? 'Update' : 'Add'} Class</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Classes;