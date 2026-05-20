import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import LoadingScreen from './components/LoadingScreen';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherRegister from './pages/TeacherRegister';
import StudentDashboard from './pages/StudentDashboard';
import Students from './pages/Students';
import Classes from './pages/Classes';
import Subjects from './pages/Subjects';
import Courses from './pages/Courses';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import DirectorDashboard from './pages/DirectorDashboard';
import Sidebar from './components/Sidebar';
import { useState, useEffect } from 'react';

const ProtectedRoute = ({ roles }) => {
  const { user } = useAuth();
  
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) {
    const dashboardPaths = { student: '/student', teacher: '/teacher', director: '/director', admin: '/', principal: '/' };
    return <Navigate to={dashboardPaths[user.role] || '/login'} />;
  }
  
  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
};

const AppRoutes = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [pageLoading, setPageLoading] = useState(false);
  const prevPath = location.pathname;

  useEffect(() => {
    setPageLoading(true);
    const timer = setTimeout(() => setPageLoading(false), 300);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  if (loading) return <LoadingScreen message="Authenticating..." />;
  if (pageLoading) return <LoadingScreen message="Loading..." />;
  
  const dashboardPath = user?.role === 'student' ? '/student' :
    user?.role === 'teacher' ? '/teacher' :
    user?.role === 'director' ? '/director' : '/';
  
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={dashboardPath} /> : <Login />} />
      <Route path="/teacher-register" element={user ? <Navigate to={dashboardPath} /> : <TeacherRegister />} />
      <Route element={<ProtectedRoute roles={['admin', 'principal', 'director']} />}>
        <Route index element={<Dashboard />} />
      </Route>
      <Route element={<ProtectedRoute roles={['admin', 'principal']} />}>
        <Route path="/courses" element={<Courses />} />
        <Route path="/students" element={<Students />} />
        <Route path="/classes" element={<Classes />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/reports" element={<Reports />} />
      </Route>
      <Route element={<ProtectedRoute roles={['teacher', 'admin', 'principal']} />}>
        <Route path="/teacher" element={<TeacherDashboard />} />
      </Route>
      <Route element={<ProtectedRoute roles={['student']} />}>
        <Route path="/student" element={<StudentDashboard />} />
        <Route path="/student/grades" element={<StudentDashboard />} />
        <Route path="/student/attendance" element={<StudentDashboard />} />
        <Route path="/student/notifications" element={<StudentDashboard />} />
        <Route path="/student/profile" element={<StudentDashboard />} />
      </Route>
      <Route element={<ProtectedRoute roles={['director']} />}>
        <Route path="/director" element={<DirectorDashboard />} />
      </Route>
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <AppRoutes />
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
