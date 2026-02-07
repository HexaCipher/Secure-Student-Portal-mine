/**
 * Rate Limiter Middleware
 * Secure Student Portal
 * 
 * Prevents brute force attacks and API abuse
 */

const rateLimit = require('express-rate-limit');

// Get configuration from environment
const RATE_LIMIT_WINDOW = parseInt(process.env.RATE_LIMIT_WINDOW) || 15; // minutes
const RATE_LIMIT_MAX = parseInt(process.env.RATE_LIMIT_MAX) || 100; // requests
const LOGIN_ATTEMPTS = parseInt(process.env.LOGIN_ATTEMPTS) || 5;
const LOCKOUT_DURATION = parseInt(process.env.LOCKOUT_DURATION) || 15; // minutes

/**
 * General API rate limiter
 * Limits requests per IP for general API endpoints
 */
const apiRateLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW * 60 * 1000, // Convert to milliseconds
    max: RATE_LIMIT_MAX,
    message: {
        success: false,
        error: 'Too Many Requests',
        message: `Too many requests. Please try again after ${RATE_LIMIT_WINDOW} minutes.`
    },
    standardHeaders: true, // Return rate limit info in headers
    legacyHeaders: false, // Disable X-RateLimit-* headers
    skip: (req) => {
        // Skip rate limiting for health check
        return req.path === '/health' || req.path === '/api/health';
    },
    keyGenerator: (req) => {
        // Use IP address as key
        return req.ip || req.headers['x-forwarded-for'] || 'unknown';
    }
});

/**
 * Login rate limiter
 * Stricter limits for login attempts (5 attempts per 15 minutes)
 */
const loginRateLimiter = rateLimit({
    windowMs: LOCKOUT_DURATION * 60 * 1000, // 15 minutes
    max: LOGIN_ATTEMPTS, // 5 attempts
    message: {
        success: false,
        error: 'Too Many Login Attempts',
        message: `Account temporarily locked. Too many failed login attempts. Please try again after ${LOCKOUT_DURATION} minutes.`,
        lockoutMinutes: LOCKOUT_DURATION
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false, // Count all requests
    keyGenerator: (req) => {
        // Combine IP and email for more precise rate limiting
        const email = req.body?.email || 'unknown';
        const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
        return `${ip}:${email}`;
    },
    handler: (req, res) => {
        console.warn(`Login rate limit exceeded for IP: ${req.ip}, Email: ${req.body?.email}`);
        
        // Log to audit trail
        logRateLimitEvent(req, 'login');
        
        res.status(429).json({
            success: false,
            error: 'Too Many Login Attempts',
            message: `Account temporarily locked due to too many failed login attempts. Please try again after ${LOCKOUT_DURATION} minutes.`,
            lockoutMinutes: LOCKOUT_DURATION
        });
    }
});

/**
 * OTP verification rate limiter
 * Prevents brute force OTP guessing
 */
const otpRateLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 5, // 5 OTP attempts per 5 minutes
    message: {
        success: false,
        error: 'Too Many OTP Attempts',
        message: 'Too many OTP verification attempts. Please request a new OTP.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const email = req.body?.email || 'unknown';
        return `otp:${req.ip}:${email}`;
    },
    handler: (req, res) => {
        console.warn(`OTP rate limit exceeded for IP: ${req.ip}, Email: ${req.body?.email}`);
        
        logRateLimitEvent(req, 'otp');
        
        res.status(429).json({
            success: false,
            error: 'Too Many OTP Attempts',
            message: 'Too many OTP verification attempts. Please request a new OTP.'
        });
    }
});

/**
 * Password reset rate limiter
 */
const passwordResetRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // 3 password reset requests per hour
    message: {
        success: false,
        error: 'Too Many Password Reset Requests',
        message: 'Too many password reset attempts. Please try again after 1 hour.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const email = req.body?.email || 'unknown';
        return `reset:${req.ip}:${email}`;
    }
});

/**
 * Admin action rate limiter
 * For sensitive admin operations
 */
const adminActionRateLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 30, // 30 admin actions per minute
    message: {
        success: false,
        error: 'Too Many Requests',
        message: 'Too many admin operations. Please slow down.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        return `admin:${req.user?.id || req.ip}`;
    }
});

/**
 * Burst limiter for sudden traffic spikes
 */
const burstLimiter = rateLimit({
    windowMs: 1000, // 1 second
    max: 10, // 10 requests per second
    message: {
        success: false,
        error: 'Too Many Requests',
        message: 'Request rate too high. Please slow down.'
    },
    standardHeaders: true,
    legacyHeaders: false
});

/**
 * Log rate limit events to audit_logs
 */
async function logRateLimitEvent(req, type) {
    try {
        // Dynamically import to avoid circular dependency
        const supabaseAdmin = require('../server').supabaseAdmin;
        
        if (!supabaseAdmin) return;
        
        await supabaseAdmin.from('audit_logs').insert({
            user_id: null,
            action: `rate_limit_exceeded_${type}`,
            table_name: null,
            record_id: null,
            changes: {
                type: type,
                ip: req.ip,
                email: req.body?.email || null,
                endpoint: req.path,
                userAgent: req.get('User-Agent'),
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        // Don't let logging errors affect the request
        console.error('Failed to log rate limit event:', error.message);
    }
}

/**
 * Create custom rate limiter with specific configuration
 * @param {Object} options - Rate limiter options
 */
function createCustomLimiter(options) {
    return rateLimit({
        windowMs: options.windowMs || 15 * 60 * 1000,
        max: options.max || 100,
        message: options.message || {
            success: false,
            error: 'Too Many Requests',
            message: 'Rate limit exceeded. Please try again later.'
        },
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: options.keyGenerator || ((req) => req.ip),
        skip: options.skip,
        handler: options.handler
    });
}

module.exports = {
    apiRateLimiter,
    loginRateLimiter,
    otpRateLimiter,
    passwordResetRateLimiter,
    adminActionRateLimiter,
    burstLimiter,
    createCustomLimiter
};
