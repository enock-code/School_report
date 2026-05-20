import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useLanguage } from '../context/LanguageContext';
import Footer from '../components/Footer';
import { UserPlus, ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';

const TeacherRegister = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    gender: '',
    employeeId: '',
    subjectIds: [],
    classIds: [],
    courseIds: []
  });
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [expandedCourses, setExpandedCourses] = useState({});
  const [expandedGrades, setExpandedGrades] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [subjectsRes, classesRes, coursesRes] = await Promise.all([
          axios.get('/api/subjects'),
          axios.get('/api/classes'),
          axios.get('/api/courses')
        ]);
        setSubjects(subjectsRes.data);
        setClasses(classesRes.data);
        setCourses(coursesRes.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleMultiSelect = (field, id) => {
    setFormData(prev => {
      const current = prev[field];
      if (current.includes(id)) {
        return { ...prev, [field]: current.filter(item => item !== id) };
      } else {
        return { ...prev, [field]: [...current, id] };
      }
    });
  };

  const toggleCourseExpand = (courseId) => {
    setExpandedCourses(prev => ({ ...prev, [courseId]: !prev[courseId] }));
  };

  const toggleGradeExpand = (gradeKey) => {
    setExpandedGrades(prev => ({ ...prev, [gradeKey]: !prev[gradeKey] }));
  };

  const getSubjectsForCourse = (courseCode) => {
    return subjects.filter(s => s.code && s.code.startsWith(courseCode));
  };

  const getClassesByCourseAndGrade = useMemo(() => {
    const grouped = {};
    classes.forEach(cls => {
      const courseName = cls.course_name || '';
      const grade = cls.level || 'Other';
      if (!grouped[courseName]) grouped[courseName] = {};
      if (!grouped[courseName][grade]) grouped[courseName][grade] = [];
      grouped[courseName][grade].push(cls);
    });
    return grouped;
  }, [classes]);

  const selectedCourses = useMemo(() => {
    return courses.filter(c => formData.courseIds.includes(c.id));
  }, [courses, formData.courseIds]);

  const filteredSubjects = useMemo(() => {
    if (formData.courseIds.length === 0) return [];
    const selectedCodes = selectedCourses.map(c => c.code);
    return subjects.filter(s => {
      if (!s.code) return false;
      return selectedCodes.some(code => s.code.startsWith(code));
    });
  }, [subjects, formData.courseIds, selectedCourses]);

  const filteredClasses = useMemo(() => {
    if (formData.courseIds.length === 0) return [];
    return classes.filter(cls => formData.courseIds.includes(cls.course_id));
  }, [classes, formData.courseIds]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (!formData.firstName || !formData.lastName || !formData.email || !formData.password) {
      setError('Please fill in all required fields');
      setLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      setLoading(false);
      return;
    }

    try {
      const res = await axios.post('/api/auth/register', {
        ...formData,
        role: 'teacher'
      });
      setSuccess('Teacher registered successfully!');
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <button
        onClick={() => navigate('/login')}
        style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          background: 'var(--white)',
          border: '1px solid var(--border)',
          borderRadius: '8px',
          cursor: 'pointer',
          fontSize: '0.9rem',
          fontWeight: '500'
        }}
      >
        <ArrowLeft size={18} /> Back to Login
      </button>

      <div className="login-box" style={{ maxWidth: '900px', animation: 'fadeInUp 0.8s ease-out 0.3s both' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <img src="/logo.png" alt="Logo" style={{ width: '80px', height: '80px', objectFit: 'contain' }} />
        </div>
        <h2 style={{ textAlign: 'center' }}>Teacher Registration</h2>
        <p style={{ textAlign: 'center', marginBottom: '24px' }}>Register a new teacher account</p>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleSubmit}>
          <h3 style={{ marginBottom: '16px', fontSize: '1.1rem' }}>Personal Information</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
            <div className="form-group">
              <label className="form-label">First Name *</label>
              <input
                type="text"
                className="form-input"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                placeholder="First Name"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Last Name *</label>
              <input
                type="text"
                className="form-input"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Last Name"
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                type="email"
                className="form-input"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="teacher@school.com"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password *</label>
              <input
                type="password"
                className="form-input"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                minLength={6}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '16px' }}>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input
                type="tel"
                className="form-input"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+244 999 999 999"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Gender</label>
              <select
                className="form-select"
                name="gender"
                value={formData.gender}
                onChange={handleChange}
              >
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Employee ID</label>
              <input
                type="text"
                className="form-input"
                name="employeeId"
                value={formData.employeeId}
                onChange={handleChange}
                placeholder="Auto-generated if empty"
              />
            </div>
          </div>

          <h3 style={{ marginBottom: '16px', fontSize: '1.1rem', marginTop: '24px' }}>Academic Assignments</h3>

          <div className="form-group" style={{ marginBottom: '16px' }}>
            <label className="form-label">1. Select Departments/Courses (Select multiple)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' }}>
              {courses.filter(c => ['IT', 'BIO', 'ECO', 'SEC', 'PRI'].includes(c.code)).map(course => (
                <div
                  key={course.id}
                  onClick={() => handleMultiSelect('courseIds', course.id)}
                  style={{
                    padding: '12px',
                    border: formData.courseIds.includes(course.id) ? '2px solid var(--primary)' : '1px solid var(--border)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    background: formData.courseIds.includes(course.id) ? 'var(--primary-light)' : 'var(--white)',
                    fontSize: '0.9rem',
                    fontWeight: formData.courseIds.includes(course.id) ? '600' : '400',
                    transition: 'all 0.2s',
                    textAlign: 'center'
                  }}
                >
                  {course.name}
                </div>
              ))}
            </div>
          </div>

          {formData.courseIds.length > 0 && (
            <div className="form-group" style={{ marginBottom: '16px' }}>
              <label className="form-label">2. Select Classes (Select multiple)</label>
              <div style={{ marginTop: '8px' }}>
                {selectedCourses.map(course => {
                  const courseClasses = classes.filter(c => c.course_id === course.id);
                  const groupedByGrade = {};
                  courseClasses.forEach(cls => {
                    const grade = cls.level || 'Other';
                    if (!groupedByGrade[grade]) groupedByGrade[grade] = [];
                    groupedByGrade[grade].push(cls);
                  });

                  return (
                    <div key={course.id} style={{ marginBottom: '12px', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                      <div
                        onClick={() => toggleCourseExpand(course.id)}
                        style={{
                          padding: '12px',
                          background: 'var(--primary-light)',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontWeight: '600'
                        }}
                      >
                        <span>{course.name}</span>
                        {expandedCourses[course.id] ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                      </div>
                      {expandedCourses[course.id] && (
                        <div style={{ padding: '12px' }}>
                          {Object.entries(groupedByGrade).sort(([a], [b]) => a.localeCompare(b)).map(([grade, gradeClasses]) => (
                            <div key={grade} style={{ marginBottom: '8px' }}>
                              <div
                                onClick={() => toggleGradeExpand(`${course.id}-${grade}`)}
                                style={{
                                  padding: '8px 12px',
                                  background: '#f5f5f5',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  borderRadius: '4px',
                                  fontSize: '0.9rem',
                                  fontWeight: '500'
                                }}
                              >
                                <span>{grade}</span>
                                {expandedGrades[`${course.id}-${grade}`] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </div>
                              {expandedGrades[`${course.id}-${grade}`] && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', padding: '8px 0 8px 16px' }}>
                                  {gradeClasses.map(cls => (
                                    <div
                                      key={cls.id}
                                      onClick={() => handleMultiSelect('classIds', cls.id)}
                                      style={{
                                        padding: '8px 12px',
                                        border: formData.classIds.includes(cls.id) ? '2px solid var(--primary)' : '1px solid var(--border)',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        background: formData.classIds.includes(cls.id) ? 'var(--primary-light)' : 'var(--white)',
                                        fontSize: '0.85rem',
                                        transition: 'all 0.2s',
                                        textAlign: 'center'
                                      }}
                                    >
                                      {cls.name}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {formData.courseIds.length > 0 && (
            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label className="form-label">3. Select Subjects (Select multiple)</label>
              <div style={{ marginTop: '8px' }}>
                {selectedCourses.map(course => {
                  const courseSubjects = getSubjectsForCourse(course.code);
                  if (courseSubjects.length === 0) return null;
                  return (
                    <div key={course.id} style={{ marginBottom: '12px', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                      <div
                        onClick={() => toggleCourseExpand(`subj-${course.id}`)}
                        style={{
                          padding: '12px',
                          background: 'var(--primary-light)',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontWeight: '600'
                        }}
                      >
                        <span>{course.name} - Subjects</span>
                        {expandedCourses[`subj-${course.id}`] ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                      </div>
                      {expandedCourses[`subj-${course.id}`] && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', padding: '12px' }}>
                          {courseSubjects.map(subject => (
                            <div
                              key={subject.id}
                              onClick={() => handleMultiSelect('subjectIds', subject.id)}
                              style={{
                                padding: '8px 12px',
                                border: formData.subjectIds.includes(subject.id) ? '2px solid var(--primary)' : '1px solid var(--border)',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                background: formData.subjectIds.includes(subject.id) ? 'var(--primary-light)' : 'var(--white)',
                                fontSize: '0.85rem',
                                transition: 'all 0.2s',
                                textAlign: 'center'
                              }}
                            >
                              {subject.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={loading}
          >
            <UserPlus size={18} />
            {loading ? 'Registering...' : 'Register Teacher'}
          </button>
        </form>
      </div>
      <Footer />
    </div>
  );
};

export default TeacherRegister;
