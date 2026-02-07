/**
 * Authentication Middleware
 * Secure Student Portal
 * 
 * Verifies JWT tokens and enforces role-based access
 */

const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client for token verification
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY
);

/**
 * Verify authentication token
 * Extracts and validates JWT from Authorization header
 */
const verifyAuth = async (req, res, next) => {
    try {
        // Get token from header
        const authHeader = req.headers.authorization;
        
        if (!authHeader) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'No authorization token provided'
            });
        }
        
        // Check Bearer format
        if (!authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Invalid authorization format. Use: Bearer <token>'
            });
        }
        
        const token = authHeader.substring(7); // Remove 'Bearer '
        
        if (!token || token === 'null' || token === 'undefined') {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Invalid token'
            });
        }
        
        // Verify token with Supabase
        const { data: { user }, error } = await supabase.auth.getUser(token);
        
        if (error || !user) {
            console.error('Token verification error:', error?.message);
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Invalid or expired token'
            });
        }
        
        // Fetch user role from profiles
        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('role, full_name')
            .eq('id', user.id)
            .single();
        
        if (profileError || !profile) {
            console.error('Profile fetch error:', profileError?.message);
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'User profile not found'
            });
        }
        
        // Attach user info to request
        req.user = {
            id: user.id,
            email: user.email,
            role: profile.role,
            fullName: profile.full_name
        };
        
        // Continue to next middleware/route
        next();
        
    } catch (error) {
        console.error('Auth middleware error:', error);
        return res.status(500).json({
            success: false,
            error: 'Internal Server Error',
            message: 'Authentication failed'
        });
    }
};

/**
 * Require specific role(s)
 * Factory function that returns middleware
 * @param {...string} roles - Allowed roles (e.g., 'admin', 'student')
 */
const requireRole = (...roles) => {
    return (req, res, next) => {
        // verifyAuth should run before this
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized',
                message: 'Authentication required'
            });
        }
        
        const userRole = req.user.role;
        
        if (!roles.includes(userRole)) {
            console.warn(`Access denied: User ${req.user.email} with role '${userRole}' tried to access ${req.method} ${req.path}`);
            
            // Log unauthorized access attempt
            logUnauthorizedAccess(req, roles);
            
            return res.status(403).json({
                success: false,
                error: 'Forbidden',
                message: 'You do not have permission to access this resource'
            });
        }
        
        next();
    };
};

/**
 * Require admin role (convenience middleware)
 */
const requireAdmin = requireRole('admin');

/**
 * Require student role (convenience middleware)
 */
const requireStudent = requireRole('student');

/**
 * Require either admin or student role
 */
const requireAuthenticated = requireRole('admin', 'student');

/**
 * Log unauthorized access attempts to audit_logs
 */
async function logUnauthorizedAccess(req, requiredRoles) {
    try {
        const supabaseAdmin = require('../server').supabaseAdmin;
        
        await supabaseAdmin.from('audit_logs').insert({
            user_id: req.user?.id || null,
            action: 'unauthorized_access_attempt',
            table_name: null,
            record_id: null,
            changes: {
                method: req.method,
                path: req.path,
                userRole: req.user?.role,
                requiredRoles: requiredRoles,
                ip: req.ip,
                userAgent: req.get('User-Agent')
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Failed to log unauthorized access:', error);
    }
}

/**
 * Optional auth - continues even without valid token
 * Useful for routes that work differently for authenticated users
 */
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            req.user = null;
            return next();
        }
        
        const token = authHeader.substring(7);
        
        if (!token || token === 'null' || token === 'undefined') {
            req.user = null;
            return next();
        }
        
        const { data: { user }, error } = await supabase.auth.getUser(token);
        
        if (error || !user) {
            req.user = null;
            return next();
        }
        
        const { data: profile } = await supabase
            .from('profiles')
            .select('role, full_name')
            .eq('id', user.id)
            .single();
        
        if (profile) {
            req.user = {
                id: user.id,
                email: user.email,
                role: profile.role,
                fullName: profile.full_name
            };
        } else {
            req.user = null;
        }
        
        next();
        
    } catch (error) {
        req.user = null;
        next();
    }
};

module.exports = {
    verifyAuth,
    requireRole,
    requireAdmin,
    requireStudent,
    requireAuthenticated,
    optionalAuth
};
