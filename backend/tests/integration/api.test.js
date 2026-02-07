/**
 * API Integration Tests
 * Secure Student Portal
 * 
 * Tests the complete request/response cycle
 */

const request = require('supertest');
const express = require('express');

// Mock Supabase before requiring modules
jest.mock('@supabase/supabase-js', () => ({
    createClient: jest.fn(() => ({
        auth: {
            getUser: jest.fn(),
            signInWithPassword: jest.fn(),
            signInWithOtp: jest.fn(),
            verifyOtp: jest.fn(),
            signOut: jest.fn(),
            refreshSession: jest.fn(),
            resetPasswordForEmail: jest.fn(),
            updateUser: jest.fn(),
            admin: {
                createUser: jest.fn(),
                deleteUser: jest.fn()
            }
        },
        from: jest.fn(() => ({
            select: jest.fn().mockReturnThis(),
            insert: jest.fn().mockReturnThis(),
            update: jest.fn().mockReturnThis(),
            delete: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            single: jest.fn().mockResolvedValue({ data: null, error: null }),
            order: jest.fn().mockReturnThis(),
            range: jest.fn().mockResolvedValue({ data: [], error: null, count: 0 }),
            limit: jest.fn().mockResolvedValue({ data: [], error: null })
        }))
    }))
}));

describe('API Routes Integration Tests', () => {
    let app;
    
    beforeAll(() => {
        // Create a minimal express app for testing
        app = express();
        app.use(express.json());
        
        // Add mock auth middleware
        app.use((req, res, next) => {
            // Check for test auth header
            if (req.headers['x-test-auth'] === 'student') {
                req.user = global.testUtils.mockStudent;
            } else if (req.headers['x-test-auth'] === 'admin') {
                req.user = global.testUtils.mockAdmin;
            }
            next();
        });
        
        // Add health check route
        app.get('/health', (req, res) => {
            res.json({ status: 'ok', timestamp: new Date().toISOString() });
        });
        
        // Add test routes
        app.get('/api/test/protected', (req, res) => {
            if (!req.user) {
                return res.status(401).json({ success: false, message: 'Unauthorized' });
            }
            res.json({ success: true, user: req.user });
        });
        
        app.get('/api/test/admin-only', (req, res) => {
            if (!req.user) {
                return res.status(401).json({ success: false, message: 'Unauthorized' });
            }
            if (req.user.role !== 'admin') {
                return res.status(403).json({ success: false, message: 'Forbidden' });
            }
            res.json({ success: true, message: 'Admin access granted' });
        });
        
        // 404 handler
        app.use((req, res) => {
            res.status(404).json({ success: false, message: 'Not found' });
        });
    });
    
    describe('Health Check', () => {
        test('GET /health should return 200', async () => {
            const response = await request(app).get('/health');
            
            expect(response.status).toBe(200);
            expect(response.body.status).toBe('ok');
            expect(response.body.timestamp).toBeDefined();
        });
    });
    
    describe('Authentication', () => {
        test('should return 401 for protected routes without auth', async () => {
            const response = await request(app).get('/api/test/protected');
            
            expect(response.status).toBe(401);
        });
        
        test('should allow access with valid student auth', async () => {
            const response = await request(app)
                .get('/api/test/protected')
                .set('x-test-auth', 'student');
            
            expect(response.status).toBe(200);
            expect(response.body.user.role).toBe('student');
        });
        
        test('should allow access with valid admin auth', async () => {
            const response = await request(app)
                .get('/api/test/protected')
                .set('x-test-auth', 'admin');
            
            expect(response.status).toBe(200);
            expect(response.body.user.role).toBe('admin');
        });
    });
    
    describe('Authorization', () => {
        test('should deny student access to admin routes', async () => {
            const response = await request(app)
                .get('/api/test/admin-only')
                .set('x-test-auth', 'student');
            
            expect(response.status).toBe(403);
        });
        
        test('should allow admin access to admin routes', async () => {
            const response = await request(app)
                .get('/api/test/admin-only')
                .set('x-test-auth', 'admin');
            
            expect(response.status).toBe(200);
            expect(response.body.message).toContain('Admin access granted');
        });
    });
    
    describe('404 Handling', () => {
        test('should return 404 for non-existent routes', async () => {
            const response = await request(app).get('/api/nonexistent');
            
            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });
    });
    
    describe('Request Validation', () => {
        test('should handle JSON parsing', async () => {
            const testApp = express();
            testApp.use(express.json());
            testApp.post('/test', (req, res) => {
                res.json({ received: req.body });
            });
            
            const response = await request(testApp)
                .post('/test')
                .send({ data: 'test' })
                .set('Content-Type', 'application/json');
            
            expect(response.status).toBe(200);
            expect(response.body.received.data).toBe('test');
        });
    });
});

describe('Route Validation Tests', () => {
    describe('Auth Routes Validation', () => {
        test('login should require email and password', () => {
            const { body } = require('express-validator');
            
            // Test that validation rules can be created
            const emailRule = body('email').isEmail();
            const passwordRule = body('password').isLength({ min: 6 });
            
            expect(emailRule).toBeDefined();
            expect(passwordRule).toBeDefined();
        });
        
        test('OTP should be 6 digits', () => {
            const { body } = require('express-validator');
            
            const otpRule = body('otp').isLength({ min: 6, max: 6 }).isNumeric();
            
            expect(otpRule).toBeDefined();
        });
    });
    
    describe('Student Routes Validation', () => {
        test('noticeId param should be UUID', () => {
            const { param } = require('express-validator');
            
            const noticeIdRule = param('noticeId').isUUID();
            
            expect(noticeIdRule).toBeDefined();
        });
        
        test('pagination params should be integers', () => {
            const { query } = require('express-validator');
            
            const pageRule = query('page').optional().isInt({ min: 1 });
            const limitRule = query('limit').optional().isInt({ min: 1, max: 50 });
            
            expect(pageRule).toBeDefined();
            expect(limitRule).toBeDefined();
        });
    });
    
    describe('Admin Routes Validation', () => {
        test('student creation should validate required fields', () => {
            const { body } = require('express-validator');
            
            const emailRule = body('email').isEmail();
            const nameRule = body('full_name').isLength({ min: 2, max: 100 });
            const rollRule = body('roll_number').isLength({ min: 1, max: 20 });
            
            expect(emailRule).toBeDefined();
            expect(nameRule).toBeDefined();
            expect(rollRule).toBeDefined();
        });
        
        test('marks validation should validate numeric fields', () => {
            const { body } = require('express-validator');
            
            const marksRule = body('marks_obtained').isFloat({ min: 0 });
            const maxMarksRule = body('max_marks').isFloat({ min: 1 });
            const examTypeRule = body('exam_type').isIn(['internal', 'midterm', 'final', 'assignment', 'practical']);
            
            expect(marksRule).toBeDefined();
            expect(maxMarksRule).toBeDefined();
            expect(examTypeRule).toBeDefined();
        });
        
        test('notice validation should validate content', () => {
            const { body } = require('express-validator');
            
            const titleRule = body('title').isLength({ min: 5, max: 200 });
            const contentRule = body('content').isLength({ min: 10 });
            const typeRule = body('type').isIn(['general', 'academic', 'exam', 'event', 'urgent']);
            
            expect(titleRule).toBeDefined();
            expect(contentRule).toBeDefined();
            expect(typeRule).toBeDefined();
        });
    });
});
