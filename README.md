# Secure Student Portal

A secure, role-based student portal built with vanilla JavaScript and Supabase. Features robust authentication with OTP, Row Level Security (RLS), and comprehensive CRUD operations for managing students, marks, and notices.

## Features

### Security Features
- **Role-Based Access Control (RBAC)**: Two roles - Student (read-only) and Admin (full CRUD)
- **Row Level Security (RLS)**: Database-level security ensuring students only see their own data
- **OTP Authentication**: Email-based one-time password for enhanced security
- **Rate Limiting**: Account lockout after 5 failed login attempts (15-minute cooldown)
- **Session Timeout**: Automatic logout after 30 minutes of inactivity
- **Input Validation**: Client-side validation with XSS prevention
- **Audit Logging**: Track all important actions for security monitoring

### Student Features
- View personal profile
- View marks across all semesters
- View active notices
- Export marks to CSV

### Admin Features
- View dashboard overview with statistics
- Full CRUD for students (Create, Read, Update, Delete)
- Full CRUD for marks
- Full CRUD for notices
- Advanced filtering and search
- Export data to CSV

## Tech Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend/Auth**: Supabase (PostgreSQL + Auth + RLS)
- **Styling**: Custom CSS with CSS Variables

## Project Structure

```
Secure Student Portal/
├── frontend/
│   ├── index.html              # Login page
│   ├── student-dashboard.html  # Student portal
│   ├── admin-dashboard.html    # Admin portal
│   ├── css/
│   │   ├── style.css          # Global styles
│   │   ├── login.css          # Login page styles
│   │   └── dashboard.css      # Dashboard styles
│   └── js/
│       ├── config.js          # Supabase configuration
│       ├── validation.js      # Input validation
│       ├── utils.js           # Utility functions
│       ├── auth.js            # Authentication module
│       ├── student.js         # Student dashboard module
│       └── admin.js           # Admin dashboard module
├── database/
│   └── schema.sql             # PostgreSQL schema with RLS
├── .gitignore
├── PRD.md                     # Product Requirements Document
├── prompt.md                  # Implementation guide
└── README.md                  # This file
```

## Setup Instructions

### 1. Create Supabase Project

1. Go to [Supabase](https://supabase.com) and create a new project
2. Note your project URL and anon key from Settings > API

### 2. Configure the Database

1. Open the Supabase SQL Editor
2. Copy and paste the contents of `database/schema.sql`
3. Run the script to create tables, RLS policies, and functions

### 3. Create Admin User

1. Go to Authentication > Users in Supabase
2. Click "Add User" and create an admin account
3. Copy the user's UUID
4. Run the following SQL (replace with your values):

```sql
INSERT INTO profiles (id, email, full_name, role)
VALUES (
    'your-admin-user-uuid',
    'admin@example.com',
    'System Administrator',
    'admin'
);
```

### 4. Configure Frontend

1. Open `frontend/js/config.js`
2. Replace the placeholder values with your Supabase credentials:

```javascript
const SUPABASE_URL = 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
```

### 5. Deploy

You can deploy the frontend using any static hosting service:

- **Netlify**: Drag and drop the `frontend` folder
- **Vercel**: Connect your GitHub repo
- **GitHub Pages**: Enable in repository settings
- **Supabase Hosting**: Use Supabase's built-in hosting

Or run locally with a simple HTTP server:

```bash
cd frontend
npx serve .
# or
python -m http.server 8000
```

## Usage

### For Admins

1. Login with admin credentials
2. Use the sidebar to navigate between Overview, Students, and Notices
3. Add students with the "+ Add Student" button
4. View/edit/delete students using action buttons
5. Manage marks by clicking the chart icon on any student
6. Create notices to communicate with students

### For Students

1. Login with student credentials (created by admin)
2. View your profile information
3. Check your marks across all semesters
4. Read active notices

## Security Notes

- Never commit your Supabase keys to version control
- Use environment variables in production
- Regularly review audit logs
- Enable Supabase's built-in email verification
- Consider enabling MFA for admin accounts

## Database Schema

### Tables

| Table | Description |
|-------|-------------|
| `profiles` | User profiles linked to Supabase Auth |
| `students` | Student information |
| `marks` | Student marks/grades |
| `notices` | Announcements |
| `audit_logs` | Security audit trail |

### Row Level Security

- Students can only read their own profile, marks
- Everyone can view active notices
- Admins have full access to all tables
- Audit logs are write-only for users, read-only for admins

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - feel free to use this project for learning or commercial purposes.

## Support

For issues or questions, please open a GitHub issue.
