/**
 * Authentication Controller
 * Secure Student Portal
 * 
 * Handles authentication logic
 */

const { createClient } = require('@supabase/supabase-js');

// Supabase clients
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY
);

const supabaseAdmin = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Login with email and password
 */
const login = async (req, res) => {
    const { email, password } = req.body;
    
    // Attempt login
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });
    
    if (error) {
        // Log failed attempt
        await logAuditEvent(null, 'login_failed', null, null, {
            email,
            ip: req.ip,
            error: error.message
        });
        
        return res.status(401).json({
            success: false,
            error: 'Authentication failed',
            message: 'Invalid email or password'
        });
    }
    
    // Get user role from profiles
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', data.user.id)
        .single();
    
    if (profileError || !profile) {
        return res.status(401).json({
            success: false,
            error: 'Profile not found',
            message: 'User profile not configured'
        });
    }
    
    // Log successful login
    await logAuditEvent(data.user.id, 'login_success', 'profiles', data.user.id, {
        email,
        role: profile.role,
        ip: req.ip
    });
    
    res.json({
        success: true,
        message: 'Login successful',
        data: {
            user: {
                id: data.user.id,
                email: data.user.email,
                role: profile.role,
                fullName: profile.full_name
            },
            session: {
                access_token: data.session.access_token,
                refresh_token: data.session.refresh_token,
                expires_at: data.session.expires_at
            }
        }
    });
};

/**
 * Signup - Register new user with default 'student' role
 */
const signup = async (req, res) => {
    const { email, password, full_name } = req.body;
    
    // Create user in Supabase Auth
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true, // Auto-confirm for this project
        user_metadata: {
            full_name
        }
    });
    
    if (error) {
        // Log failed signup attempt
        await logAuditEvent(null, 'signup_failed', null, null, {
            email,
            ip: req.ip,
            error: error.message
        });
        
        // Handle specific error cases
        if (error.message.includes('already registered')) {
            return res.status(409).json({
                success: false,
                error: 'Email already registered',
                message: 'An account with this email already exists. Please login instead.'
            });
        }
        
        return res.status(400).json({
            success: false,
            error: 'Signup failed',
            message: error.message
        });
    }
    
    // Create profile with 'student' role (default)
    const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .insert({
            id: data.user.id,
            email: email,
            full_name: full_name,
            role: 'student' // Always default to student
        });
    
    if (profileError) {
        console.error('Profile creation error:', profileError);
        // Profile might already exist due to trigger, continue anyway
    }
    
    // Log successful signup
    await logAuditEvent(data.user.id, 'signup_success', 'profiles', data.user.id, {
        email,
        role: 'student',
        ip: req.ip
    });
    
    res.status(201).json({
        success: true,
        message: 'Account created successfully. You can now sign in.',
        data: {
            user: {
                id: data.user.id,
                email: data.user.email,
                role: 'student',
                fullName: full_name
            }
        }
    });
};

/**
 * Verify OTP
 */
const verifyOTP = async (req, res) => {
    const { email, otp } = req.body;
    
    const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: 'email'
    });
    
    if (error) {
        await logAuditEvent(null, 'otp_verification_failed', null, null, {
            email,
            ip: req.ip
        });
        
        return res.status(400).json({
            success: false,
            error: 'OTP verification failed',
            message: 'Invalid or expired OTP'
        });
    }
    
    res.json({
        success: true,
        message: 'OTP verified successfully',
        data: {
            user: data.user,
            session: data.session
        }
    });
};

/**
 * Resend OTP
 */
const resendOTP = async (req, res) => {
    const { email } = req.body;
    
    const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
            shouldCreateUser: false
        }
    });
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Failed to send OTP',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        message: 'OTP sent to your email'
    });
};

/**
 * Logout
 */
const logout = async (req, res) => {
    const { error } = await supabase.auth.signOut();
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Logout failed',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'logout', 'profiles', req.user.id, {
        ip: req.ip
    });
    
    res.json({
        success: true,
        message: 'Logged out successfully'
    });
};

/**
 * Refresh token
 */
const refreshToken = async (req, res) => {
    const { refresh_token } = req.body;
    
    if (!refresh_token) {
        return res.status(400).json({
            success: false,
            error: 'Bad Request',
            message: 'Refresh token is required'
        });
    }
    
    const { data, error } = await supabase.auth.refreshSession({
        refresh_token
    });
    
    if (error) {
        return res.status(401).json({
            success: false,
            error: 'Token refresh failed',
            message: 'Invalid or expired refresh token'
        });
    }
    
    res.json({
        success: true,
        data: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at
        }
    });
};

/**
 * Get session info
 */
const getSession = async (req, res) => {
    res.json({
        success: true,
        data: {
            user: req.user,
            authenticated: true
        }
    });
};

/**
 * Forgot password
 */
const forgotPassword = async (req, res) => {
    const { email } = req.body;
    
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.FRONTEND_URL}/reset-password`
    });
    
    if (error) {
        console.error('Password reset error:', error);
    }
    
    // Always return success to prevent email enumeration
    res.json({
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent'
    });
};

/**
 * Reset password
 */
const resetPassword = async (req, res) => {
    const { token, password } = req.body;
    
    const { error } = await supabase.auth.updateUser({
        password
    });
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Password reset failed',
            message: error.message
        });
    }
    
    res.json({
        success: true,
        message: 'Password reset successfully'
    });
};

/**
 * Change password
 */
const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    
    // Verify current password by attempting sign in
    const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: req.user.email,
        password: currentPassword
    });
    
    if (verifyError) {
        return res.status(400).json({
            success: false,
            error: 'Invalid password',
            message: 'Current password is incorrect'
        });
    }
    
    // Update password
    const { error } = await supabase.auth.updateUser({
        password: newPassword
    });
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: 'Password change failed',
            message: error.message
        });
    }
    
    await logAuditEvent(req.user.id, 'password_changed', 'profiles', req.user.id, {
        ip: req.ip
    });
    
    res.json({
        success: true,
        message: 'Password changed successfully'
    });
};

/**
 * Validate token
 */
const validateToken = async (req, res) => {
    res.json({
        success: true,
        valid: true,
        user: req.user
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

module.exports = {
    login,
    signup,
    verifyOTP,
    resendOTP,
    logout,
    refreshToken,
    getSession,
    forgotPassword,
    resetPassword,
    changePassword,
    validateToken
};
