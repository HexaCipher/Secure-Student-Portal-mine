/**
 * Admin Controller
 * Secure Student Portal
 * 
 * Full CRUD operations for admin users
 */

const { createClient } = require('@supabase/supabase-js');

const supabaseAdmin = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

// ==================== STUDENT MANAGEMENT ====================

/**
 * Get all students with pagination
 */
const getAllStudents = async (req, res) => {
    const { page = 1, limit = 20, search, department } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabaseAdmin
        .from('students')
        .select(`
            *,
            profiles (
                id,
                email,
                full_name,
                role
            )
        `, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
    
    if (search) {
        query = query.or(`roll_number.ilike.%${search}%,profiles.full_name.ilike.%${search}%`);
    }
    
    if (department) {
        query = query.eq('department', department);
    }
    
    const { data: students, error, count } = await query;
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch students',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        data: students || [],
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: count,
            pages: Math.ceil(count / limit)
        }
    });
};

/**
 * Get student by ID
 */
const getStudentById = async (req, res) => {
    const { id } = req.params;
    
    const { data: student, error } = await supabaseAdmin
        .from('students')
        .select(`
            *,
            profiles (*)
        `)
        .eq('id', id)
        .single();
    
    if (error || !student) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Student not found'
        });
    }
    
    res.json({
        success: true,
        data: student
    });
};

/**
 * Create new student
 */
const createStudent = async (req, res) => {
    const { email, full_name, roll_number, department, semester, password } = req.body;
    
    // Create auth user
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: password || 'TempPass123!',
        email_confirm: true,
        user_metadata: {
            full_name
        }
    });
    
    if (authError) {
        return res.status(400).json({
            success: false,
            error: 'Failed to create user',
            message: authError.message
        });
    }
    
    // Create profile
    const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .insert({
            id: authUser.user.id,
            email,
            full_name,
            role: 'student'
        });
    
    if (profileError) {
        // Rollback - delete auth user
        await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
        
        return res.status(400).json({
            success: false,
            error: 'Failed to create profile',
            message: profileError.message
        });
    }
    
    // Create student record
    const { data: student, error: studentError } = await supabaseAdmin
        .from('students')
        .insert({
            profile_id: authUser.user.id,
            roll_number,
            department,
            semester
        })
        .select()   
        .single();
    
    if (studentError) {
        // Rollback
        await supabaseAdmin.from('profiles').delete().eq('id', authUser.user.id);
        await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
        
        return res.status(400).json({
            success: false,
            error: 'Failed to create student',
            message: studentError.message
        });
    }
    
    // Log action
    await logAuditEvent(req.user.id, 'create_student', 'students', student.id, {
        email, roll_number, department
    });
    
    res.status(201).json({
        success: true,
        message: 'Student created successfully',
        data: student
    });
};

/**
 * Update student
 */
const updateStudent = async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    
    // Get current student
    const { data: existingStudent } = await supabaseAdmin
        .from('students')
        .select('*, profiles(*)')
        .eq('id', id)
        .single();
    
    if (!existingStudent) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Student not found'
        });
    }
    
    // Update profile if applicable
    if (updates.email || updates.full_name) {
        const profileUpdates = {};
        if (updates.email) profileUpdates.email = updates.email;
        if (updates.full_name) profileUpdates.full_name = updates.full_name;
        
        await supabaseAdmin
            .from('profiles')
            .update(profileUpdates)
            .eq('id', existingStudent.profile_id);
    }
    
    // Update student record
    const studentUpdates = {};
    if (updates.roll_number) studentUpdates.roll_number = updates.roll_number;
    if (updates.department) studentUpdates.department = updates.department;
    if (updates.semester) studentUpdates.semester = updates.semester;
    studentUpdates.updated_at = new Date().toISOString();
    
    const { data: student, error } = await supabaseAdmin
        .from('students')
        .update(studentUpdates)
        .eq('id', id)
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Update failed',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'update_student', 'students', id, {
        before: existingStudent,
        after: updates
    });
    
    res.json({
        success: true,
        message: 'Student updated',
        data: student
    });
};

/**
 * Delete student
 */
const deleteStudent = async (req, res) => {
    const { id } = req.params;
    
    // Get student
    const { data: student } = await supabaseAdmin
        .from('students')
        .select('profile_id')
        .eq('id', id)
        .single();
    
    if (!student) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Student not found'
        });
    }
    
    // Delete student record
    await supabaseAdmin.from('students').delete().eq('id', id);
    
    // Delete profile
    await supabaseAdmin.from('profiles').delete().eq('id', student.profile_id);
    
    // Delete auth user
    await supabaseAdmin.auth.admin.deleteUser(student.profile_id);
    
    await logAuditEvent(req.user.id, 'delete_student', 'students', id, { deleted: true });
    
    res.json({
        success: true,
        message: 'Student deleted'
    });
};

// ==================== MARKS MANAGEMENT ====================

/**
 * Get all marks
 */
const getAllMarks = async (req, res) => {
    const { student_id, subject_id, exam_type } = req.query;
    
    let query = supabaseAdmin
        .from('marks')
        .select(`
            *,
            students (
                id,
                roll_number,
                profiles (full_name)
            ),
            subjects (name, code)
        `)
        .order('created_at', { ascending: false });
    
    if (student_id) query = query.eq('student_id', student_id);
    if (subject_id) query = query.eq('subject_id', subject_id);
    if (exam_type) query = query.eq('exam_type', exam_type);
    
    const { data: marks, error } = await query;
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch marks',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        data: marks || []
    });
};

/**
 * Add marks
 */
const addMarks = async (req, res) => {
    const { student_id, subject_id, marks_obtained, max_marks, exam_type } = req.body;
    
    const { data: mark, error } = await supabaseAdmin
        .from('marks')
        .insert({
            student_id,
            subject_id,
            marks_obtained,
            max_marks,
            exam_type,
            created_by: req.user.id
        })
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to add marks',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'add_marks', 'marks', mark.id, {
        student_id, subject_id, marks_obtained, max_marks
    });
    
    res.status(201).json({
        success: true,
        message: 'Marks added',
        data: mark
    });
};

/**
 * Update marks
 */
const updateMarks = async (req, res) => {
    const { id } = req.params;
    const { marks_obtained, max_marks } = req.body;
    
    const { data: mark, error } = await supabaseAdmin
        .from('marks')
        .update({
            marks_obtained,
            max_marks,
            updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to update marks',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'update_marks', 'marks', id, { marks_obtained, max_marks });
    
    res.json({
        success: true,
        message: 'Marks updated',
        data: mark
    });
};

/**
 * Delete marks
 */
const deleteMarks = async (req, res) => {
    const { id } = req.params;
    
    const { error } = await supabaseAdmin
        .from('marks')
        .delete()
        .eq('id', id);
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to delete marks',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'delete_marks', 'marks', id, { deleted: true });
    
    res.json({
        success: true,
        message: 'Marks deleted'
    });
};

// ==================== NOTICE MANAGEMENT ====================

/**
 * Get all notices
 */
const getAllNotices = async (req, res) => {
    const { page = 1, limit = 20, type, is_active } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabaseAdmin
        .from('notices')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
    
    if (type) query = query.eq('type', type);
    if (is_active !== undefined) query = query.eq('is_active', is_active === 'true');
    
    const { data: notices, error, count } = await query;
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch notices',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        data: notices || [],
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: count,
            pages: Math.ceil(count / limit)
        }
    });
};

/**
 * Create notice
 */
const createNotice = async (req, res) => {
    const { title, content, type, is_active = true } = req.body;
    
    const { data: notice, error } = await supabaseAdmin
        .from('notices')
        .insert({
            title,
            content,
            type,
            is_active,
            created_by: req.user.id
        })
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to create notice',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'create_notice', 'notices', notice.id, { title, type });
    
    res.status(201).json({
        success: true,
        message: 'Notice created',
        data: notice
    });
};

/**
 * Update notice
 */
const updateNotice = async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    updates.updated_at = new Date().toISOString();
    
    const { data: notice, error } = await supabaseAdmin
        .from('notices')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to update notice',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'update_notice', 'notices', id, updates);
    
    res.json({
        success: true,
        message: 'Notice updated',
        data: notice
    });
};

/**
 * Delete notice
 */
const deleteNotice = async (req, res) => {
    const { id } = req.params;
    
    const { error } = await supabaseAdmin
        .from('notices')
        .delete()
        .eq('id', id);
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to delete notice',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'delete_notice', 'notices', id, { deleted: true });
    
    res.json({
        success: true,
        message: 'Notice deleted'
    });
};

// ==================== SUBJECT MANAGEMENT ====================

/**
 * Get all subjects
 */
const getAllSubjects = async (req, res) => {
    const { data: subjects, error } = await supabaseAdmin
        .from('subjects')
        .select('*')
        .order('name');
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch subjects',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        data: subjects || []
    });
};

/**
 * Create subject
 */
const createSubject = async (req, res) => {
    const { name, code, credits } = req.body;
    
    const { data: subject, error } = await supabaseAdmin
        .from('subjects')
        .insert({ name, code, credits })
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to create subject',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'create_subject', 'subjects', subject.id, { name, code });
    
    res.status(201).json({
        success: true,
        message: 'Subject created',
        data: subject
    });
};

// ==================== AUDIT LOGS ====================

/**
 * Get audit logs
 */
const getAuditLogs = async (req, res) => {
    const { page = 1, limit = 50, action, user_id } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabaseAdmin
        .from('audit_logs')
        .select(`
            *,
            profiles:user_id (email, full_name)
        `, { count: 'exact' })
        .order('timestamp', { ascending: false })
        .range(offset, offset + limit - 1);
    
    if (action) query = query.ilike('action', `%${action}%`);
    if (user_id) query = query.eq('user_id', user_id);
    
    const { data: logs, error, count } = await query;
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch audit logs',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        data: logs || [],
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: count,
            pages: Math.ceil(count / limit)
        }
    });
};

// ==================== DASHBOARD ====================

/**
 * Get dashboard statistics
 */
const getDashboardStats = async (req, res) => {
    // Count students
    const { count: studentCount } = await supabaseAdmin
        .from('students')
        .select('*', { count: 'exact', head: true });
    
    // Count notices
    const { count: noticeCount } = await supabaseAdmin
        .from('notices')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);
    
    // Count subjects
    const { count: subjectCount } = await supabaseAdmin
        .from('subjects')
        .select('*', { count: 'exact', head: true });
    
    // Recent activity
    const { data: recentLogs } = await supabaseAdmin
        .from('audit_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(10);
    
    res.json({
        success: true,
        data: {
            stats: {
                students: studentCount || 0,
                activeNotices: noticeCount || 0,
                subjects: subjectCount || 0
            },
            recentActivity: recentLogs || []
        }
    });
};

/**
 * Log audit event
 */
async function logAuditEvent(userId, action, tableName, recordId, changes) {
    try {
        await supabaseAdmin.from('audit_logs').insert({
            user_id: userId,
            action,
            table_name: tableName,
            record_id: recordId,
            changes,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Audit log error:', error);
    }
}

// ==================== USER MANAGEMENT ====================

/**
 * Get all users for role management
 */
const getAllUsers = async (req, res) => {
    const { page = 1, limit = 20, search, role } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabaseAdmin
        .from('profiles')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
    
    if (search) {
        query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
    }
    
    if (role) {
        query = query.eq('role', role);
    }
    
    const { data: users, error, count } = await query;
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch users',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        data: {
            users,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: count,
                pages: Math.ceil(count / limit)
            }
        }
    });
};

/**
 * Update user role
 */
const updateUserRole = async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;
    const adminUserId = req.user.id;
    
    // Prevent admin from changing their own role
    if (id === adminUserId) {
        return res.status(400).json({
            success: false,
            error: 'Cannot change own role',
            message: 'You cannot change your own role. Ask another admin.'
        });
    }
    
    // Get current role for audit log
    const { data: currentProfile } = await supabaseAdmin
        .from('profiles')
        .select('role, email, full_name')
        .eq('id', id)
        .single();
    
    if (!currentProfile) {
        return res.status(404).json({
            success: false,
            error: 'User not found',
            message: 'The specified user does not exist'
        });
    }
    
    // Update role
    const { data: updatedProfile, error } = await supabaseAdmin
        .from('profiles')
        .update({ role, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to update role',
            message: error.message
        });
    }
    
    // Log the role change
    await logAuditEvent(adminUserId, 'role_changed', 'profiles', id, {
        email: currentProfile.email,
        previous_role: currentProfile.role,
        new_role: role,
        changed_by: adminUserId
    });
    
    res.json({
        success: true,
        message: `User role updated to ${role}`,
        data: updatedProfile
    });
};

module.exports = {
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent,
    getAllMarks,
    addMarks,
    updateMarks,
    deleteMarks,
    getAllNotices,
    createNotice,
    updateNotice,
    deleteNotice,
    getAllSubjects,
    createSubject,
    getAuditLogs,
    getDashboardStats,
    getAllUsers,
    updateUserRole
};
