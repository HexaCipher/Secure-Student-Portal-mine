/**
 * Auth Middleware Tests
 * Secure Student Portal
 */

// Create shared mock client
const mockSupabaseClient = {
    auth: {
        getUser: jest.fn()
    },
    from: jest.fn()
};

// Mock Supabase before requiring modules
jest.mock('@supabase/supabase-js', () => ({
    createClient: jest.fn(() => mockSupabaseClient)
}));

const {
    verifyAuth,
    requireRole,
    requireAdmin,
    requireStudent,
    optionalAuth
} = require('../../middleware/authMiddleware');

describe('Auth Middleware', () => {
    let mockReq, mockRes, mockNext;
    
    beforeEach(() => {
        // Reset mocks
        jest.clearAllMocks();
        
        mockReq = global.testUtils.createMockRequest();
        mockRes = global.testUtils.createMockResponse();
        mockNext = global.testUtils.createMockNext();
        
        // Suppress console output
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
    });
    
    afterEach(() => {
        jest.restoreAllMocks();
    });
    
    describe('verifyAuth', () => {
        test('should return 401 if no authorization header', async () => {
            await verifyAuth(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.success).toBe(false);
            expect(mockRes.jsonData.message).toContain('No authorization token');
            expect(mockNext).not.toHaveBeenCalled();
        });
        
        test('should return 401 if invalid authorization format', async () => {
            mockReq.headers.authorization = 'InvalidFormat token123';
            
            await verifyAuth(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('Invalid authorization format');
        });
        
        test('should return 401 if token is null or undefined string', async () => {
            mockReq.headers.authorization = 'Bearer null';
            
            await verifyAuth(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('Invalid token');
        });
        
        test('should return 401 if token verification fails', async () => {
            mockReq.headers.authorization = 'Bearer valid-token';
            
            mockSupabaseClient.auth.getUser.mockResolvedValue({
                data: { user: null },
                error: { message: 'Invalid token' }
            });
            
            await verifyAuth(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('Invalid or expired token');
        });
        
        test('should return 401 if user profile not found', async () => {
            mockReq.headers.authorization = 'Bearer valid-token';
            
            mockSupabaseClient.auth.getUser.mockResolvedValue({
                data: { user: { id: 'user-123', email: 'test@test.com' } },
                error: null
            });
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: null,
                            error: { message: 'Not found' }
                        })
                    })
                })
            });
            
            await verifyAuth(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('User profile not found');
        });
        
        test('should attach user to request and call next on success', async () => {
            mockReq.headers.authorization = 'Bearer valid-token';
            
            mockSupabaseClient.auth.getUser.mockResolvedValue({
                data: { user: { id: 'user-123', email: 'test@test.com' } },
                error: null
            });
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: { role: 'student', full_name: 'Test User' },
                            error: null
                        })
                    })
                })
            });
            
            await verifyAuth(mockReq, mockRes, mockNext);
            
            expect(mockReq.user).toBeDefined();
            expect(mockReq.user.id).toBe('user-123');
            expect(mockReq.user.role).toBe('student');
            expect(mockNext).toHaveBeenCalled();
        });
    });
    
    describe('requireRole', () => {
        test('should return 401 if user not authenticated', () => {
            const middleware = requireRole('admin');
            mockReq.user = null;
            
            middleware(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('Authentication required');
        });
        
        test('should return 403 if user role not allowed', () => {
            const middleware = requireRole('admin');
            mockReq.user = global.testUtils.mockStudent;
            
            middleware(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(403);
            expect(mockRes.jsonData.error).toBe('Forbidden');
        });
        
        test('should call next if user has allowed role', () => {
            const middleware = requireRole('admin');
            mockReq.user = global.testUtils.mockAdmin;
            
            middleware(mockReq, mockRes, mockNext);
            
            expect(mockNext).toHaveBeenCalled();
        });
        
        test('should allow multiple roles', () => {
            const middleware = requireRole('admin', 'student');
            mockReq.user = global.testUtils.mockStudent;
            
            middleware(mockReq, mockRes, mockNext);
            
            expect(mockNext).toHaveBeenCalled();
        });
    });
    
    describe('requireAdmin', () => {
        test('should allow admin users', () => {
            mockReq.user = global.testUtils.mockAdmin;
            
            requireAdmin(mockReq, mockRes, mockNext);
            
            expect(mockNext).toHaveBeenCalled();
        });
        
        test('should deny student users', () => {
            mockReq.user = global.testUtils.mockStudent;
            
            requireAdmin(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(403);
        });
    });
    
    describe('requireStudent', () => {
        test('should allow student users', () => {
            mockReq.user = global.testUtils.mockStudent;
            
            requireStudent(mockReq, mockRes, mockNext);
            
            expect(mockNext).toHaveBeenCalled();
        });
        
        test('should deny admin users from student routes', () => {
            mockReq.user = global.testUtils.mockAdmin;
            
            requireStudent(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(403);
        });
    });
    
    describe('optionalAuth', () => {
        test('should set user to null if no auth header', async () => {
            await optionalAuth(mockReq, mockRes, mockNext);
            
            expect(mockReq.user).toBeNull();
            expect(mockNext).toHaveBeenCalled();
        });
        
        test('should set user to null if invalid token', async () => {
            mockReq.headers.authorization = 'Bearer invalid-token';
            
            mockSupabaseClient.auth.getUser.mockResolvedValue({
                data: { user: null },
                error: { message: 'Invalid' }
            });
            
            await optionalAuth(mockReq, mockRes, mockNext);
            
            expect(mockReq.user).toBeNull();
            expect(mockNext).toHaveBeenCalled();
        });
        
        test('should set user if valid token', async () => {
            mockReq.headers.authorization = 'Bearer valid-token';
            
            mockSupabaseClient.auth.getUser.mockResolvedValue({
                data: { user: { id: 'user-123', email: 'test@test.com' } },
                error: null
            });
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: { role: 'student', full_name: 'Test' },
                            error: null
                        })
                    })
                })
            });
            
            await optionalAuth(mockReq, mockRes, mockNext);
            
            expect(mockReq.user).toBeDefined();
            expect(mockNext).toHaveBeenCalled();
        });
    });
});
