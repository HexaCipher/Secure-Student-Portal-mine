/**
 * Admin Routes
 * Secure Student Portal
 * 
 * Full CRUD operations for admin users
 */

const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { verifyAuth, requireAdmin } = require('../middleware/authMiddleware');
const { adminActionRateLimiter } = require('../middleware/rateLimiter');
const { handleValidationErrors, asyncHandler } = require('../middleware/errorHandler');
const adminController = require('../controllers/adminController');

// All admin routes require authentication and admin role
router.use(verifyAuth);
router.use(requireAdmin);
router.use(adminActionRateLimiter);

/**
 * Student Validation Rules
 */
const studentValidation = [
    body('email').trim().isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('full_name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2-100 characters'),
    body('roll_number').trim().isLength({ min: 1, max: 20 }).withMessage('Roll number is required'),
    body('department').optional().trim().isLength({ max: 100 }),
    body('semester').optional().isInt({ min: 1, max: 12 }).withMessage('Semester must be 1-12')
];

const studentUpdateValidation = [
    body('email').optional().trim().isEmail().normalizeEmail(),
    body('full_name').optional().trim().isLength({ min: 2, max: 100 }),
    body('roll_number').optional().trim().isLength({ min: 1, max: 20 }),
    body('department').optional().trim().isLength({ max: 100 }),
    body('semester').optional().isInt({ min: 1, max: 12 })
];

/**
 * Marks Validation Rules
 */
const marksValidation = [
    body('student_id').isUUID().withMessage('Valid student ID is required'),
    body('subject_id').isUUID().withMessage('Valid subject ID is required'),
    body('marks_obtained').isFloat({ min: 0 }).withMessage('Marks must be a positive number'),
    body('max_marks').isFloat({ min: 1 }).withMessage('Max marks must be at least 1'),
    body('exam_type').isIn(['internal', 'midterm', 'final', 'assignment', 'practical'])
        .withMessage('Invalid exam type')
];

/**
 * Notice Validation Rules
 */
const noticeValidation = [
    body('title').trim().isLength({ min: 5, max: 200 }).withMessage('Title must be 5-200 characters'),
    body('content').trim().isLength({ min: 10 }).withMessage('Content must be at least 10 characters'),
    body('type').isIn(['general', 'academic', 'exam', 'event', 'urgent']).withMessage('Invalid notice type'),
    body('is_active').optional().isBoolean()
];

// ==================== STUDENT MANAGEMENT ====================

/**
 * @route   GET /api/admin/students
 * @desc    Get all students with pagination
 * @access  Private (Admin)
 */
router.get(
    '/students',
    [
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100 }),
        query('search').optional().trim(),
        query('department').optional().trim()
    ],
    handleValidationErrors,
    asyncHandler(adminController.getAllStudents)
);

/**
 * @route   GET /api/admin/students/:id
 * @desc    Get single student by ID
 * @access  Private (Admin)
 */
router.get(
    '/students/:id',
    [param('id').isUUID().withMessage('Invalid student ID')],
    handleValidationErrors,
    asyncHandler(adminController.getStudentById)
);

/**
 * @route   POST /api/admin/students
 * @desc    Create new student
 * @access  Private (Admin)
 */
router.post(
    '/students',
    studentValidation,
    handleValidationErrors,
    asyncHandler(adminController.createStudent)
);

/**
 * @route   PUT /api/admin/students/:id
 * @desc    Update student
 * @access  Private (Admin)
 */
router.put(
    '/students/:id',
    [param('id').isUUID().withMessage('Invalid student ID'), ...studentUpdateValidation],
    handleValidationErrors,
    asyncHandler(adminController.updateStudent)
);

/**
 * @route   DELETE /api/admin/students/:id
 * @desc    Delete student
 * @access  Private (Admin)
 */
router.delete(
    '/students/:id',
    [param('id').isUUID().withMessage('Invalid student ID')],
    handleValidationErrors,
    asyncHandler(adminController.deleteStudent)
);

// ==================== MARKS MANAGEMENT ====================

/**
 * @route   GET /api/admin/marks
 * @desc    Get all marks with filters
 * @access  Private (Admin)
 */
router.get(
    '/marks',
    [
        query('student_id').optional().isUUID(),
        query('subject_id').optional().isUUID(),
        query('exam_type').optional().isIn(['internal', 'midterm', 'final', 'assignment', 'practical'])
    ],
    handleValidationErrors,
    asyncHandler(adminController.getAllMarks)
);

/**
 * @route   POST /api/admin/marks
 * @desc    Add marks for student
 * @access  Private (Admin)
 */
router.post(
    '/marks',
    marksValidation,
    handleValidationErrors,
    asyncHandler(adminController.addMarks)
);

/**
 * @route   PUT /api/admin/marks/:id
 * @desc    Update marks
 * @access  Private (Admin)
 */
router.put(
    '/marks/:id',
    [
        param('id').isUUID().withMessage('Invalid marks ID'),
        body('marks_obtained').optional().isFloat({ min: 0 }),
        body('max_marks').optional().isFloat({ min: 1 })
    ],
    handleValidationErrors,
    asyncHandler(adminController.updateMarks)
);

/**
 * @route   DELETE /api/admin/marks/:id
 * @desc    Delete marks
 * @access  Private (Admin)
 */
router.delete(
    '/marks/:id',
    [param('id').isUUID().withMessage('Invalid marks ID')],
    handleValidationErrors,
    asyncHandler(adminController.deleteMarks)
);

// ==================== NOTICE MANAGEMENT ====================

/**
 * @route   GET /api/admin/notices
 * @desc    Get all notices (including inactive)
 * @access  Private (Admin)
 */
router.get(
    '/notices',
    [
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100 }),
        query('type').optional().isIn(['general', 'academic', 'exam', 'event', 'urgent']),
        query('is_active').optional().isBoolean()
    ],
    handleValidationErrors,
    asyncHandler(adminController.getAllNotices)
);

/**
 * @route   POST /api/admin/notices
 * @desc    Create new notice
 * @access  Private (Admin)
 */
router.post(
    '/notices',
    noticeValidation,
    handleValidationErrors,
    asyncHandler(adminController.createNotice)
);

/**
 * @route   PUT /api/admin/notices/:id
 * @desc    Update notice
 * @access  Private (Admin)
 */
router.put(
    '/notices/:id',
    [
        param('id').isUUID().withMessage('Invalid notice ID'),
        body('title').optional().trim().isLength({ min: 5, max: 200 }),
        body('content').optional().trim().isLength({ min: 10 }),
        body('type').optional().isIn(['general', 'academic', 'exam', 'event', 'urgent']),
        body('is_active').optional().isBoolean()
    ],
    handleValidationErrors,
    asyncHandler(adminController.updateNotice)
);

/**
 * @route   DELETE /api/admin/notices/:id
 * @desc    Delete notice
 * @access  Private (Admin)
 */
router.delete(
    '/notices/:id',
    [param('id').isUUID().withMessage('Invalid notice ID')],
    handleValidationErrors,
    asyncHandler(adminController.deleteNotice)
);

// ==================== SUBJECT MANAGEMENT ====================

/**
 * @route   GET /api/admin/subjects
 * @desc    Get all subjects
 * @access  Private (Admin)
 */
router.get(
    '/subjects',
    asyncHandler(adminController.getAllSubjects)
);

/**
 * @route   POST /api/admin/subjects
 * @desc    Create new subject
 * @access  Private (Admin)
 */
router.post(
    '/subjects',
    [
        body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Subject name required'),
        body('code').trim().isLength({ min: 2, max: 20 }).withMessage('Subject code required'),
        body('credits').optional().isInt({ min: 1, max: 10 })
    ],
    handleValidationErrors,
    asyncHandler(adminController.createSubject)
);

// ==================== AUDIT LOGS ====================

/**
 * @route   GET /api/admin/audit-logs
 * @desc    Get audit logs
 * @access  Private (Admin)
 */
router.get(
    '/audit-logs',
    [
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100 }),
        query('action').optional().trim(),
        query('user_id').optional().isUUID()
    ],
    handleValidationErrors,
    asyncHandler(adminController.getAuditLogs)
);

// ==================== DASHBOARD ====================

/**
 * @route   GET /api/admin/dashboard
 * @desc    Get admin dashboard statistics
 * @access  Private (Admin)
 */
router.get(
    '/dashboard',
    asyncHandler(adminController.getDashboardStats)
);

// ==================== USER MANAGEMENT ====================

/**
 * @route   GET /api/admin/users
 * @desc    Get all user profiles for role management
 * @access  Private (Admin)
 */
router.get(
    '/users',
    [
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100 }),
        query('search').optional().trim(),
        query('role').optional().isIn(['student', 'admin'])
    ],
    handleValidationErrors,
    asyncHandler(adminController.getAllUsers)
);

/**
 * @route   PUT /api/admin/users/:id/role
 * @desc    Update user role (student/admin)
 * @access  Private (Admin)
 */
router.put(
    '/users/:id/role',
    [
        param('id').isUUID().withMessage('Valid user ID is required'),
        body('role').isIn(['student', 'admin']).withMessage('Role must be student or admin')
    ],
    handleValidationErrors,
    asyncHandler(adminController.updateUserRole)
);

/**
 * @route   GET /api/admin/stats
 * @desc    Get dashboard statistics
 * @access  Private (Admin)
 */
router.get(
    '/stats',
    asyncHandler(adminController.getDashboardStats)
);

module.exports = router;
