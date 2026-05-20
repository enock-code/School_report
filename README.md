# Sistema de Gestão E Lançamento de Notas

A professional and modern web application for digitizing and automating student report creation.

## Features

- **Role-based Authentication**: Admin, Teacher, Principal, Student, Parent
- **Teacher Dashboard**: Enter marks, auto-calculate totals/grades, save drafts, publish reports
- **Report Card Generator**: Professional PDF export with school branding
- **Admin Dashboard**: Manage students, teachers, classes, subjects, grading scale
- **Analytics**: Performance metrics, passing rates, top students

## Tech Stack

- **Frontend**: React 18 + Vite
- **Backend**: Node.js + Express
- **Database**: MySQL
- **Authentication**: JWT

## Getting Started

### Prerequisites

- Node.js 18+
- MySQL 8.0+

### Setup

1. **Configure Database**
   - Ensure MySQL is running
   - Create a user with permissions to create databases

2. **Install Backend Dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Configure Environment**
   Edit `backend/.env`:
   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=school_reports
   PORT=5000
   ```

4. **Start Backend**
   ```bash
   cd backend
   npm start
   ```

5. **Install Frontend Dependencies**
   ```bash
   cd frontend
   npm install
   ```

6. **Start Frontend**
   ```bash
   cd frontend
   npm run dev
   ```

7. **Access the App**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

### Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@school.com | admin123 |
| Teacher | teacher@school.com | admin123 |
| Principal | principal@school.com | admin123 |

## Project Structure

```
School/
├── backend/
│   ├── routes/          # API endpoints
│   ├── middleware/     # Auth middleware
│   ├── db.js          # Database setup
│   └── server.js      # Express server
├── frontend/
│   ├── src/
│   │   ├── pages/     # React pages
│   │   ├── components/ # UI components
│   │   └── context/  # Auth context
│   └── vite.config.js
└── SPEC.md           # Specification
```

## Key Features

- Auto-calculate total marks (Test 40% + Exam 60%)
- Automatic grade assignment (A-F)
- Smart comment suggestions based on performance
- PDF report card export
- Excel/CSV student import

## License

ISC