/**
 * Test Setup
 * Secure Student Portal
 * 
 * Configures test environment and mocks
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.ALLOWED_ORIGINS = 'http://localhost:3000';
process.env.RATE_LIMIT_WINDOW = '15';
process.env.RATE_LIMIT_MAX = '100';
process.env.LOGIN_ATTEMPTS = '5';
process.env.LOCKOUT_DURATION = '15';

// Increase test timeout
jest.setTimeout(30000);

// Global test utilities
global.testUtils = {
    // Mock user data
    mockStudent: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        email: 'student@test.com',
        role: 'student',
        fullName: 'Test Student'
    },
    
    mockAdmin: {
        id: '550e8400-e29b-41d4-a716-446655440002',
        email: 'admin@test.com',
        role: 'admin',
        fullName: 'Test Admin'
    },
    
    // Mock tokens
    validToken: 'valid-test-token',
    expiredToken: 'expired-test-token',
    invalidToken: 'invalid-test-token',
    
    // Generate mock request
    createMockRequest: (options = {}) => ({
        headers: options.headers || {},
        body: options.body || {},
        params: options.params || {},
        query: options.query || {},
        user: options.user || null,
        ip: options.ip || '127.0.0.1',
        path: options.path || '/test',
        method: options.method || 'GET',
        get: (header) => options.headers?.[header.toLowerCase()] || null
    }),
    
    // Generate mock response
    createMockResponse: () => {
        const res = {
            statusCode: 200,
            jsonData: null,
            status: jest.fn().mockImplementation((code) => {
                res.statusCode = code;
                return res;
            }),
            json: jest.fn().mockImplementation((data) => {
                res.jsonData = data;
                return res;
            }),
            send: jest.fn().mockImplementation((data) => {
                res.sendData = data;
                return res;
            })
        };
        return res;
    },
    
    // Generate mock next function
    createMockNext: () => jest.fn()
};

// Console log suppression for cleaner test output
if (process.env.SUPPRESS_LOGS === 'true') {
    global.console = {
        ...console,
        log: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        info: jest.fn()
    };
}

// Cleanup after all tests
afterAll(async () => {
    // Add any cleanup logic here
    await new Promise(resolve => setTimeout(resolve, 500));
});
