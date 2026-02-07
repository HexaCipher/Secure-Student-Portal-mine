/**
 * Student Routes
 * Secure Student Portal
 * 
 * Read-only access to student's own data
 */

const express = require('express');
const router = express.Router();
const { query, param } = require('express-validator');
const { verifyAuth, requireStudent, requireAuthenticated } = require('../middleware/authMiddleware');
const { handleValidationErrors, asyncHandler } = require('../middleware/errorHandler');
const studentController = require('../controllers/studentController');

// All student routes require authentication
router.use(verifyAuth);

/**
 * @route   GET /api/student/profile
 * @desc    Get current student's profile
 * @access  Private (Student)
 */
router.get(
    '/profile',
    requireStudent,
    asyncHandler(studentController.getProfile)
);

/**
 * @route   PUT /api/student/profile
 * @desc    Update student's own profile (limited fields)
 * @access  Private (Student)
 */
router.put(
    '/profile',
    requireStudent,
    asyncHandler(studentController.updateProfile)
);

/**
 * @route   GET /api/student/marks
 * @desc    Get current student's marks
 * @access  Private (Student)
 */
router.get(
    '/marks',
    requireStudent,
    asyncHandler(studentController.getMarks)
);

/**
 * @route   GET /api/student/marks/:subjectId
 * @desc    Get marks for a specific subject
 * @access  Private (Student)
 */
router.get(
    '/marks/:subjectId',
    requireStudent,
    [
        param('subjectId').isUUID().withMessage('Invalid subject ID')
    ],
    handleValidationErrors,
    asyncHandler(studentController.getMarksBySubject)
);

/**
 * @route   GET /api/student/notices
 * @desc    Get all active notices
 * @access  Private (Student/Admin)
 */
router.get(
    '/notices',
    requireAuthenticated,
    [
        query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
        query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
        query('type').optional().isIn(['general', 'academic', 'exam', 'event', 'urgent'])
            .withMessage('Invalid notice type')
    ],
    handleValidationErrors,
    asyncHandler(studentController.getNotices)
);

/**
 * @route   GET /api/student/notices/:noticeId
 * @desc    Get a specific notice
 * @access  Private (Student/Admin)
 */
router.get(
    '/notices/:noticeId',
    requireAuthenticated,
    [
        param('noticeId').isUUID().withMessage('Invalid notice ID')
    ],
    handleValidationErrors,
    asyncHandler(studentController.getNoticeById)
);

/**
 * @route   GET /api/student/dashboard
 * @desc    Get student dashboard data (profile, marks summary, recent notices)
 * @access  Private (Student)
 */
router.get(
    '/dashboard',
    requireStudent,
    asyncHandler(studentController.getDashboardData)
);

/**
 * @route   GET /api/student/subjects
 * @desc    Get list of subjects for the student
 * @access  Private (Student)
 */
router.get(
    '/subjects',
    requireStudent,
    asyncHandler(studentController.getSubjects)
);

/**
 * @route   GET /api/student/academic-summary
 * @desc    Get academic performance summary
 * @access  Private (Student)
 */
router.get(
    '/academic-summary',
    requireStudent,
    asyncHandler(studentController.getAcademicSummary)
);

/**
 * @route   GET /api/student/attendance
 * @desc    Get attendance records (if available)
 * @access  Private (Student)
 */
router.get(
    '/attendance',
    requireStudent,
    [
        query('startDate').optional().isISO8601().withMessage('Invalid start date'),
        query('endDate').optional().isISO8601().withMessage('Invalid end date')
    ],
    handleValidationErrors,
    asyncHandler(studentController.getAttendance)
);

module.exports = router;
