# Sistema de Gestão E Lançamento de Notas - Specification

## Project Overview

**Project Name:** SchoolReportsPro
**Type:** Full-stack Web Application
**Core Functionality:** Digitize and automate student report creation, enabling teachers to generate professional report cards efficiently
**Target Users:** Admin, Teachers, Principal, Students, Parents

---

## Technology Stack

### Backend
- **Runtime:** Node.js with Express.js
- **Database:** MySQL with mysql2 driver
- **Authentication:** JWT with bcryptjs
- **File Processing:** Excel.js for CSV/Excel import
- **PDF Generation:** pdfkit

### Frontend
- **Framework:** React 18 with Vite
- **Routing:** React Router v6
- **State Management:** React Context API
- **HTTP Client:** Axios
- **Icons:** Lucide React
- **Charts:** Recharts
- **Date Handling:** date-fns

---

## UI/UX Specification

### Color Palette
- **Primary:** #FFD700 (Golden Yellow)
- **Secondary:** #FFF8DC (Cornsilk/Cream)
- **Accent:** #1E3A8A (Deep Blue)
- **Success:** #10B981 (Emerald Green)
- **Warning:** #F59E0B (Amber)
- **Error:** #EF4444 (Red)
- **Background:** #FEFCE8 (Light Cream)
- **Dark Background:** #1F2937 (Charcoal)
- **Text Primary:** #1F2937
- **Text Secondary:** #6B7280
- **Border:** #E5E7EB

### Typography
- **Font Family:** 'Inter', system-ui, sans-serif
- **Headings:** 700 weight
- **Body:** 400 weight
- **Sizes:**
  - H1: 2rem (32px)
  - H2: 1.5rem (24px)
  - H3: 1.25rem (20px)
  - Body: 1rem (16px)
  - Small: 0.875rem (14px)

### Layout Structure
- **Sidebar:** 260px fixed width (collapsible on mobile)
- **Main Content:** Fluid, max-width 1400px
- **Responsive Breakpoints:**
  - Mobile: < 640px
  - Tablet: 640px - 1024px
  - Desktop: > 1024px

### Components

#### Cards
- Background: white
- Border-radius: 12px
- Box-shadow: 0 1px 3px rgba(0,0,0,0.1)
- Padding: 24px

#### Buttons
- Primary: #FFD700 background, #1F2937 text
- Secondary: transparent, #1F2937 border
- Border-radius: 8px
- Padding: 10px 20px
- Hover: darken 10%

#### Tables
- Striped rows (#F9FAFB alternate)
- Hover: #FEF3C7
- Sticky header
- Sortable columns

#### Forms
- Input height: 44px
- Border: 1px solid #E5E7EB
- Focus: #FFD700 border
- Labels: uppercase, 12px, #6B7280

---

## Database Schema

### Users
```sql
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'teacher', 'principal', 'student', 'parent') NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  photo VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### Academic Terms
```sql
CREATE TABLE academic_terms (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  term INT NOT NULL,
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Classes
```sql
CREATE TABLE classes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  level VARCHAR(50) NOT NULL,
  academic_term_id INT REFERENCES academic_terms(id),
  teacher_id INT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Subjects
```sql
CREATE TABLE subjects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Class Subjects
```sql
CREATE TABLE class_subjects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  class_id INT REFERENCES classes(id),
  subject_id INT REFERENCES subjects(id),
  teacher_id INT REFERENCES users(id)
);
```

### Students
```sql
CREATE TABLE students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT REFERENCES users(id),
  student_id VARCHAR(50) UNIQUE NOT NULL,
  class_id INT REFERENCES classes(id),
  gender ENUM('male', 'female'),
  date_of_birth DATE,
  address TEXT,
  parent_phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Marks
```sql
CREATE TABLE marks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  student_id INT REFERENCES students(id),
  class_subject_id INT REFERENCES class_subjects(id),
  academic_term_id INT REFERENCES academic_terms(id),
  test_marks DECIMAL(5,2),
  exam_marks DECIMAL(5,2),
  attendance INT DEFAULT 0,
  comments TEXT,
  status ENUM('draft', 'published') DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE(student_id, class_subject_id, academic_term_id)
);
```

### Grading Scale
```sql
CREATE TABLE grading_scale (
  id INT PRIMARY KEY AUTO_INCREMENT,
  min_marks INT NOT NULL,
  max_marks INT NOT NULL,
  grade CHAR(1) NOT NULL,
  points DECIMAL(3,2),
  description VARCHAR(100)
);
```

---

## Functionality Specification

### Authentication
- Role-based login (5 roles)
- JWT token with 24h expiry
- Password reset via email (mock)
- Session persistence
- Protected routes per role

### Teacher Dashboard

#### Class/Subject Selection
- Dropdown for class selection
- Dropdown for subject selection
- Dropdown for academic term

#### Marks Entry
- Table with student rows
- Input fields for test marks (0-100)
- Input fields for exam marks (0-100)
- Auto-calculate total (test 40% + exam 60%)
- Auto-assign grade based on scale
- Auto-rank by performance

#### Attendance
- Days present input
- Auto-calculate percentage

#### Smart Features
- Comment suggestions based on performance:
  - A: "Excellent performance, keep up the outstanding work!"
  - B: "Good progress, continue working hard."
  - C: "Satisfactory performance, aim for improvement."
  - D: "Needs improvement, seek extra help."
  - F: "Significant improvement required."

#### Actions
- Save as draft
- Publish to students/parents
- Export to PDF

### Report Card Generator

#### Header Section
- School logo (uploaded by admin)
- School name and address
- Report title
- Academic term info

#### Student Details
- Student photo
- Student name
- Student ID
- Class
- Term

#### Performance Table
- Subject-wise marks
- Test marks / Exam marks / Total
- Grade per subject
- Subject position

#### Summary
- Total marks
- Average
- Overall grade
- Class position
- Attendance percentage

#### Comments
- Teacher comment
- Principal signature

#### Export
- PDF download
- Print option

### Admin Dashboard

#### Management
- CRUD for students
- CRUD for teachers
- CRUD for classes
- CRUD for subjects
- Grading scale configuration
- Academic term management

#### Import
- Excel/CSV bulk import
- Template download

#### Analytics
- Total students
- Total teachers
- Pass rate per class
- Average scores
- Charts and graphs

### Student/Parent Portal

#### Features
- View published reports
- Download PDF
- Academic history
- Notifications (mock)

---

## API Endpoints

### Auth
- POST /api/auth/login
- POST /api/auth/register
- POST /api/auth/refresh
- POST /api/auth/logout

### Users
- GET /api/users
- GET /api/users/:id
- POST /api/users
- PUT /api/users/:id
- DELETE /api/users/:id

### Classes
- GET /api/classes
- POST /api/classes
- PUT /api/classes/:id
- DELETE /api/classes/:id

### Subjects
- GET /api/subjects
- POST /api/subjects

### Marks
- GET /api/marks/:classId/:subjectId/:termId
- POST /api/marks
- PUT /api/marks/:id
- GET /api/marks/student/:studentId

### Reports
- GET /api/reports/:studentId/:termId
- POST /api/reports/publish

### Analytics
- GET /api/analytics/dashboard
- GET /api/analytics/class/:classId

---

## Acceptance Criteria

1. Users can register and login with role-based access
2. Teachers can select class/subject/term and enter marks
3. Marks auto-calculate total, average, grade, and rank
4. Report cards generate with professional layout
5. PDF export works correctly
6. Admin can manage all entities
7. Excel import works for bulk student entry
8. Dark mode toggle functions
9. Responsive on all devices
10. Page loads under 3 seconds