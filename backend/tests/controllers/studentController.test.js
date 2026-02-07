/**
 * Student Controller Tests
 * Secure Student Portal
 */

// Mock Supabase
jest.mock('@supabase/supabase-js', () => ({
    createClient: jest.fn(() => mockSupabaseClient)
}));

const mockSupabaseClient = {
    from: jest.fn()
};

const studentController = require('../../controllers/studentController');

describe('Student Controller', () => {
    let mockReq, mockRes;
    
    const createQueryBuilder = (mockData, mockError = null, mockCount = null) => ({
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockData, error: mockError }),
        order: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue({ data: mockData, error: mockError }),
        range: jest.fn().mockResolvedValue({ data: mockData, error: mockError, count: mockCount }),
        update: jest.fn().mockReturnThis()
    });
    
    beforeEach(() => {
        jest.clearAllMocks();
        
        mockReq = global.testUtils.createMockRequest();
        mockReq.user = global.testUtils.mockStudent;
        mockRes = global.testUtils.createMockResponse();
    });
    
    describe('getProfile', () => {
        test('should return 404 if profile not found', async () => {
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
            
            await studentController.getProfile(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
            expect(mockRes.jsonData.message).toContain('Profile not found');
        });
        
        test('should return profile data on success', async () => {
            const mockProfile = {
                id: mockReq.user.id,
                email: 'student@test.com',
                full_name: 'Test Student',
                role: 'student'
            };
            
            const mockStudent = {
                id: 'student-123',
                roll_number: 'STU001',
                department: 'Computer Science'
            };
            
            let callCount = 0;
            mockSupabaseClient.from.mockImplementation(() => ({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockImplementation(() => {
                            callCount++;
                            if (callCount === 1) {
                                return Promise.resolve({ data: mockProfile, error: null });
                            }
                            return Promise.resolve({ data: mockStudent, error: null });
                        })
                    })
                })
            }));
            
            await studentController.getProfile(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toBeDefined();
        });
    });
    
    describe('updateProfile', () => {
        test('should update profile with allowed fields', async () => {
            mockReq.body = { phone: '1234567890', address: '123 Test St' };
            
            const updatedProfile = {
                id: mockReq.user.id,
                phone: '1234567890',
                address: '123 Test St'
            };
            
            mockSupabaseClient.from.mockReturnValue({
                update: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        select: jest.fn().mockReturnValue({
                            single: jest.fn().mockResolvedValue({
                                data: updatedProfile,
                                error: null
                            })
                        })
                    })
                })
            });
            
            await studentController.updateProfile(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('Profile updated');
        });
        
        test('should return 400 on update failure', async () => {
            mockReq.body = { phone: '1234567890' };
            
            mockSupabaseClient.from.mockReturnValue({
                update: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        select: jest.fn().mockReturnValue({
                            single: jest.fn().mockResolvedValue({
                                data: null,
                                error: { message: 'Update failed' }
                            })
                        })
                    })
                })
            });
            
            await studentController.updateProfile(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
        });
    });
    
    describe('getMarks', () => {
        test('should return 404 if student record not found', async () => {
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: null,
                            error: null
                        })
                    })
                })
            });
            
            await studentController.getMarks(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
            expect(mockRes.jsonData.message).toContain('Student record not found');
        });
        
        test('should return marks on success', async () => {
            const mockStudent = { id: 'student-123' };
            const mockMarks = [
                { id: 'mark-1', marks_obtained: 85, max_marks: 100 },
                { id: 'mark-2', marks_obtained: 90, max_marks: 100 }
            ];
            
            let callCount = 0;
            mockSupabaseClient.from.mockImplementation((table) => {
                if (table === 'students') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockReturnValue({
                                single: jest.fn().mockResolvedValue({
                                    data: mockStudent,
                                    error: null
                                })
                            })
                        })
                    };
                }
                return {
                    select: jest.fn().mockReturnValue({
                        eq: jest.fn().mockReturnValue({
                            order: jest.fn().mockResolvedValue({
                                data: mockMarks,
                                error: null
                            })
                        })
                    })
                };
            });
            
            await studentController.getMarks(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toHaveLength(2);
        });
    });
    
    describe('getNotices', () => {
        test('should return paginated notices', async () => {
            mockReq.query = { page: '1', limit: '10' };
            
            const mockNotices = [
                { id: 'notice-1', title: 'Test Notice 1', type: 'general' },
                { id: 'notice-2', title: 'Test Notice 2', type: 'exam' }
            ];
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        order: jest.fn().mockReturnValue({
                            range: jest.fn().mockResolvedValue({
                                data: mockNotices,
                                error: null,
                                count: 2
                            })
                        })
                    })
                })
            });
            
            await studentController.getNotices(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toHaveLength(2);
            expect(mockRes.jsonData.pagination).toBeDefined();
            expect(mockRes.jsonData.pagination.page).toBe(1);
        });
        
        test('should filter by type', async () => {
            mockReq.query = { type: 'exam' };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        order: jest.fn().mockReturnValue({
                            range: jest.fn().mockReturnValue({
                                eq: jest.fn().mockResolvedValue({
                                    data: [{ id: 'notice-1', type: 'exam' }],
                                    error: null,
                                    count: 1
                                })
                            })
                        })
                    })
                })
            });
            
            await studentController.getNotices(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('getNoticeById', () => {
        test('should return 404 if notice not found', async () => {
            mockReq.params = { noticeId: '550e8400-e29b-41d4-a716-446655440000' };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        eq: jest.fn().mockReturnValue({
                            single: jest.fn().mockResolvedValue({
                                data: null,
                                error: { message: 'Not found' }
                            })
                        })
                    })
                })
            });
            
            await studentController.getNoticeById(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
        
        test('should return notice on success', async () => {
            mockReq.params = { noticeId: '550e8400-e29b-41d4-a716-446655440000' };
            
            const mockNotice = {
                id: '550e8400-e29b-41d4-a716-446655440000',
                title: 'Test Notice',
                content: 'Test content',
                type: 'general',
                is_active: true
            };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        eq: jest.fn().mockReturnValue({
                            single: jest.fn().mockResolvedValue({
                                data: mockNotice,
                                error: null
                            })
                        })
                    })
                })
            });
            
            await studentController.getNoticeById(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.title).toBe('Test Notice');
        });
    });
    
    describe('getDashboardData', () => {
        test('should return complete dashboard data', async () => {
            const mockProfile = { id: mockReq.user.id, full_name: 'Test Student' };
            const mockStudent = { id: 'student-123', roll_number: 'STU001' };
            const mockMarks = [
                { marks_obtained: 85, max_marks: 100 },
                { marks_obtained: 90, max_marks: 100 }
            ];
            const mockNotices = [
                { id: 'notice-1', title: 'Notice 1' }
            ];
            
            let callIndex = 0;
            mockSupabaseClient.from.mockImplementation((table) => {
                if (table === 'profiles') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockReturnValue({
                                single: jest.fn().mockResolvedValue({
                                    data: mockProfile,
                                    error: null
                                })
                            })
                        })
                    };
                }
                if (table === 'students') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockReturnValue({
                                single: jest.fn().mockResolvedValue({
                                    data: mockStudent,
                                    error: null
                                })
                            })
                        })
                    };
                }
                if (table === 'marks') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockResolvedValue({
                                data: mockMarks,
                                error: null
                            })
                        })
                    };
                }
                if (table === 'notices') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockReturnValue({
                                order: jest.fn().mockReturnValue({
                                    limit: jest.fn().mockResolvedValue({
                                        data: mockNotices,
                                        error: null
                                    })
                                })
                            })
                        })
                    };
                }
            });
            
            await studentController.getDashboardData(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.profile).toBeDefined();
            expect(mockRes.jsonData.data.recentNotices).toBeDefined();
        });
    });
    
    describe('getSubjects', () => {
        test('should return subjects list', async () => {
            const mockSubjects = [
                { id: 'sub-1', name: 'Mathematics', code: 'MATH101' },
                { id: 'sub-2', name: 'Physics', code: 'PHY101' }
            ];
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockResolvedValue({
                        data: mockSubjects,
                        error: null
                    })
                })
            });
            
            await studentController.getSubjects(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toHaveLength(2);
        });
    });
    
    describe('getAttendance', () => {
        test('should return placeholder response', async () => {
            await studentController.getAttendance(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toEqual([]);
            expect(mockRes.jsonData.message).toContain('not yet implemented');
        });
    });
});
