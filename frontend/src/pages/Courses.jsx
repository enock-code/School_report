import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BookOpen, Users, GraduationCap, Plus, Edit, Trash2 } from 'lucide-react';

const courseAccent = (code) => {
  const map = {
    'BIO': 'bio', 'IT': 'it', 'ECO': 'eco',
    'JUR': 'jur', 'PHY': 'phy', 'PRI': 'pri', 'SEC': 'sec'
  };
  return map[code] || 'default';
};

const Courses = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const res = await axios.get('/api/analytics/courses');
      setCourses(res.data);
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
        await axios.put(`/api/courses/${editingId}`, form);
      } else {
        await axios.post('/api/courses', form);
      }
      setShowModal(false);
      setEditingId(null);
      setForm({ name: '', code: '', description: '' });
      fetchCourses();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving course');
    }
  };

  const handleEdit = (course) => {
    setForm({ name: course.name, code: course.code, description: course.description });
    setEditingId(course.id);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this course?')) {
      try {
        await axios.delete(`/api/courses/${id}`);
        fetchCourses();
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (loading) return <div className="empty-state">{t('loading')}</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>{t('courses')}</h2>
          <p>Manage your school courses and view class/student distribution</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setEditingId(null); setForm({ name: '', code: '', description: '' }); setShowModal(true); }}>
          <Plus size={18} /> {t('add')} Course
        </button>
      </div>

      <div className="courses-grid">
        {courses.map((course) => {
          const accent = courseAccent(course.code);
          const hasClasses = course.studentsByClass && course.studentsByClass.length > 0;

          return (
            <div key={course.id} className="course-card" style={{ animation: 'fadeInUp 0.5s ease-out' }}>
              <div className="course-header">
                <div className="course-title-row">
                  <div className={`course-icon course-icon-${accent}`}>
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <h3 className="course-title">{course.name}</h3>
                    <span className={`course-code course-code-${accent}`}>{course.code}</span>
                  </div>
                </div>
                <div className="course-actions">
                  <button className="btn btn-sm btn-secondary" onClick={() => handleEdit(course)}><Edit size={14} /></button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(course.id)}><Trash2 size={14} /></button>
                </div>
              </div>

              <p className="course-description">{course.description || 'No description'}</p>

              <div className="course-stats">
                <div className="course-stat">
                  <div className="course-stat-label">
                    <GraduationCap size={15} /> {t('classes')}
                  </div>
                  <div className="course-stat-value">{course.classCount || 0}</div>
                </div>
                <div className="course-stat">
                  <div className="course-stat-label">
                    <Users size={15} /> {t('students')}
                  </div>
                  <div className="course-stat-value">{course.totalStudents || 0}</div>
                </div>
              </div>

              {hasClasses && (
                <div>
                  <div className="course-classes-header">
                    <span className="course-classes-title">{t('classes')}</span>
                    <span className="course-classes-count">{course.studentsByClass.length} {course.studentsByClass.length === 1 ? 'class' : 'classes'}</span>
                  </div>
                  <div className="course-classes-list">
                    {course.studentsByClass.map(cls => (
                      <div key={cls.id} className={`course-class-row${cls.studentCount > 0 ? ' has-students' : ''}`}>
                        <span className="course-class-name">{cls.name}</span>
                        <span className={`course-class-count${cls.studentCount > 0 ? ' has-students' : ''}`}>
                          {cls.studentCount || 'No'} {cls.studentCount === 1 ? 'student' : 'students'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {courses.length === 0 && (
        <div className="card course-empty">
          <BookOpen size={48} />
          <p>No courses found. Create your first course above.</p>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit' : 'Add'} Course</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Course Name</label>
                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Course Code</label>
                <input className="form-input" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-input" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} style={{ height: 'auto', padding: '12px 16px' }} />
              </div>
              <button type="submit" className="btn btn-primary btn-full">{editingId ? 'Update' : 'Add'} Course</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Courses;
