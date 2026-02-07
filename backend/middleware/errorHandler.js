/**
 * Error Handler Middleware
 * Secure Student Portal
 * 
 * Centralized error handling with consistent response format
 */

/**
 * Custom API Error class
 */
class APIError extends Error {
    constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true;
        
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Predefined error types
 */
const ErrorTypes = {
    BAD_REQUEST: (message = 'Bad request') => new APIError(message, 400, 'BAD_REQUEST'),
    UNAUTHORIZED: (message = 'Unauthorized') => new APIError(message, 401, 'UNAUTHORIZED'),
    FORBIDDEN: (message = 'Access denied') => new APIError(message, 403, 'FORBIDDEN'),
    NOT_FOUND: (message = 'Resource not found') => new APIError(message, 404, 'NOT_FOUND'),
    CONFLICT: (message = 'Resource already exists') => new APIError(message, 409, 'CONFLICT'),
    VALIDATION_ERROR: (message = 'Validation failed') => new APIError(message, 422, 'VALIDATION_ERROR'),
    RATE_LIMIT: (message = 'Too many requests') => new APIError(message, 429, 'RATE_LIMIT'),
    INTERNAL_ERROR: (message = 'Internal server error') => new APIError(message, 500, 'INTERNAL_ERROR'),
    SERVICE_UNAVAILABLE: (message = 'Service temporarily unavailable') => new APIError(message, 503, 'SERVICE_UNAVAILABLE')
};

/**
 * Format validation errors from express-validator
 */
function formatValidationErrors(errors) {
    return errors.map(err => ({
        field: err.path || err.param,
        message: err.msg,
        value: err.value
    }));
}

/**
 * Main error handler middleware
 * Must be registered after all routes
 */
const errorHandler = (err, req, res, next) => {
    // Default error values
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';
    let code = err.code || 'INTERNAL_ERROR';
    
    // Log error details (in production, use proper logging service)
    const errorLog = {
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.path,
        ip: req.ip,
        userId: req.user?.id || null,
        error: {
            message: err.message,
            code: err.code,
            statusCode: statusCode,
            stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
        }
    };
    
    // Log based on severity
    if (statusCode >= 500) {
        console.error('Server Error:', JSON.stringify(errorLog, null, 2));
    } else if (statusCode >= 400) {
        console.warn('Client Error:', JSON.stringify(errorLog, null, 2));
    }
    
    // Handle specific error types
    
    // Supabase errors
    if (err.message?.includes('JWT')) {
        statusCode = 401;
        message = 'Session expired. Please login again.';
        code = 'SESSION_EXPIRED';
    }
    
    // Database errors
    if (err.code === '23505') { // Unique violation
        statusCode = 409;
        message = 'A record with this information already exists.';
        code = 'DUPLICATE_ENTRY';
    }
    
    if (err.code === '23503') { // Foreign key violation
        statusCode = 400;
        message = 'Related record not found.';
        code = 'FOREIGN_KEY_VIOLATION';
    }
    
    // Validation errors (from express-validator)
    if (err.array && typeof err.array === 'function') {
        statusCode = 422;
        message = 'Validation failed';
        code = 'VALIDATION_ERROR';
    }
    
    // Hide internal error details in production
    if (process.env.NODE_ENV === 'production' && statusCode === 500) {
        message = 'An unexpected error occurred. Please try again later.';
    }
    
    // Log critical errors to audit_logs
    if (statusCode >= 500) {
        logCriticalError(req, err);
    }
    
    // Send error response
    res.status(statusCode).json({
        success: false,
        error: code,
        message: message,
        ...(process.env.NODE_ENV === 'development' && {
            stack: err.stack,
            details: err.details
        })
    });
};

/**
 * 404 Not Found handler
 * For unmatched routes
 */
const notFoundHandler = (req, res, next) => {
    res.status(404).json({
        success: false,
        error: 'NOT_FOUND',
        message: `Route ${req.method} ${req.path} not found`
    });
};

/**
 * Async handler wrapper
 * Catches errors in async route handlers
 * @param {Function} fn - Async route handler
 */
const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

/**
 * Log critical errors to database
 */
async function logCriticalError(req, error) {
    try {
        // Skip logging in test environment to avoid requiring server
        if (process.env.NODE_ENV === 'test') return;
        
        const supabaseAdmin = require('../server').supabaseAdmin;
        
        if (!supabaseAdmin) return;
        
        await supabaseAdmin.from('audit_logs').insert({
            user_id: req.user?.id || null,
            action: 'critical_error',
            table_name: null,
            record_id: null,
            changes: {
                method: req.method,
                path: req.path,
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                errorMessage: error.message,
                errorCode: error.code,
                timestamp: new Date().toISOString()
            }
        });
    } catch (logError) {
        console.error('Failed to log critical error:', logError.message);
    }
}

/**
 * Validation error handler
 * For express-validator results
 */
const handleValidationErrors = (req, res, next) => {
    const { validationResult } = require('express-validator');
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
        return res.status(422).json({
            success: false,
            error: 'VALIDATION_ERROR',
            message: 'Validation failed',
            errors: formatValidationErrors(errors.array())
        });
    }
    
    next();
};

/**
 * Wrap controller methods with error handling
 * @param {Object} controller - Controller object with methods
 */
function wrapController(controller) {
    const wrapped = {};
    
    for (const [key, value] of Object.entries(controller)) {
        if (typeof value === 'function') {
            wrapped[key] = asyncHandler(value);
        } else {
            wrapped[key] = value;
        }
    }
    
    return wrapped;
}

module.exports = {
    APIError,
    ErrorTypes,
    errorHandler,
    notFoundHandler,
    asyncHandler,
    handleValidationErrors,
    wrapController,
    formatValidationErrors
};
