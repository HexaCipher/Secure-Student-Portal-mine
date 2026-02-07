/**
 * Authentication Routes
 * Secure Student Portal
 * 
 * Handles login, logout, OTP verification, and session management
 */

const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { loginRateLimiter, otpRateLimiter, passwordResetRateLimiter } = require('../middleware/rateLimiter');
const { handleValidationErrors, asyncHandler } = require('../middleware/errorHandler');
const { verifyAuth } = require('../middleware/authMiddleware');
const authController = require('../controllers/authController');

/**
 * Validation rules
 */
const loginValidation = [
    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),
    body('password')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters')
];

const otpValidation = [
    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),
    body('otp')
        .isLength({ min: 6, max: 6 })
        .isNumeric()
        .withMessage('OTP must be a 6-digit number')
];

const passwordResetValidation = [
    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address')
];

const changePasswordValidation = [
    body('currentPassword')
        .isLength({ min: 6 })
        .withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 8 })
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least 8 characters, one uppercase, one lowercase, one number, and one special character')
];

/**
 * @route   POST /api/auth/login
 * @desc    Login with email and password
 * @access  Public
 */
router.post(
    '/login',
    loginRateLimiter,
    loginValidation,
    handleValidationErrors,
    asyncHandler(authController.login)
);

/**
 * @route   POST /api/auth/verify-otp
 * @desc    Verify OTP for two-factor authentication
 * @access  Public
 */
router.post(
    '/verify-otp',
    otpRateLimiter,
    otpValidation,
    handleValidationErrors,
    asyncHandler(authController.verifyOTP)
);

/**
 * @route   POST /api/auth/resend-otp
 * @desc    Resend OTP to user's email
 * @access  Public
 */
router.post(
    '/resend-otp',
    otpRateLimiter,
    [body('email').trim().isEmail().normalizeEmail()],
    handleValidationErrors,
    asyncHandler(authController.resendOTP)
);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user and invalidate session
 * @access  Private
 */
router.post(
    '/logout',
    verifyAuth,
    asyncHandler(authController.logout)
);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token
 * @access  Private
 */
router.post(
    '/refresh',
    asyncHandler(authController.refreshToken)
);

/**
 * @route   GET /api/auth/session
 * @desc    Get current session info
 * @access  Private
 */
router.get(
    '/session',
    verifyAuth,
    asyncHandler(authController.getSession)
);

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Request password reset email
 * @access  Public
 */
router.post(
    '/forgot-password',
    passwordResetRateLimiter,
    passwordResetValidation,
    handleValidationErrors,
    asyncHandler(authController.forgotPassword)
);

/**
 * @route   POST /api/auth/reset-password
 * @desc    Reset password with token
 * @access  Public
 */
router.post(
    '/reset-password',
    [
        body('token').notEmpty().withMessage('Reset token is required'),
        body('password')
            .isLength({ min: 8 })
            .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
            .withMessage('Password must meet complexity requirements')
    ],
    handleValidationErrors,
    asyncHandler(authController.resetPassword)
);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change password for logged in user
 * @access  Private
 */
router.post(
    '/change-password',
    verifyAuth,
    changePasswordValidation,
    handleValidationErrors,
    asyncHandler(authController.changePassword)
);

/**
 * @route   GET /api/auth/validate
 * @desc    Validate current token
 * @access  Private
 */
router.get(
    '/validate',
    verifyAuth,
    asyncHandler(authController.validateToken)
);

/**
 * Signup validation rules
 */
const signupValidation = [
    body('email')
        .trim()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),
    body('password')
        .isLength({ min: 8 })
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least 8 characters, one uppercase, one lowercase, one number, and one special character'),
    body('full_name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Full name must be 2-100 characters')
];

/**
 * @route   POST /api/auth/signup
 * @desc    Register a new user (default role: student)
 * @access  Public
 */
router.post(
    '/signup',
    loginRateLimiter,
    signupValidation,
    handleValidationErrors,
    asyncHandler(authController.signup)
);

/**
 * @route   GET /api/auth/session
 * @desc    Get current session info
 * @access  Private
 */
router.get(
    '/session',
    verifyAuth,
    asyncHandler(authController.getSession)
);

module.exports = router;
