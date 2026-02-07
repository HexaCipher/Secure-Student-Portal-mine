/**
 * Auth Controller Tests
 * Secure Student Portal
 */

// Mock Supabase
jest.mock('@supabase/supabase-js', () => ({
    createClient: jest.fn(() => mockSupabaseClient)
}));

const mockSupabaseClient = {
    auth: {
        signInWithPassword: jest.fn(),
        signInWithOtp: jest.fn(),
        verifyOtp: jest.fn(),
        signOut: jest.fn(),
        refreshSession: jest.fn(),
        resetPasswordForEmail: jest.fn(),
        updateUser: jest.fn(),
        getUser: jest.fn()
    },
    from: jest.fn(() => ({
        select: jest.fn(() => ({
            eq: jest.fn(() => ({
                single: jest.fn()
            }))
        })),
        insert: jest.fn()
    }))
};

const authController = require('../../controllers/authController');

describe('Auth Controller', () => {
    let mockReq, mockRes;
    
    beforeEach(() => {
        jest.clearAllMocks();
        
        mockReq = global.testUtils.createMockRequest();
        mockRes = global.testUtils.createMockResponse();
        
        // Suppress console output
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });
    
    afterEach(() => {
        jest.restoreAllMocks();
    });
    
    describe('login', () => {
        test('should return 401 on invalid credentials', async () => {
            mockReq.body = { email: 'test@test.com', password: 'wrongpass' };
            
            mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
                data: { user: null, session: null },
                error: { message: 'Invalid credentials' }
            });
            
            await authController.login(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.success).toBe(false);
            expect(mockRes.jsonData.message).toContain('Invalid email or password');
        });
        
        test('should return 401 if profile not found', async () => {
            mockReq.body = { email: 'test@test.com', password: 'password123' };
            
            mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
                data: {
                    user: { id: 'user-123', email: 'test@test.com' },
                    session: { access_token: 'token', refresh_token: 'refresh' }
                },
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
                }),
                insert: jest.fn()
            });
            
            await authController.login(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('User profile not configured');
        });
        
        test('should return success with user data on valid login', async () => {
            mockReq.body = { email: 'test@test.com', password: 'password123' };
            
            mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
                data: {
                    user: { id: 'user-123', email: 'test@test.com' },
                    session: {
                        access_token: 'access-token',
                        refresh_token: 'refresh-token',
                        expires_at: 12345
                    }
                },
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
                }),
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            await authController.login(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.user).toBeDefined();
            expect(mockRes.jsonData.data.user.role).toBe('student');
            expect(mockRes.jsonData.data.session.access_token).toBe('access-token');
        });
    });
    
    describe('verifyOTP', () => {
        test('should return 400 on invalid OTP', async () => {
            mockReq.body = { email: 'test@test.com', otp: '123456' };
            
            mockSupabaseClient.auth.verifyOtp.mockResolvedValue({
                data: { user: null, session: null },
                error: { message: 'Invalid OTP' }
            });
            
            await authController.verifyOTP(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.jsonData.message).toContain('Invalid or expired OTP');
        });
        
        test('should return success on valid OTP', async () => {
            mockReq.body = { email: 'test@test.com', otp: '123456' };
            
            mockSupabaseClient.auth.verifyOtp.mockResolvedValue({
                data: {
                    user: { id: 'user-123' },
                    session: { access_token: 'token' }
                },
                error: null
            });
            
            await authController.verifyOTP(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('resendOTP', () => {
        test('should send OTP successfully', async () => {
            mockReq.body = { email: 'test@test.com' };
            
            mockSupabaseClient.auth.signInWithOtp.mockResolvedValue({
                error: null
            });
            
            await authController.resendOTP(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('OTP sent');
        });
        
        test('should return 400 on failure', async () => {
            mockReq.body = { email: 'test@test.com' };
            
            mockSupabaseClient.auth.signInWithOtp.mockResolvedValue({
                error: { message: 'Failed to send' }
            });
            
            await authController.resendOTP(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
        });
    });
    
    describe('logout', () => {
        test('should logout successfully', async () => {
            mockReq.user = global.testUtils.mockStudent;
            
            mockSupabaseClient.auth.signOut.mockResolvedValue({ error: null });
            mockSupabaseClient.from.mockReturnValue({
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            await authController.logout(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('Logged out');
        });
        
        test('should return 400 on logout failure', async () => {
            mockReq.user = global.testUtils.mockStudent;
            
            mockSupabaseClient.auth.signOut.mockResolvedValue({
                error: { message: 'Logout failed' }
            });
            
            await authController.logout(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
        });
    });
    
    describe('refreshToken', () => {
        test('should return 400 if no refresh token', async () => {
            mockReq.body = {};
            
            await authController.refreshToken(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.jsonData.message).toContain('Refresh token is required');
        });
        
        test('should refresh token successfully', async () => {
            mockReq.body = { refresh_token: 'valid-refresh-token' };
            
            mockSupabaseClient.auth.refreshSession.mockResolvedValue({
                data: {
                    session: {
                        access_token: 'new-access-token',
                        refresh_token: 'new-refresh-token',
                        expires_at: 99999
                    }
                },
                error: null
            });
            
            await authController.refreshToken(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.access_token).toBe('new-access-token');
        });
    });
    
    describe('getSession', () => {
        test('should return session info', async () => {
            mockReq.user = global.testUtils.mockStudent;
            
            await authController.getSession(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.user).toEqual(global.testUtils.mockStudent);
            expect(mockRes.jsonData.data.authenticated).toBe(true);
        });
    });
    
    describe('forgotPassword', () => {
        test('should always return success (prevent enumeration)', async () => {
            mockReq.body = { email: 'test@test.com' };
            
            // Even on error, should return success
            mockSupabaseClient.auth.resetPasswordForEmail.mockResolvedValue({
                error: { message: 'Some error' }
            });
            
            await authController.forgotPassword(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('If an account exists');
        });
    });
    
    describe('validateToken', () => {
        test('should return valid response', async () => {
            mockReq.user = global.testUtils.mockAdmin;
            
            await authController.validateToken(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.valid).toBe(true);
            expect(mockRes.jsonData.user).toEqual(global.testUtils.mockAdmin);
        });
    });
});
