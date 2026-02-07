-- ============================================================
-- Secure Student Portal - Database Schema
-- Supabase PostgreSQL with Row Level Security (RLS)
-- ============================================================

-- IMPORTANT: Run this script in your Supabase SQL Editor
-- Make sure to enable RLS on all tables after creation

-- ============================================================
-- EXTENSIONS
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUM TYPES
-- ============================================================
CREATE TYPE user_role AS ENUM ('admin', 'student');
CREATE TYPE notice_priority AS ENUM ('low', 'medium', 'high');
CREATE TYPE exam_type AS ENUM ('regular', 'midterm', 'final', 'practical', 'internal');

-- ============================================================
-- PROFILES TABLE
-- Stores user profile information linked to Supabase Auth
-- ============================================================
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'student',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for faster role-based queries
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_email ON profiles(email);

-- ============================================================
-- STUDENTS TABLE
-- Stores student-specific information
-- ============================================================
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    roll_number TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    department TEXT NOT NULL,
    year INTEGER NOT NULL CHECK (year >= 1 AND year <= 4),
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
    phone TEXT,
    address TEXT,
    date_of_birth DATE,
    guardian_name TEXT,
    guardian_phone TEXT,
    admission_date DATE DEFAULT CURRENT_DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_students_user_id ON students(user_id);
CREATE INDEX idx_students_roll_number ON students(roll_number);
CREATE INDEX idx_students_department ON students(department);
CREATE INDEX idx_students_year ON students(year);
CREATE INDEX idx_students_semester ON students(semester);

-- ============================================================
-- MARKS TABLE
-- Stores student marks/grades
-- ============================================================
CREATE TABLE marks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    marks INTEGER NOT NULL CHECK (marks >= 0),
    max_marks INTEGER NOT NULL DEFAULT 100 CHECK (max_marks > 0),
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
    exam_type exam_type DEFAULT 'regular',
    exam_date DATE,
    remarks TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure marks don't exceed max_marks
    CONSTRAINT marks_valid CHECK (marks <= max_marks)
);

-- Indexes for common queries
CREATE INDEX idx_marks_student_id ON marks(student_id);
CREATE INDEX idx_marks_semester ON marks(semester);
CREATE INDEX idx_marks_exam_date ON marks(exam_date);

-- ============================================================
-- NOTICES TABLE
-- Stores announcements and notices
-- ============================================================
CREATE TABLE notices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    priority notice_priority DEFAULT 'medium',
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    author_name TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_notices_is_active ON notices(is_active);
CREATE INDEX idx_notices_priority ON notices(priority);
CREATE INDEX idx_notices_expires_at ON notices(expires_at);
CREATE INDEX idx_notices_created_at ON notices(created_at DESC);

-- ============================================================
-- AUDIT LOGS TABLE
-- Tracks all important actions for security auditing
-- ============================================================
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    table_name TEXT,
    record_id TEXT,
    changes JSONB,
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for audit queries
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX idx_audit_logs_table_name ON audit_logs(table_name);

-- ============================================================
-- UPDATED_AT TRIGGER FUNCTION
-- Automatically updates the updated_at column
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all relevant tables
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_students_updated_at
    BEFORE UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_marks_updated_at
    BEFORE UPDATE ON marks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notices_updated_at
    BEFORE UPDATE ON notices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- HELPER FUNCTIONS FOR RLS
-- ============================================================

-- Check if current user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get current user's student ID
CREATE OR REPLACE FUNCTION get_current_student_id()
RETURNS UUID AS $$
BEGIN
    RETURN (
        SELECT id FROM students 
        WHERE user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- PROFILES RLS POLICIES
-- ============================================================

-- Users can view their own profile
CREATE POLICY "Users can view own profile"
    ON profiles FOR SELECT
    USING (id = auth.uid());

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
    ON profiles FOR SELECT
    USING (is_admin());

-- Admins can insert profiles
CREATE POLICY "Admins can insert profiles"
    ON profiles FOR INSERT
    WITH CHECK (is_admin());

-- Admins can update profiles
CREATE POLICY "Admins can update profiles"
    ON profiles FOR UPDATE
    USING (is_admin());

-- ============================================================
-- STUDENTS RLS POLICIES
-- ============================================================

-- Students can view their own record
CREATE POLICY "Students can view own record"
    ON students FOR SELECT
    USING (user_id = auth.uid());

-- Admins can view all students
CREATE POLICY "Admins can view all students"
    ON students FOR SELECT
    USING (is_admin());

-- Admins can insert students
CREATE POLICY "Admins can insert students"
    ON students FOR INSERT
    WITH CHECK (is_admin());

-- Admins can update students
CREATE POLICY "Admins can update students"
    ON students FOR UPDATE
    USING (is_admin());

-- Admins can delete students
CREATE POLICY "Admins can delete students"
    ON students FOR DELETE
    USING (is_admin());

-- ============================================================
-- MARKS RLS POLICIES
-- ============================================================

-- Students can view their own marks
CREATE POLICY "Students can view own marks"
    ON marks FOR SELECT
    USING (student_id = get_current_student_id());

-- Admins can view all marks
CREATE POLICY "Admins can view all marks"
    ON marks FOR SELECT
    USING (is_admin());

-- Admins can insert marks
CREATE POLICY "Admins can insert marks"
    ON marks FOR INSERT
    WITH CHECK (is_admin());

-- Admins can update marks
CREATE POLICY "Admins can update marks"
    ON marks FOR UPDATE
    USING (is_admin());

-- Admins can delete marks
CREATE POLICY "Admins can delete marks"
    ON marks FOR DELETE
    USING (is_admin());

-- ============================================================
-- NOTICES RLS POLICIES
-- ============================================================

-- Everyone can view active notices
CREATE POLICY "Everyone can view active notices"
    ON notices FOR SELECT
    USING (
        is_active = TRUE 
        AND (expires_at IS NULL OR expires_at > NOW())
    );

-- Admins can view all notices
CREATE POLICY "Admins can view all notices"
    ON notices FOR SELECT
    USING (is_admin());

-- Admins can insert notices
CREATE POLICY "Admins can insert notices"
    ON notices FOR INSERT
    WITH CHECK (is_admin());

-- Admins can update notices
CREATE POLICY "Admins can update notices"
    ON notices FOR UPDATE
    USING (is_admin());

-- Admins can delete notices
CREATE POLICY "Admins can delete notices"
    ON notices FOR DELETE
    USING (is_admin());

-- ============================================================
-- AUDIT LOGS RLS POLICIES
-- ============================================================

-- Everyone can insert audit logs (for their own actions)
CREATE POLICY "Users can insert own audit logs"
    ON audit_logs FOR INSERT
    WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- Only admins can view audit logs
CREATE POLICY "Admins can view audit logs"
    ON audit_logs FOR SELECT
    USING (is_admin());

-- ============================================================
-- INITIAL ADMIN USER SETUP
-- NOTE: Run this after creating your first admin user via Supabase Auth
-- Replace the UUID and email with your actual admin user's info
-- ============================================================

-- Example: Insert admin profile (uncomment and modify)
-- INSERT INTO profiles (id, email, full_name, role)
-- VALUES (
--     'your-admin-user-uuid-here',
--     'admin@example.com',
--     'System Administrator',
--     'admin'
-- );

-- ============================================================
-- SAMPLE DATA (Optional - for testing)
-- Uncomment to insert sample data
-- ============================================================

/*
-- Sample notices
INSERT INTO notices (title, description, priority, is_active, author_name) VALUES
('Welcome to the New Semester', 'Welcome back students! Classes begin on [date]. Please check your schedules.', 'high', true, 'Admin'),
('Library Hours Extended', 'The library will now be open until 10 PM on weekdays.', 'medium', true, 'Admin'),
('Sports Day Announcement', 'Annual sports day will be held on [date]. All are welcome to participate.', 'low', true, 'Admin');
*/

-- ============================================================
-- VIEWS (Optional - for easier querying)
-- ============================================================

-- View for student marks with calculated grades
CREATE OR REPLACE VIEW student_marks_view AS
SELECT 
    m.id,
    m.student_id,
    s.full_name AS student_name,
    s.roll_number,
    m.subject,
    m.marks,
    m.max_marks,
    ROUND((m.marks::NUMERIC / m.max_marks::NUMERIC) * 100, 2) AS percentage,
    CASE 
        WHEN (m.marks::NUMERIC / m.max_marks::NUMERIC) * 100 >= 90 THEN 'A+'
        WHEN (m.marks::NUMERIC / m.max_marks::NUMERIC) * 100 >= 80 THEN 'A'
        WHEN (m.marks::NUMERIC / m.max_marks::NUMERIC) * 100 >= 70 THEN 'B'
        WHEN (m.marks::NUMERIC / m.max_marks::NUMERIC) * 100 >= 60 THEN 'C'
        WHEN (m.marks::NUMERIC / m.max_marks::NUMERIC) * 100 >= 50 THEN 'D'
        ELSE 'F'
    END AS grade,
    m.semester,
    m.exam_type,
    m.exam_date
FROM marks m
JOIN students s ON m.student_id = s.id;

-- ============================================================
-- FUNCTIONS FOR STATISTICS
-- ============================================================

-- Get student statistics
CREATE OR REPLACE FUNCTION get_student_stats(p_student_id UUID)
RETURNS TABLE (
    total_subjects BIGINT,
    average_percentage NUMERIC,
    highest_marks INTEGER,
    lowest_marks INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::BIGINT,
        ROUND(AVG((marks::NUMERIC / max_marks::NUMERIC) * 100), 2),
        MAX(marks),
        MIN(marks)
    FROM marks
    WHERE student_id = p_student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get department-wise student count
CREATE OR REPLACE FUNCTION get_department_stats()
RETURNS TABLE (
    department TEXT,
    student_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        s.department,
        COUNT(*)::BIGINT
    FROM students s
    WHERE s.is_active = TRUE
    GROUP BY s.department
    ORDER BY student_count DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- GRANT PERMISSIONS
-- ============================================================

-- Grant usage on sequences if any
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Grant execute on functions
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION get_current_student_id() TO authenticated;
GRANT EXECUTE ON FUNCTION get_student_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_department_stats() TO authenticated;

-- ============================================================
-- END OF SCHEMA
-- ============================================================
