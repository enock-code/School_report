import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BookOpen, Users, GraduationCap, FileText, Settings, LogOut, LayoutDashboard, PenTool, Menu, X, Globe, Bell, Calendar, User } from 'lucide-react';

const Sidebar = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const { language, setLanguage, t, toggleLanguage } = useLanguage();

  const adminLinks = [
    { path: '/', icon: LayoutDashboard, label: 'dashboard' },
    { path: '/courses', icon: BookOpen, label: 'courses' },
    { path: '/students', icon: Users, label: 'students' },
    { path: '/classes', icon: GraduationCap, label: 'classes' },
    { path: '/subjects', icon: BookOpen, label: 'subjects' },
    { path: '/reports', icon: FileText, label: 'reports' },
    { path: '/settings', icon: Settings, label: 'settings' },
  ];

  const teacherLinks = [
    { path: '/teacher', icon: LayoutDashboard, label: 'dashboard' },
  ];

  const studentLinks = [
    { path: '/student', icon: LayoutDashboard, label: 'dashboard' },
    { path: '/student/grades', icon: BookOpen, label: 'grades' },
    { path: '/student/attendance', icon: Calendar, label: 'attendance' },
    { path: '/student/notifications', icon: Bell, label: 'notifications' },
    { path: '/student/profile', icon: User, label: 'profile' },
  ];

  const directorLinks = [
    { path: '/director', icon: LayoutDashboard, label: 'directorDashboard' },
  ];

  const links = user?.role === 'admin' || user?.role === 'principal' ? adminLinks :
    user?.role === 'teacher' ? teacherLinks :
    user?.role === 'student' ? studentLinks : directorLinks;

  return (
    <>
      <button className="mobile-menu-btn" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <GraduationCap size={28} />
          <h1>Sistema de Gestão E Lançamento de Notas</h1>
        </div>
        <nav className="sidebar-nav">
          {links.map(link => {
            const isActive = link.path === '/student' 
              ? location.pathname === '/student' || location.pathname.startsWith('/student/')
              : location.pathname === link.path;
            return (
              <Link
                key={link.path}
                to={link.path}
                className={`nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setIsOpen(false)}
              >
                <link.icon size={20} />
                {t(link.label)}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-user-name">{user?.firstName} {user?.lastName}</div>
            <div className="sidebar-user-role">{user?.role}</div>
          </div>
          <button onClick={logout} className="nav-link">
            <LogOut size={20} />
            {t('logout')}
          </button>
        </div>
        <button 
          onClick={toggleLanguage} 
          className="nav-link"
          style={{ marginTop: '8px' }}
        >
          <Globe size={20} />
          {language === 'pt' ? 'Português' : language === 'ln' ? 'Lingala' : 'English'}
        </button>
      </aside>
    </>
  );
};

export default Sidebar;