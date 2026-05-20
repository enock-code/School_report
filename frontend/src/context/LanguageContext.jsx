import { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

const translations = {
  pt: {
    appName: 'Sistema de Gestão e Lançamento de Notas',
    welcome: 'Bem-vindo',
    dashboard: 'Painel',
    teacherDashboard: 'Painel Professor',
    courses: 'Cursos',
    students: 'Alunos',
    teachers: 'Professores',
    classes: 'Turmas',
    subjects: 'Disciplinas',
    reports: 'Relatórios',
    settings: 'Configurações',
    logout: 'Sair',
    login: 'Entrar',
    email: 'Email',
    password: 'Palavra-passe',
    loginTitle: 'Entrar na sua conta',
    loginButton: 'Entrar',
    totalStudents: 'Total de Alunos',
    totalTeachers: 'Total de Professores',
    totalClasses: 'Total de Turmas',
    passRate: 'Taxa de Aprovação',
    recentStudents: 'Alunos Recentes',
    studentId: 'ID do Aluno',
    name: 'Nome',
    class: 'Turma',
    actions: 'Ações',
    view: 'Ver',
    noStudents: 'Nenhum aluno ainda. Adicione alunos para começar.',
    quickActions: 'Ações Rápidas',
    enterMarks: 'Inserir Notas',
    generateReports: 'Gerar Relatórios',
    alerts: 'Alertas',
    noAlerts: 'Nenhum alerta neste momento.',
    demoAccounts: 'Contas de Demonstração',
    admin: 'Admin',
    teacher: 'Professor',
    loading: 'A carregar...',
    footerBrand: 'Sistema de Gestão e Lançamento de Notas',
    contact: 'Contato',
    location: 'Localização',
    locationText: 'Avenida Vanduném Loy, depois do banco BAI Kimbango',
    advice: 'Use esta plataforma com responsabilidade. Espera-se que alunos e professores mantenham respeito, honestidade e integridade académica em todos os momentos.',
    copyright: 'Todos os direitos reservados.',
    language: 'Idioma',
    signUpTitle: 'Criar Conta',
    signUpButton: 'Registar',
    noAccount: 'Não tem conta? Registar',
    alreadyHaveAccount: 'Já tem conta? Entrar',
  },
  ln: {
    appName: 'Sistɛmu ya Boyangeli mpe Misolo',
    welcome: 'Mbote',
    dashboard: 'Paniɛ',
    teacherDashboard: 'Paniɛ ya Kulumbi',
    courses: 'Cours',
    students: 'Bana',
    teachers: 'Bakulumbi',
    classes: 'Klasɛ',
    subjects: 'Maprogramme',
    reports: 'Rapɔ',
    settings: 'Ndenge',
    logout: 'Kɔda',
    login: 'Kɔna',
    email: 'Imɛlɛ',
    password: 'Pɔsɔ',
    loginTitle: 'Kɔna na konti',
    loginButton: 'Kɔna',
    loginError: 'Akuti sɔ̂',
    totalStudents: 'Epɔngɔ ya bana',
    totalTeachers: 'Epɔngɔ ya bakulumbi',
    totalClasses: 'Epɔngɔ ya klasɛ',
    passRate: 'Tangua ya kokamwa',
    recentStudents: 'Bana ya kala',
    studentId: 'ID ya mwana',
    name: 'Nkombo',
    class: 'Klasɛ',
    actions: 'Mayebi',
    view: 'Monna',
    noStudents: 'Te bana mpenza. Adds bana.',
    quickActions: 'Mayebi ya ngolu',
    enterMarks: 'Ta misolo',
    generateReports: 'uka rapɔ',
    alerts: 'Alɛti',
    noAlerts: 'Te alɛti mpenza.',
    demoAccounts: 'Konti ya demonstration',
    admin: 'Admin',
    teacher: 'Kulumbi',
    loading: 'Kolemba...',
    footerBrand: 'Sistɛmu ya Boyangeli mpe Misolo',
    contact: 'Contact',
    location: 'Endɔ',
    locationText: 'Avenue Vanduném Loy, nsuka ya banki BAI Kimbango',
    advice: 'ukata platforme mo ngolu mpeza. Bana mpe bakulumbi bakelaki respect, honesty mpe integrity akademik.',
    copyright: 'Botona mponami.',
    language: 'Lokota',
  },
  en: {
    appName: 'Grade Management and Entry System',
    welcome: 'Welcome',
    dashboard: 'Dashboard',
    teacherDashboard: 'Teacher Dashboard',
    courses: 'Courses',
    students: 'Students',
    teachers: 'Teachers',
    classes: 'Classes',
    subjects: 'Subjects',
    reports: 'Reports',
    settings: 'Settings',
    logout: 'Logout',
    login: 'Login',
    email: 'Email',
    password: 'Password',
    loginTitle: 'Sign in to your account',
    loginButton: 'Sign In',
    loginError: 'Login failed',
    totalStudents: 'Total Students',
    totalTeachers: 'Total Teachers',
    totalClasses: 'Total Classes',
    passRate: 'Pass Rate',
    recentStudents: 'Recent Students',
    studentId: 'Student ID',
    name: 'Name',
    class: 'Class',
    actions: 'Actions',
    view: 'View',
    noStudents: 'No students yet. Add students to get started.',
    quickActions: 'Quick Actions',
    enterMarks: 'Enter Marks',
    generateReports: 'Generate Reports',
    alerts: 'Alerts',
    noAlerts: 'No alerts at this time.',
    demoAccounts: 'Demo Accounts',
    admin: 'Admin',
    teacher: 'Teacher',
    loading: 'Loading...',
    footerBrand: 'Grade Management and Entry System',
    contact: 'Contact',
    location: 'Location',
    locationText: 'Avenida Vanduném Loy, after BAI Kimbango bank',
    advice: 'Use this platform responsibly. Students and teachers are expected to maintain respect, honesty, and academic integrity at all times.',
    copyright: 'All rights reserved.',
    language: 'Language',
    signUpTitle: 'Create Account',
    signUpButton: 'Sign Up',
    noAccount: "Don't have an account? Sign Up",
    alreadyHaveAccount: 'Already have an account? Login',
  }
};

const languages = [
  { code: 'pt', name: 'Português', flag: '🇦🇴' },
  { code: 'ln', name: 'Lingala', flag: '🇨🇩' },
  { code: 'en', name: 'English', flag: '🇬🇧' }
];

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState('pt');
  
  const t = (key) => translations[language]?.[key] || translations.pt[key] || key;
  
  const toggleLanguage = () => {
    const currentIndex = languages.findIndex(l => l.code === language);
    const nextIndex = (currentIndex + 1) % languages.length;
    setLanguage(languages[nextIndex].code);
  };

  const getCurrentLanguage = () => languages.find(l => l.code === language);
  
  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, toggleLanguage, getCurrentLanguage, languages }}>
      {children}
    </LanguageContext.Provider>
  );
};