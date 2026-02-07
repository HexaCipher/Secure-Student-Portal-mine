/**
 * Error Handler Middleware Tests
 * Secure Student Portal
 */

const {
    APIError,
    ErrorTypes,
    errorHandler,
    notFoundHandler,
    asyncHandler,
    handleValidationErrors,
    formatValidationErrors
} = require('../../middleware/errorHandler');

describe('Error Handler Middleware', () => {
    let mockReq, mockRes, mockNext;
    
    beforeEach(() => {
        mockReq = global.testUtils.createMockRequest();
        mockRes = global.testUtils.createMockResponse();
        mockNext = global.testUtils.createMockNext();
        
        // Suppress console output during tests
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(console, 'warn').mockImplementation(() => {});
    });
    
    afterEach(() => {
        jest.restoreAllMocks();
    });
    
    describe('APIError', () => {
        test('should create error with default values', () => {
            const error = new APIError('Test error');
            
            expect(error.message).toBe('Test error');
            expect(error.statusCode).toBe(500);
            expect(error.code).toBe('INTERNAL_ERROR');
            expect(error.isOperational).toBe(true);
        });
        
        test('should create error with custom values', () => {
            const error = new APIError('Not found', 404, 'NOT_FOUND');
            
            expect(error.message).toBe('Not found');
            expect(error.statusCode).toBe(404);
            expect(error.code).toBe('NOT_FOUND');
        });
        
        test('should have stack trace', () => {
            const error = new APIError('Test');
            
            expect(error.stack).toBeDefined();
        });
    });
    
    describe('ErrorTypes', () => {
        test('should create BAD_REQUEST error', () => {
            const error = ErrorTypes.BAD_REQUEST('Invalid input');
            
            expect(error.statusCode).toBe(400);
            expect(error.code).toBe('BAD_REQUEST');
        });
        
        test('should create UNAUTHORIZED error', () => {
            const error = ErrorTypes.UNAUTHORIZED();
            
            expect(error.statusCode).toBe(401);
            expect(error.code).toBe('UNAUTHORIZED');
            expect(error.message).toBe('Unauthorized');
        });
        
        test('should create FORBIDDEN error', () => {
            const error = ErrorTypes.FORBIDDEN('No access');
            
            expect(error.statusCode).toBe(403);
            expect(error.code).toBe('FORBIDDEN');
        });
        
        test('should create NOT_FOUND error', () => {
            const error = ErrorTypes.NOT_FOUND();
            
            expect(error.statusCode).toBe(404);
            expect(error.code).toBe('NOT_FOUND');
        });
        
        test('should create VALIDATION_ERROR', () => {
            const error = ErrorTypes.VALIDATION_ERROR('Invalid email');
            
            expect(error.statusCode).toBe(422);
            expect(error.code).toBe('VALIDATION_ERROR');
        });
        
        test('should create RATE_LIMIT error', () => {
            const error = ErrorTypes.RATE_LIMIT();
            
            expect(error.statusCode).toBe(429);
            expect(error.code).toBe('RATE_LIMIT');
        });
    });
    
    describe('errorHandler', () => {
        test('should handle APIError correctly', () => {
            const error = new APIError('Test error', 400, 'TEST_ERROR');
            
            errorHandler(error, mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.jsonData.success).toBe(false);
            expect(mockRes.jsonData.error).toBe('TEST_ERROR');
            expect(mockRes.jsonData.message).toBe('Test error');
        });
        
        test('should handle generic Error', () => {
            const error = new Error('Generic error');
            
            errorHandler(error, mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(500);
            expect(mockRes.jsonData.success).toBe(false);
        });
        
        test('should handle JWT errors', () => {
            const error = new Error('JWT token expired');
            
            errorHandler(error, mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.jsonData.message).toContain('Session expired');
        });
        
        test('should handle database unique violation', () => {
            const error = new Error('Unique constraint failed');
            error.code = '23505';
            
            errorHandler(error, mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(409);
            expect(mockRes.jsonData.error).toBe('DUPLICATE_ENTRY');
        });
        
        test('should handle database foreign key violation', () => {
            const error = new Error('Foreign key constraint failed');
            error.code = '23503';
            
            errorHandler(error, mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.jsonData.error).toBe('FOREIGN_KEY_VIOLATION');
        });
    });
    
    describe('notFoundHandler', () => {
        test('should return 404 with route info', () => {
            mockReq.method = 'GET';
            mockReq.path = '/api/nonexistent';
            
            notFoundHandler(mockReq, mockRes, mockNext);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
            expect(mockRes.jsonData.error).toBe('NOT_FOUND');
            expect(mockRes.jsonData.message).toContain('GET');
            expect(mockRes.jsonData.message).toContain('/api/nonexistent');
        });
    });
    
    describe('asyncHandler', () => {
        test('should pass through successful async function', async () => {
            const asyncFn = jest.fn().mockResolvedValue('success');
            const wrapped = asyncHandler(asyncFn);
            
            await wrapped(mockReq, mockRes, mockNext);
            
            expect(asyncFn).toHaveBeenCalled();
            expect(mockNext).not.toHaveBeenCalled();
        });
        
        test('should catch and pass errors to next', async () => {
            const error = new Error('Async error');
            const asyncFn = jest.fn().mockRejectedValue(error);
            const wrapped = asyncHandler(asyncFn);
            
            await wrapped(mockReq, mockRes, mockNext);
            
            expect(mockNext).toHaveBeenCalledWith(error);
        });
    });
    
    describe('formatValidationErrors', () => {
        test('should format validation errors correctly', () => {
            const errors = [
                { path: 'email', msg: 'Invalid email', value: 'bad-email' },
                { param: 'password', msg: 'Too short', value: '123' }
            ];
            
            const formatted = formatValidationErrors(errors);
            
            expect(formatted).toHaveLength(2);
            expect(formatted[0]).toEqual({
                field: 'email',
                message: 'Invalid email',
                value: 'bad-email'
            });
        });
    });
});
