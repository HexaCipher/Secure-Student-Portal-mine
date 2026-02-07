/**
 * Admin Controller Tests
 * Secure Student Portal
 */

// Mock Supabase
jest.mock('@supabase/supabase-js', () => ({
    createClient: jest.fn(() => mockSupabaseClient)
}));

const mockSupabaseClient = {
    auth: {
        admin: {
            createUser: jest.fn(),
            deleteUser: jest.fn()
        }
    },
    from: jest.fn()
};

const adminController = require('../../controllers/adminController');

describe('Admin Controller', () => {
    let mockReq, mockRes;
    
    beforeEach(() => {
        jest.clearAllMocks();
        
        mockReq = global.testUtils.createMockRequest();
        mockReq.user = global.testUtils.mockAdmin;
        mockRes = global.testUtils.createMockResponse();
        
        // Suppress console output
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });
    
    afterEach(() => {
        jest.restoreAllMocks();
    });
    
    // ==================== STUDENT MANAGEMENT ====================
    
    describe('getAllStudents', () => {
        test('should return paginated students', async () => {
            mockReq.query = { page: '1', limit: '10' };
            
            const mockStudents = [
                { id: 'student-1', roll_number: 'STU001' },
                { id: 'student-2', roll_number: 'STU002' }
            ];
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockReturnValue({
                        range: jest.fn().mockResolvedValue({
                            data: mockStudents,
                            error: null,
                            count: 2
                        })
                    })
                })
            });
            
            await adminController.getAllStudents(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toHaveLength(2);
            expect(mockRes.jsonData.pagination.total).toBe(2);
        });
        
        test('should handle search and department filters', async () => {
            mockReq.query = { search: 'John', department: 'CS' };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockReturnValue({
                        range: jest.fn().mockReturnValue({
                            or: jest.fn().mockReturnValue({
                                eq: jest.fn().mockResolvedValue({
                                    data: [],
                                    error: null,
                                    count: 0
                                })
                            })
                        })
                    })
                })
            });
            
            await adminController.getAllStudents(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('getStudentById', () => {
        test('should return 404 if student not found', async () => {
            mockReq.params = { id: '550e8400-e29b-41d4-a716-446655440000' };
            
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
            
            await adminController.getStudentById(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
            expect(mockRes.jsonData.message).toContain('Student not found');
        });
        
        test('should return student on success', async () => {
            mockReq.params = { id: '550e8400-e29b-41d4-a716-446655440000' };
            
            const mockStudent = {
                id: '550e8400-e29b-41d4-a716-446655440000',
                roll_number: 'STU001',
                profiles: { email: 'student@test.com' }
            };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: mockStudent,
                            error: null
                        })
                    })
                })
            });
            
            await adminController.getStudentById(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.roll_number).toBe('STU001');
        });
    });
    
    describe('createStudent', () => {
        test('should return 400 if auth user creation fails', async () => {
            mockReq.body = {
                email: 'new@test.com',
                full_name: 'New Student',
                roll_number: 'STU003'
            };
            
            mockSupabaseClient.auth.admin.createUser.mockResolvedValue({
                data: { user: null },
                error: { message: 'Email already exists' }
            });
            
            await adminController.createStudent(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.jsonData.message).toContain('Email already exists');
        });
        
        test('should create student successfully', async () => {
            mockReq.body = {
                email: 'new@test.com',
                full_name: 'New Student',
                roll_number: 'STU003',
                department: 'CS',
                semester: 3
            };
            
            mockSupabaseClient.auth.admin.createUser.mockResolvedValue({
                data: { user: { id: 'new-user-id' } },
                error: null
            });
            
            mockSupabaseClient.from.mockReturnValue({
                insert: jest.fn().mockReturnValue({
                    select: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: { id: 'new-student-id', roll_number: 'STU003' },
                            error: null
                        })
                    })
                })
            });
            
            await adminController.createStudent(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('Student created');
        });
    });
    
    describe('updateStudent', () => {
        test('should return 404 if student not found', async () => {
            mockReq.params = { id: 'nonexistent-id' };
            mockReq.body = { roll_number: 'STU999' };
            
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
            
            await adminController.updateStudent(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
        
        test('should update student successfully', async () => {
            mockReq.params = { id: 'student-id' };
            mockReq.body = { roll_number: 'STU999', department: 'IT' };
            
            const existingStudent = {
                id: 'student-id',
                profile_id: 'profile-id',
                roll_number: 'STU001'
            };
            
            mockSupabaseClient.from.mockImplementation((table) => {
                if (table === 'students') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockReturnValue({
                                single: jest.fn().mockResolvedValue({
                                    data: existingStudent,
                                    error: null
                                })
                            })
                        }),
                        update: jest.fn().mockReturnValue({
                            eq: jest.fn().mockReturnValue({
                                select: jest.fn().mockReturnValue({
                                    single: jest.fn().mockResolvedValue({
                                        data: { ...existingStudent, roll_number: 'STU999' },
                                        error: null
                                    })
                                })
                            })
                        })
                    };
                }
                return {
                    insert: jest.fn().mockResolvedValue({ error: null })
                };
            });
            
            await adminController.updateStudent(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('deleteStudent', () => {
        test('should return 404 if student not found', async () => {
            mockReq.params = { id: 'nonexistent-id' };
            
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
            
            await adminController.deleteStudent(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
        
        test('should delete student successfully', async () => {
            mockReq.params = { id: 'student-id' };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: { profile_id: 'profile-id' },
                            error: null
                        })
                    })
                }),
                delete: jest.fn().mockReturnValue({
                    eq: jest.fn().mockResolvedValue({ error: null })
                }),
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            mockSupabaseClient.auth.admin.deleteUser.mockResolvedValue({ error: null });
            
            await adminController.deleteStudent(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('Student deleted');
        });
    });
    
    // ==================== MARKS MANAGEMENT ====================
    
    describe('getAllMarks', () => {
        test('should return all marks', async () => {
            const mockMarks = [
                { id: 'mark-1', marks_obtained: 85, max_marks: 100 },
                { id: 'mark-2', marks_obtained: 90, max_marks: 100 }
            ];
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockResolvedValue({
                        data: mockMarks,
                        error: null
                    })
                })
            });
            
            await adminController.getAllMarks(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data).toHaveLength(2);
        });
    });
    
    describe('addMarks', () => {
        test('should add marks successfully', async () => {
            mockReq.body = {
                student_id: 'student-id',
                subject_id: 'subject-id',
                marks_obtained: 85,
                max_marks: 100,
                exam_type: 'midterm'
            };
            
            const newMark = {
                id: 'new-mark-id',
                ...mockReq.body,
                created_by: mockReq.user.id
            };
            
            mockSupabaseClient.from.mockReturnValue({
                insert: jest.fn().mockReturnValue({
                    select: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: newMark,
                            error: null
                        })
                    })
                })
            });
            
            await adminController.addMarks(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('updateMarks', () => {
        test('should update marks successfully', async () => {
            mockReq.params = { id: 'mark-id' };
            mockReq.body = { marks_obtained: 95, max_marks: 100 };
            
            mockSupabaseClient.from.mockReturnValue({
                update: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        select: jest.fn().mockReturnValue({
                            single: jest.fn().mockResolvedValue({
                                data: { id: 'mark-id', marks_obtained: 95 },
                                error: null
                            })
                        })
                    })
                }),
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            await adminController.updateMarks(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('deleteMarks', () => {
        test('should delete marks successfully', async () => {
            mockReq.params = { id: 'mark-id' };
            
            mockSupabaseClient.from.mockReturnValue({
                delete: jest.fn().mockReturnValue({
                    eq: jest.fn().mockResolvedValue({ error: null })
                }),
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            await adminController.deleteMarks(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('Marks deleted');
        });
    });
    
    // ==================== NOTICE MANAGEMENT ====================
    
    describe('getAllNotices', () => {
        test('should return paginated notices', async () => {
            mockReq.query = { page: '1', limit: '10' };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockReturnValue({
                        range: jest.fn().mockResolvedValue({
                            data: [{ id: 'notice-1', title: 'Test' }],
                            error: null,
                            count: 1
                        })
                    })
                })
            });
            
            await adminController.getAllNotices(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.pagination).toBeDefined();
        });
    });
    
    describe('createNotice', () => {
        test('should create notice successfully', async () => {
            mockReq.body = {
                title: 'Test Notice',
                content: 'This is a test notice content',
                type: 'general'
            };
            
            mockSupabaseClient.from.mockReturnValue({
                insert: jest.fn().mockReturnValue({
                    select: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: { id: 'new-notice', ...mockReq.body },
                            error: null
                        })
                    })
                })
            });
            
            await adminController.createNotice(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('updateNotice', () => {
        test('should update notice successfully', async () => {
            mockReq.params = { id: 'notice-id' };
            mockReq.body = { title: 'Updated Title' };
            
            mockSupabaseClient.from.mockReturnValue({
                update: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                        select: jest.fn().mockReturnValue({
                            single: jest.fn().mockResolvedValue({
                                data: { id: 'notice-id', title: 'Updated Title' },
                                error: null
                            })
                        })
                    })
                }),
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            await adminController.updateNotice(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('deleteNotice', () => {
        test('should delete notice successfully', async () => {
            mockReq.params = { id: 'notice-id' };
            
            mockSupabaseClient.from.mockReturnValue({
                delete: jest.fn().mockReturnValue({
                    eq: jest.fn().mockResolvedValue({ error: null })
                }),
                insert: jest.fn().mockResolvedValue({ error: null })
            });
            
            await adminController.deleteNotice(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.message).toContain('Notice deleted');
        });
    });
    
    // ==================== SUBJECT MANAGEMENT ====================
    
    describe('getAllSubjects', () => {
        test('should return all subjects', async () => {
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockResolvedValue({
                        data: [{ id: 'sub-1', name: 'Math' }],
                        error: null
                    })
                })
            });
            
            await adminController.getAllSubjects(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    describe('createSubject', () => {
        test('should create subject successfully', async () => {
            mockReq.body = { name: 'Physics', code: 'PHY101', credits: 4 };
            
            mockSupabaseClient.from.mockReturnValue({
                insert: jest.fn().mockReturnValue({
                    select: jest.fn().mockReturnValue({
                        single: jest.fn().mockResolvedValue({
                            data: { id: 'new-sub', ...mockReq.body },
                            error: null
                        })
                    })
                })
            });
            
            await adminController.createSubject(mockReq, mockRes);
            
            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.jsonData.success).toBe(true);
        });
    });
    
    // ==================== DASHBOARD ====================
    
    describe('getDashboardStats', () => {
        test('should return dashboard statistics', async () => {
            mockSupabaseClient.from.mockImplementation((table) => {
                if (table === 'students' || table === 'notices' || table === 'subjects') {
                    return {
                        select: jest.fn().mockReturnValue({
                            eq: jest.fn().mockResolvedValue({ count: 10 })
                        })
                    };
                }
                if (table === 'audit_logs') {
                    return {
                        select: jest.fn().mockReturnValue({
                            order: jest.fn().mockReturnValue({
                                limit: jest.fn().mockResolvedValue({
                                    data: [],
                                    error: null
                                })
                            })
                        })
                    };
                }
            });
            
            await adminController.getDashboardStats(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.data.stats).toBeDefined();
        });
    });
    
    // ==================== AUDIT LOGS ====================
    
    describe('getAuditLogs', () => {
        test('should return audit logs with pagination', async () => {
            mockReq.query = { page: '1', limit: '50' };
            
            mockSupabaseClient.from.mockReturnValue({
                select: jest.fn().mockReturnValue({
                    order: jest.fn().mockReturnValue({
                        range: jest.fn().mockResolvedValue({
                            data: [{ id: 'log-1', action: 'login' }],
                            error: null,
                            count: 1
                        })
                    })
                })
            });
            
            await adminController.getAuditLogs(mockReq, mockRes);
            
            expect(mockRes.jsonData.success).toBe(true);
            expect(mockRes.jsonData.pagination).toBeDefined();
        });
    });
});
