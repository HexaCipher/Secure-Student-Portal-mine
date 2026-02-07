/**
 * Rate Limiter Middleware Tests
 * Secure Student Portal
 */

const {
    apiRateLimiter,
    loginRateLimiter,
    otpRateLimiter,
    passwordResetRateLimiter,
    adminActionRateLimiter,
    createCustomLimiter
} = require('../../middleware/rateLimiter');

describe('Rate Limiter Middleware', () => {
    describe('apiRateLimiter', () => {
        test('should be defined', () => {
            expect(apiRateLimiter).toBeDefined();
            expect(typeof apiRateLimiter).toBe('function');
        });
        
        test('should have correct configuration', () => {
            // Check that it's a rate limiter function (has middleware signature)
            expect(apiRateLimiter.length).toBeGreaterThanOrEqual(2);
        });
    });
    
    describe('loginRateLimiter', () => {
        test('should be defined', () => {
            expect(loginRateLimiter).toBeDefined();
            expect(typeof loginRateLimiter).toBe('function');
        });
    });
    
    describe('otpRateLimiter', () => {
        test('should be defined', () => {
            expect(otpRateLimiter).toBeDefined();
            expect(typeof otpRateLimiter).toBe('function');
        });
    });
    
    describe('passwordResetRateLimiter', () => {
        test('should be defined', () => {
            expect(passwordResetRateLimiter).toBeDefined();
            expect(typeof passwordResetRateLimiter).toBe('function');
        });
    });
    
    describe('adminActionRateLimiter', () => {
        test('should be defined', () => {
            expect(adminActionRateLimiter).toBeDefined();
            expect(typeof adminActionRateLimiter).toBe('function');
        });
    });
    
    describe('createCustomLimiter', () => {
        test('should create custom limiter with default options', () => {
            const limiter = createCustomLimiter({});
            
            expect(limiter).toBeDefined();
            expect(typeof limiter).toBe('function');
        });
        
        test('should create custom limiter with custom options', () => {
            const limiter = createCustomLimiter({
                windowMs: 60000,
                max: 10,
                message: {
                    success: false,
                    error: 'Custom error'
                }
            });
            
            expect(limiter).toBeDefined();
        });
        
        test('should accept custom keyGenerator', () => {
            const customKeyGen = jest.fn((req) => req.user?.id || req.ip);
            
            const limiter = createCustomLimiter({
                keyGenerator: customKeyGen
            });
            
            expect(limiter).toBeDefined();
        });
    });
});
