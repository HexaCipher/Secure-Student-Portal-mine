/**
 * Student Controller
 * Secure Student Portal
 * 
 * Read-only operations for student data
 */

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY
);

/**
 * Get student profile
 */
const getProfile = async (req, res) => {
    const studentId = req.user.id;
    
    const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', studentId)
        .single();
    
    if (error || !profile) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Profile not found'
        });
    }
    
    // Get student details
    const { data: student } = await supabase
        .from('students')
        .select('*')
        .eq('profile_id', studentId)
        .single();
    
    res.json({
        success: true,
        data: {
            ...profile,
            studentDetails: student
        }
    });
};

/**
 * Update student profile (limited fields)
 */
const updateProfile = async (req, res) => {
    const studentId = req.user.id;
    const { phone, address } = req.body;
    
    // Only allow updating non-critical fields
    const { data, error } = await supabase
        .from('profiles')
        .update({
            phone,
            address,
            updated_at: new Date().toISOString()
        })
        .eq('id', studentId)
        .select()
        .single();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Update failed',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        message: 'Profile updated',
        data
    });
};

/**
 * Get student marks
 */
const getMarks = async (req, res) => {
    const studentId = req.user.id;
    
    // Get student record first
    const { data: student } = await supabase
        .from('students')
        .select('id')
        .eq('profile_id', studentId)
        .single();
    
    if (!student) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Student record not found'
        });
    }
    
    const { data: marks, error } = await supabase
        .from('marks')
        .select(`
            *,
            subjects (
                id,
                name,
                code,
                credits
            )
        `)
        .eq('student_id', student.id)
        .order('created_at', { ascending: false });
    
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
 * Get marks by subject
 */
const getMarksBySubject = async (req, res) => {
    const studentId = req.user.id;
    const { subjectId } = req.params;
    
    const { data: student } = await supabase
        .from('students')
        .select('id')
        .eq('profile_id', studentId)
        .single();
    
    if (!student) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Student record not found'
        });
    }
    
    const { data: marks, error } = await supabase
        .from('marks')
        .select(`
            *,
            subjects (name, code)
        `)
        .eq('student_id', student.id)
        .eq('subject_id', subjectId);
    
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
 * Get notices
 */
const getNotices = async (req, res) => {
    const { page = 1, limit = 10, type } = req.query;
    const offset = (page - 1) * limit;
    
    let query = supabase
        .from('notices')
        .select('*', { count: 'exact' })
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
    
    if (type) {
        query = query.eq('type', type);
    }
    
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
 * Get notice by ID
 */
const getNoticeById = async (req, res) => {
    const { noticeId } = req.params;
    
    const { data: notice, error } = await supabase
        .from('notices')
        .select('*')
        .eq('id', noticeId)
        .eq('is_active', true)
        .single();
    
    if (error || !notice) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Notice not found'
        });
    }
    
    res.json({
        success: true,
        data: notice
    });
};

/**
 * Get dashboard data
 */
const getDashboardData = async (req, res) => {
    const studentId = req.user.id;
    
    // Get profile
    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', studentId)
        .single();
    
    // Get student details
    const { data: student } = await supabase
        .from('students')
        .select('*')
        .eq('profile_id', studentId)
        .single();
    
    // Get marks summary
    let marksSummary = null;
    if (student) {
        const { data: marks } = await supabase
            .from('marks')
            .select('marks_obtained, max_marks')
            .eq('student_id', student.id);
        
        if (marks && marks.length > 0) {
            const totalObtained = marks.reduce((sum, m) => sum + m.marks_obtained, 0);
            const totalMax = marks.reduce((sum, m) => sum + m.max_marks, 0);
            marksSummary = {
                totalExams: marks.length,
                totalObtained,
                totalMax,
                percentage: ((totalObtained / totalMax) * 100).toFixed(2)
            };
        }
    }
    
    // Get recent notices
    const { data: notices } = await supabase
        .from('notices')
        .select('id, title, type, created_at')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(5);
    
    res.json({
        success: true,
        data: {
            profile,
            student,
            marksSummary,
            recentNotices: notices || []
        }
    });
};

/**
 * Get subjects
 */
const getSubjects = async (req, res) => {
    const { data: subjects, error } = await supabase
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
 * Get academic summary
 */
const getAcademicSummary = async (req, res) => {
    const studentId = req.user.id;
    
    const { data: student } = await supabase
        .from('students')
        .select('id')
        .eq('profile_id', studentId)
        .single();
    
    if (!student) {
        return res.status(404).json({
            success: false,
            error: 'Not Found',
            message: 'Student record not found'
        });
    }
    
    const { data: marks, error } = await supabase
        .from('marks')
        .select(`
            *,
            subjects (name, code, credits)
        `)
        .eq('student_id', student.id);
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to fetch summary',
            message: error.message
        });
    }
    
    // Calculate summary by subject
    const subjectSummary = {};
    marks?.forEach(mark => {
        const subjectId = mark.subject_id;
        if (!subjectSummary[subjectId]) {
            subjectSummary[subjectId] = {
                subject: mark.subjects,
                marks: [],
                totalObtained: 0,
                totalMax: 0
            };
        }
        subjectSummary[subjectId].marks.push(mark);
        subjectSummary[subjectId].totalObtained += mark.marks_obtained;
        subjectSummary[subjectId].totalMax += mark.max_marks;
    });
    
    // Calculate percentages
    Object.values(subjectSummary).forEach(subject => {
        subject.percentage = ((subject.totalObtained / subject.totalMax) * 100).toFixed(2);
    });
    
    res.json({
        success: true,
        data: {
            subjects: Object.values(subjectSummary),
            totalMarks: marks?.length || 0
        }
    });
};

/**
 * Get attendance (placeholder)
 */
const getAttendance = async (req, res) => {
    // Placeholder - implement based on attendance table structure
    res.json({
        success: true,
        data: [],
        message: 'Attendance feature not yet implemented'
    });
};

module.exports = {
    getProfile,
    updateProfile,
    getMarks,
    getMarksBySubject,
    getNotices,
    getNoticeById,
    getDashboardData,
    getSubjects,
    getAcademicSummary,
    getAttendance
};
