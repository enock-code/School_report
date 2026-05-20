import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import { Globe, UserPlus, GraduationCap, Mail, Lock, Eye, EyeOff, School, BookOpen, Users, BarChart3 } from 'lucide-react';
import axios from 'axios';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [studentId, setStudentId] = useState('');
  const [error, setError] = useState('');
  const [loginType, setLoginType] = useState('email');
  const [isSignUp, setIsSignUp] = useState(false);
  const [signUpData, setSignUpData] = useState({
    firstName: '', lastName: '', password: '', gender: '', course: '', grade: '', classLetter: '', classId: '', dateOfBirth: ''
  });
  const [signUpError, setSignUpError] = useState('');
  const [signUpSuccess, setSignUpSuccess] = useState('');
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [expandedCourse, setExpandedCourse] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const { language, toggleLanguage } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    if (isSignUp) {
      const fetchData = async () => {
        try {
          const [classesRes, coursesRes] = await Promise.all([
            axios.get('/api/classes'),
            axios.get('/api/courses')
          ]);
          setClasses(classesRes.data);
          setCourses(coursesRes.data);
        } catch (err) {
          console.error(err);
        }
      };
      fetchData();
    }
  }, [isSignUp]);

  const ACADEMIC_STRUCTURE = {
    IT: {
      name: 'Information Technology',
      grades: {
        '10th': ['A', 'B', 'C', 'D', 'E', 'F'],
        '11th': ['A', 'B', 'C', 'D'],
        '12th': ['A', 'B']
      }
    },
    BIO: {
      name: 'Biological Physical Science',
      grades: {
        '10th': ['A']
      }
    },
    ECO: {
      name: 'Economic Legal Science',
      grades: {
        '10th': ['A'],
        '11th': ['B'],
        '12th': ['A']
      }
    },
    SEC: {
      name: 'Secondary School',
      grades: {
        '7th': ['A', 'B'],
        '8th': ['A', 'B'],
        '9th': ['A', 'B']
      }
    },
    PRI: {
      name: 'Primary School',
      grades: {
        '1st': ['A', 'B'],
        '2nd': ['A', 'B'],
        '3rd': ['A', 'B'],
        '4th': ['A', 'B'],
        '5th': ['A', 'B'],
        '6th': ['A', 'B']
      }
    }
  };

  const selectedClass = classes.find(c => c.id.toString() === signUpData.classId.toString());

  // Compute available grades based on selected course
  const availableGrades = useMemo(() => {
    if (!signUpData.course || !ACADEMIC_STRUCTURE[signUpData.course]) return [];
    return Object.keys(ACADEMIC_STRUCTURE[signUpData.course].grades).sort();
  }, [signUpData.course]);

  // Compute available class letters based on selected course and grade
  const availableClassLetters = useMemo(() => {
    if (!signUpData.course || !signUpData.grade) return [];
    const gradeData = ACADEMIC_STRUCTURE[signUpData.course]?.grades[signUpData.grade];
    return gradeData || [];
  }, [signUpData.course, signUpData.grade]);

  // Handle course change - reset grade and class
  const handleCourseChange = (course) => {
    setSignUpData({ ...signUpData, course, grade: '', classLetter: '', classId: '' });
  };

  // Handle grade change - reset class
  const handleGradeChange = (grade) => {
    setSignUpData({ ...signUpData, grade, classLetter: '', classId: '' });
  };

  // Handle class letter selection - find or prepare class
  const handleClassLetterChange = (letter) => {
    const className = `${signUpData.grade} ${letter}`;
    setSignUpData({ ...signUpData, classLetter: letter, className, classId: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      let userData;
      if (loginType === 'student') {
        userData = await login(null, password, studentId);
      } else {
        userData = await login(email, password);
      }
      if (userData) {
        if (userData.role === 'student') {
          navigate('/student');
        } else if (userData.role === 'teacher') {
          navigate('/teacher');
        } else {
          navigate('/');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setSignUpError('');
    setSignUpSuccess('');
    try {
      if (!signUpData.firstName || !signUpData.lastName || !signUpData.password || !signUpData.gender || !signUpData.course || !signUpData.grade || !signUpData.classLetter) {
        setSignUpError('Please fill in all required fields');
        return;
      }
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: signUpData.firstName,
          lastName: signUpData.lastName,
          password: signUpData.password,
          gender: signUpData.gender,
          course: signUpData.course,
          grade: signUpData.grade,
          className: signUpData.className,
          dateOfBirth: signUpData.dateOfBirth,
          role: 'student'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setSignUpSuccess(`Account created! Your Student ID is: ${data.studentId}. You can login with this ID.`);
      setIsSignUp(false);
      setStudentId(data.studentId);
      setPassword('');
    } catch (err) {
      setSignUpError(err.message);
    }
  };

  return (
    <div className="login-page">
      {/* Language Toggle */}
      <button className="language-toggle" onClick={toggleLanguage}>
        <Globe size={18} />
        {language === 'pt' ? 'Português' : language === 'ln' ? 'Lingala' : 'English'}
      </button>

      {/* Left Panel - Branding */}
      <div className="login-brand-panel">
        <div className="login-brand-content">
          <div className="login-brand-logo">
            <div className="login-logo-icon">🎓</div>
            <div>
              <h1>Sistema de Gestão E Lançamento de Notas</h1>
              <p>Sistema de Gestão Escolar</p>
            </div>
          </div>

          <h2>Welcome to Your Educational Journey</h2>
          <p>Access your grades, attendance, and academic progress all in one place.</p>

          <div className="login-features">
            {[
              { icon: BookOpen, text: 'View your grades and academic performance' },
              { icon: BarChart3, text: 'Track attendance and progress' },
              { icon: Users, text: 'Stay connected with notifications' }
            ].map((item, idx) => (
              <div key={idx} className="login-feature-item">
                <div className="login-feature-icon">
                  <item.icon size={20} color="var(--primary)" />
                </div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="login-form-panel">
        <div className="login-form-container">
          <div className="login-form-header">
            <div className="login-form-logo">🎓</div>
            <h2>{isSignUp ? 'Create Account' : 'Welcome Back'}</h2>
            <p>{isSignUp ? 'Register as a student' : 'Sign in to your account'}</p>
          </div>

          {error && (
            <div className="alert alert-error">{error}</div>
          )}
          {signUpError && (
            <div className="alert alert-error">{signUpError}</div>
          )}
          {signUpSuccess && (
            <div className="alert alert-success">{signUpSuccess}</div>
          )}

          {!isSignUp && (
            <div className="login-type-toggle">
              {[
                { type: 'email', icon: Mail, label: 'Email' },
                { type: 'student', icon: GraduationCap, label: 'Student ID' }
              ].map(option => (
                <button
                  key={option.type}
                  type="button"
                  className={`login-type-btn ${loginType === option.type ? 'active' : ''}`}
                  onClick={() => setLoginType(option.type)}
                >
                  <option.icon size={16} />
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {isSignUp ? (
            <form onSubmit={handleSignUp}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">First Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={signUpData.firstName}
                    onChange={(e) => setSignUpData({ ...signUpData, firstName: e.target.value })}
                    placeholder="First Name"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Last Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={signUpData.lastName}
                    onChange={(e) => setSignUpData({ ...signUpData, lastName: e.target.value })}
                    placeholder="Last Name"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Gender *</label>
                <div className="form-row">
                  <button
                    type="button"
                    className={`btn ${signUpData.gender === 'male' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSignUpData({ ...signUpData, gender: 'male' })}
                    style={{ flex: 1 }}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    className={`btn ${signUpData.gender === 'female' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSignUpData({ ...signUpData, gender: 'female' })}
                    style={{ flex: 1 }}
                  >
                    Female
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Date of Birth</label>
                <input
                  type="date"
                  className="form-input"
                  value={signUpData.dateOfBirth}
                  onChange={(e) => setSignUpData({ ...signUpData, dateOfBirth: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Course *</label>
                <select
                  className="form-input"
                  value={signUpData.course}
                  onChange={(e) => handleCourseChange(e.target.value)}
                  required
                >
                  <option value="">Select Course</option>
                  {Object.entries(ACADEMIC_STRUCTURE).map(([code, data]) => (
                    <option key={code} value={code}>{data.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Grade *</label>
                  <select
                    className="form-input"
                    value={signUpData.grade}
                    onChange={(e) => handleGradeChange(e.target.value)}
                    required
                    disabled={!signUpData.course}
                  >
                    <option value="">Select Grade</option>
                    {availableGrades.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Class *</label>
                  <select
                    className="form-input"
                    value={signUpData.classLetter}
                    onChange={(e) => handleClassLetterChange(e.target.value)}
                    required
                    disabled={!signUpData.grade}
                  >
                    <option value="">Select Class</option>
                    {availableClassLetters.map(letter => (
                      <option key={letter} value={letter}>{signUpData.grade} {letter}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Password *</label>
                <div className="input-with-icon input-with-toggle">
                  <Lock size={18} className="input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input input-with-padding"
                    value={signUpData.password}
                    onChange={(e) => setSignUpData({ ...signUpData, password: e.target.value })}
                    placeholder="••••••••"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                <UserPlus size={18} />
                Create Account
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">{loginType === 'email' ? 'Email' : 'Student ID'}</label>
                <div className="input-with-icon">
                  {loginType === 'email' ? (
                    <Mail size={18} className="input-icon" />
                  ) : (
                    <GraduationCap size={18} className="input-icon" />
                  )}
                  <input
                    type={loginType === 'email' ? 'email' : 'text'}
                    className="form-input input-with-padding"
                    value={loginType === 'email' ? email : studentId}
                    onChange={(e) => loginType === 'email' ? setEmail(e.target.value) : setStudentId(e.target.value)}
                    placeholder={loginType === 'email' ? "your@email.com" : "Enter your student ID"}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <div className="input-with-icon input-with-toggle">
                  <Lock size={18} className="input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input input-with-padding"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                <Lock size={18} />
                Sign In
              </button>
            </form>
          )}

          {!isSignUp && (
            <button
              onClick={() => navigate('/teacher-register')}
              className="link-btn teacher-link"
            >
              <UserPlus size={16} />
              Teacher Registration
            </button>
          )}

          <button
            onClick={() => { setIsSignUp(!isSignUp); setError(''); setSignUpError(''); setSignUpSuccess(''); }}
            className="link-btn"
          >
            {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
