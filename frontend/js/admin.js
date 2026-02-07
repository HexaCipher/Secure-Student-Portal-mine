/**
 * Admin Dashboard Module
 * Secure Student Portal
 * 
 * Handles admin-specific functionality:
 * - CRUD operations for students
 * - CRUD operations for marks
 * - CRUD operations for notices
 * - Data viewing and export
 * 
 * SECURITY: Full access controlled by admin role (verified by RLS)
 */

const AdminDashboard = {
    // ============================================================
    // STATE
    // ============================================================
    currentTab: 'overview',
    studentsData: [],
    marksData: [],
    noticesData: [],
    selectedStudent: null,
    isLoading: false,
    filters: {
        department: '',
        year: '',
        semester: '',
        search: ''
    },

    // ============================================================
    // INITIALIZATION
    // ============================================================
    /**
     * Initialize admin dashboard
     */
    async init() {
        console.log('Initializing Admin Dashboard...');
        
        // Check authentication and authorization
        const user = await Auth.checkAuth(USER_ROLES.ADMIN);
        if (!user) return;

        Utils.showPageLoading();

        try {
            // Setup UI
            this.setupNavigation();
            this.setupLogout();
            this.setupModals();
            this.setupFilters();
            this.setupUserFilters();
            this.displayUserInfo();

            // Load initial data
            await this.loadDashboardData();

            // Show default tab
            this.showTab('overview');

            console.log('✓ Admin Dashboard initialized');

        } catch (error) {
            console.error('Dashboard initialization error:', error);
            Utils.showToast('Error loading dashboard', 'error');
        } finally {
            Utils.hideLoading();
        }
    },

    /**
     * Load all dashboard data
     */
    async loadDashboardData() {
        try {
            await Promise.all([
                this.loadStudents(),
                this.loadNotices(),
                this.loadStats()
            ]);
        } catch (error) {
            console.error('Error loading data:', error);
            throw error;
        }
    },

    // ============================================================
    // NAVIGATION
    // ============================================================
    /**
     * Setup tab navigation
     */
    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-link[data-tab]');
        
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const tab = link.dataset.tab;
                this.showTab(tab);
            });
        });

        window.addEventListener('popstate', (e) => {
            if (e.state?.tab) {
                this.showTab(e.state.tab, false);
            }
        });
    },

    /**
     * Show a specific tab
     * @param {string} tabName - Tab to show
     * @param {boolean} pushState - Whether to push to browser history
     */
    showTab(tabName, pushState = true) {
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.tab === tabName);
        });

        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.toggle('active', tab.id === `${tabName}-tab`);
        });

        this.currentTab = tabName;

        // Load users data when switching to users tab
        if (tabName === 'users') {
            this.loadUsers();
        }

        if (pushState) {
            history.pushState({ tab: tabName }, '', `#${tabName}`);
        }
    },

    /**
     * Setup logout functionality
     */
    setupLogout() {
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                const confirmed = await Utils.confirmAction(
                    'Are you sure you want to logout?',
                    'Logout',
                    'Cancel'
                );
                if (confirmed) {
                    await Auth.logout();
                }
            });
        }
    },

    /**
     * Display user info in header
     */
    displayUserInfo() {
        const userNameEl = document.getElementById('user-name');
        const userRoleEl = document.getElementById('user-role');
        
        if (userNameEl) {
            userNameEl.textContent = sessionStorage.getItem('userName') || 'Admin';
        }
        if (userRoleEl) {
            userRoleEl.textContent = 'Administrator';
        }
    },

    // ============================================================
    // OVERVIEW / STATS
    // ============================================================
    /**
     * Load dashboard statistics
     */
    async loadStats() {
        try {
            const supabaseClient = getSupabaseClient();

            // Get counts in parallel
            const [studentsRes, noticesRes] = await Promise.all([
                supabaseClient.from('students').select('id, department', { count: 'exact' }),
                supabaseClient.from('notices').select('id', { count: 'exact' }).eq('is_active', true)
            ]);

            const stats = {
                totalStudents: studentsRes.count || 0,
                activeNotices: noticesRes.count || 0,
                departments: [...new Set((studentsRes.data || []).map(s => s.department))].length
            };

            this.renderStats(stats);

        } catch (error) {
            console.error('Error loading stats:', error);
        }
    },

    /**
     * Render dashboard statistics
     * @param {Object} stats
     */
    renderStats(stats) {
        const container = document.getElementById('stats-container');
        if (!container) return;

        container.innerHTML = `
            <div class="stat-card">
                <div class="stat-icon">👥</div>
                <div class="stat-value">${Utils.formatNumber(stats.totalStudents)}</div>
                <div class="stat-label">Total Students</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">🏢</div>
                <div class="stat-value">${stats.departments}</div>
                <div class="stat-label">Departments</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">📋</div>
                <div class="stat-value">${stats.activeNotices}</div>
                <div class="stat-label">Active Notices</div>
            </div>
        `;
    },

    // ============================================================
    // STUDENTS CRUD
    // ============================================================
    /**
     * Load students list
     */
    async loadStudents() {
        const container = document.getElementById('students-table-container');
        if (container) {
            container.innerHTML = '<div class="loading-spinner"></div>';
        }

        try {
            const supabaseClient = getSupabaseClient();

            let query = supabaseClient
                .from('students')
                .select(`
                    id,
                    user_id,
                    roll_number,
                    full_name,
                    email,
                    department,
                    year,
                    semester,
                    phone,
                    created_at
                `)
                .order('created_at', { ascending: false });

            // Apply filters
            if (this.filters.department) {
                query = query.eq('department', this.filters.department);
            }
            if (this.filters.year) {
                query = query.eq('year', parseInt(this.filters.year));
            }
            if (this.filters.semester) {
                query = query.eq('semester', parseInt(this.filters.semester));
            }
            if (this.filters.search) {
                query = query.or(`full_name.ilike.%${this.filters.search}%,roll_number.ilike.%${this.filters.search}%,email.ilike.%${this.filters.search}%`);
            }

            const { data: students, error } = await query;

            if (error) throw error;

            this.studentsData = students || [];
            this.renderStudentsTable(students);

        } catch (error) {
            console.error('Error loading students:', error);
            if (container) {
                container.innerHTML = `
                    <div class="error-state">
                        <p>Failed to load students. Please try again.</p>
                        <button onclick="AdminDashboard.loadStudents()" class="btn btn-secondary">Retry</button>
                    </div>
                `;
            }
        }
    },

    /**
     * Render students table
     * @param {Array} students
     */
    renderStudentsTable(students) {
        const container = document.getElementById('students-table-container');
        if (!container) return;

        if (!students || students.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">👥</div>
                    <h3>No Students Found</h3>
                    <p>No students match your current filters.</p>
                    <button onclick="AdminDashboard.showAddStudentModal()" class="btn btn-primary">
                        Add First Student
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Roll Number</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Department</th>
                            <th>Year</th>
                            <th>Sem</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${students.map(student => `
                            <tr data-id="${student.id}">
                                <td>${Utils.sanitizeForDisplay(student.roll_number)}</td>
                                <td>${Utils.sanitizeForDisplay(student.full_name)}</td>
                                <td>${Utils.sanitizeForDisplay(student.email)}</td>
                                <td>${Utils.formatDepartment(student.department)}</td>
                                <td>${student.year}</td>
                                <td>${student.semester}</td>
                                <td class="actions-cell">
                                    <button class="btn btn-sm btn-secondary" 
                                            onclick="AdminDashboard.viewStudent('${student.id}')"
                                            title="View Details">
                                        👁️
                                    </button>
                                    <button class="btn btn-sm btn-primary" 
                                            onclick="AdminDashboard.showEditStudentModal('${student.id}')"
                                            title="Edit">
                                        ✏️
                                    </button>
                                    <button class="btn btn-sm btn-info" 
                                            onclick="AdminDashboard.showStudentMarks('${student.id}')"
                                            title="View Marks">
                                        📊
                                    </button>
                                    <button class="btn btn-sm btn-danger" 
                                            onclick="AdminDashboard.deleteStudent('${student.id}')"
                                            title="Delete">
                                        🗑️
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            <div class="table-footer">
                <span>Showing ${students.length} student${students.length !== 1 ? 's' : ''}</span>
                <button onclick="AdminDashboard.exportStudents()" class="btn btn-secondary btn-sm">
                    📥 Export CSV
                </button>
            </div>
        `;
    },

    /**
     * Show add student modal
     */
    showAddStudentModal() {
        const modal = document.getElementById('student-modal');
        const form = document.getElementById('student-form');
        const title = document.getElementById('modal-title');
        
        if (form) form.reset();
        if (title) title.textContent = 'Add New Student';
        
        document.getElementById('student-id').value = '';
        
        this.showModal('student-modal');
    },

    /**
     * Show edit student modal
     * @param {string} studentId
     */
    async showEditStudentModal(studentId) {
        const student = this.studentsData.find(s => s.id === studentId);
        if (!student) {
            Utils.showToast('Student not found', 'error');
            return;
        }

        document.getElementById('modal-title').textContent = 'Edit Student';
        document.getElementById('student-id').value = student.id;
        document.getElementById('student-roll').value = student.roll_number;
        document.getElementById('student-name').value = student.full_name;
        document.getElementById('student-email').value = student.email;
        document.getElementById('student-department').value = student.department;
        document.getElementById('student-year').value = student.year;
        document.getElementById('student-semester').value = student.semester;
        document.getElementById('student-phone').value = student.phone || '';

        this.showModal('student-modal');
    },

    /**
     * Save student (create or update)
     * @param {Event} event
     */
    async saveStudent(event) {
        if (event) event.preventDefault();

        const studentId = document.getElementById('student-id').value;
        const isEdit = !!studentId;

        // Gather form data
        const formData = {
            roll_number: document.getElementById('student-roll').value.trim(),
            full_name: document.getElementById('student-name').value.trim(),
            email: document.getElementById('student-email').value.trim().toLowerCase(),
            department: document.getElementById('student-department').value,
            year: parseInt(document.getElementById('student-year').value),
            semester: parseInt(document.getElementById('student-semester').value),
            phone: document.getElementById('student-phone').value.trim() || null
        };

        // Validate
        const errors = Validation.validateFormData(formData, [
            { field: 'roll_number', validator: 'validateRollNumber' },
            { field: 'full_name', validator: 'validateName' },
            { field: 'email', validator: 'validateEmail' },
            { field: 'department', validator: 'validateDepartment' },
            { field: 'year', validator: 'validateYear' },
            { field: 'semester', validator: 'validateSemester' }
        ]);

        if (Object.keys(errors).length > 0) {
            const firstError = Object.values(errors)[0];
            Utils.showToast(firstError, 'error');
            return;
        }

        const saveBtn = document.getElementById('save-student-btn');
        Utils.showLoading(saveBtn, 'Saving...');

        try {
            // Use backend API for creating users (requires service_role key)
            if (APP_CONFIG.USE_BACKEND) {
                if (isEdit) {
                    // Update existing student via API
                    const response = await API.put(`/admin/students/${studentId}`, formData);
                    if (!response.success) throw new Error(response.message || 'Update failed');
                    Utils.showToast('Student updated successfully', 'success');
                } else {
                    // Create new student via API (backend has service_role key)
                    const response = await API.post('/admin/students', formData);
                    if (!response.success) throw new Error(response.message || 'Creation failed');
                    Utils.showToast('Student created successfully', 'success');
                }
            } else {
                // Direct Supabase mode (limited - can't create auth users)
                const supabaseClient = getSupabaseClient();
                
                if (isEdit) {
                    // Update existing student
                    const { error } = await supabaseClient
                        .from('students')
                        .update(formData)
                        .eq('id', studentId);

                    if (error) throw error;
                    Utils.showToast('Student updated successfully', 'success');
                } else {
                    // Cannot create users without service_role key
                    throw new Error('Creating students requires backend server. Please start the backend server and set USE_BACKEND: true in config.js');
                }
            }

            this.closeModal('student-modal');
            await this.loadStudents();

        } catch (error) {
            console.error('Save student error:', error);
            Utils.showToast(Utils.handleApiError(error), 'error');
        } finally {
            Utils.hideLoading(saveBtn);
        }
    },

    /**
     * Delete a student
     * @param {string} studentId
     */
    async deleteStudent(studentId) {
        const student = this.studentsData.find(s => s.id === studentId);
        if (!student) return;

        const confirmed = await Utils.confirmAction(
            `Are you sure you want to delete ${student.full_name}? This will also delete all their marks and cannot be undone.`,
            'Delete',
            'Cancel'
        );

        if (!confirmed) return;

        try {
            const supabaseClient = getSupabaseClient();

            // Delete marks first (if not cascaded)
            await supabaseClient.from('marks').delete().eq('student_id', studentId);

            // Delete student
            const { error } = await supabaseClient
                .from('students')
                .delete()
                .eq('id', studentId);

            if (error) throw error;

            await Auth.logAuditEvent('delete_student', 'students', studentId, { name: student.full_name });
            Utils.showToast('Student deleted successfully', 'success');

            await this.loadStudents();

        } catch (error) {
            console.error('Delete student error:', error);
            Utils.showToast(Utils.handleApiError(error), 'error');
        }
    },

    /**
     * View student details
     * @param {string} studentId
     */
    viewStudent(studentId) {
        const student = this.studentsData.find(s => s.id === studentId);
        if (!student) return;

        const content = document.getElementById('view-modal-content');
        content.innerHTML = `
            <div class="detail-grid">
                <div class="detail-item">
                    <label>Roll Number</label>
                    <span>${Utils.sanitizeForDisplay(student.roll_number)}</span>
                </div>
                <div class="detail-item">
                    <label>Full Name</label>
                    <span>${Utils.sanitizeForDisplay(student.full_name)}</span>
                </div>
                <div class="detail-item">
                    <label>Email</label>
                    <span>${Utils.sanitizeForDisplay(student.email)}</span>
                </div>
                <div class="detail-item">
                    <label>Department</label>
                    <span>${Utils.formatDepartment(student.department)}</span>
                </div>
                <div class="detail-item">
                    <label>Year</label>
                    <span>Year ${student.year}</span>
                </div>
                <div class="detail-item">
                    <label>Semester</label>
                    <span>Semester ${student.semester}</span>
                </div>
                <div class="detail-item">
                    <label>Phone</label>
                    <span>${student.phone || 'Not provided'}</span>
                </div>
                <div class="detail-item">
                    <label>Created</label>
                    <span>${Utils.formatDateTime(student.created_at)}</span>
                </div>
            </div>
        `;

        document.getElementById('view-modal-title').textContent = 'Student Details';
        this.showModal('view-modal');
    },

    /**
     * Generate temporary password
     * @returns {string}
     */
    generateTempPassword() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
        let password = '';
        for (let i = 0; i < 12; i++) {
            password += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return password;
    },

    /**
     * Export students to CSV
     */
    exportStudents() {
        if (!this.studentsData || this.studentsData.length === 0) {
            Utils.showToast('No students to export', 'warning');
            return;
        }

        const data = this.studentsData.map(s => ({
            'Roll Number': s.roll_number,
            'Name': s.full_name,
            'Email': s.email,
            'Department': Utils.formatDepartment(s.department),
            'Year': s.year,
            'Semester': s.semester,
            'Phone': s.phone || '',
            'Created': Utils.formatDate(s.created_at)
        }));

        Utils.exportToCSV(data, 'Students.csv');
        Utils.showToast('Students exported successfully', 'success');
    },

    // ============================================================
    // MARKS CRUD
    // ============================================================
    /**
     * Show student marks
     * @param {string} studentId
     */
    async showStudentMarks(studentId) {
        const student = this.studentsData.find(s => s.id === studentId);
        if (!student) return;

        this.selectedStudent = student;
        
        const content = document.getElementById('marks-modal-content');
        content.innerHTML = '<div class="loading-spinner"></div>';
        
        document.getElementById('marks-modal-title').textContent = `Marks - ${student.full_name}`;
        this.showModal('marks-modal');

        try {
            const supabaseClient = getSupabaseClient();

            const { data: marks, error } = await supabaseClient
                .from('marks')
                .select('*')
                .eq('student_id', studentId)
                .order('semester')
                .order('exam_date', { ascending: false });

            if (error) throw error;

            this.renderStudentMarksModal(marks || [], student);

        } catch (error) {
            console.error('Error loading marks:', error);
            content.innerHTML = `
                <div class="error-state">
                    <p>Failed to load marks.</p>
                    <button onclick="AdminDashboard.showStudentMarks('${studentId}')" class="btn btn-secondary">
                        Retry
                    </button>
                </div>
            `;
        }
    },

    /**
     * Render marks in modal
     * @param {Array} marks
     * @param {Object} student
     */
    renderStudentMarksModal(marks, student) {
        const content = document.getElementById('marks-modal-content');

        content.innerHTML = `
            <div class="marks-actions-top">
                <button onclick="AdminDashboard.showAddMarkModal('${student.id}')" class="btn btn-primary">
                    + Add Mark
                </button>
            </div>
            ${marks.length === 0 ? `
                <div class="empty-state">
                    <p>No marks recorded for this student.</p>
                </div>
            ` : `
                <div class="table-wrapper">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Subject</th>
                                <th>Marks</th>
                                <th>Type</th>
                                <th>Sem</th>
                                <th>Date</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${marks.map(mark => `
                                <tr>
                                    <td>${Utils.sanitizeForDisplay(mark.subject)}</td>
                                    <td>${mark.marks}/${mark.max_marks}</td>
                                    <td>${Utils.sanitizeForDisplay(mark.exam_type || 'Regular')}</td>
                                    <td>${mark.semester}</td>
                                    <td>${Utils.formatDate(mark.exam_date)}</td>
                                    <td class="actions-cell">
                                        <button class="btn btn-sm btn-primary" 
                                                onclick="AdminDashboard.showEditMarkModal('${mark.id}', '${student.id}')">
                                            ✏️
                                        </button>
                                        <button class="btn btn-sm btn-danger" 
                                                onclick="AdminDashboard.deleteMark('${mark.id}', '${student.id}')">
                                            🗑️
                                        </button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `}
        `;
    },

    /**
     * Show add mark modal
     * @param {string} studentId
     */
    showAddMarkModal(studentId) {
        const form = document.getElementById('mark-form');
        if (form) form.reset();
        
        document.getElementById('mark-modal-title').textContent = 'Add Mark';
        document.getElementById('mark-id').value = '';
        document.getElementById('mark-student-id').value = studentId;
        document.getElementById('mark-semester').value = this.selectedStudent?.semester || 1;
        
        this.closeModal('marks-modal');
        this.showModal('mark-modal');
    },

    /**
     * Show edit mark modal
     * @param {string} markId
     * @param {string} studentId
     */
    async showEditMarkModal(markId, studentId) {
        try {
            const supabaseClient = getSupabaseClient();
            
            const { data: mark, error } = await supabaseClient
                .from('marks')
                .select('*')
                .eq('id', markId)
                .single();

            if (error) throw error;

            document.getElementById('mark-modal-title').textContent = 'Edit Mark';
            document.getElementById('mark-id').value = mark.id;
            document.getElementById('mark-student-id').value = studentId;
            document.getElementById('mark-subject').value = mark.subject;
            document.getElementById('mark-marks').value = mark.marks;
            document.getElementById('mark-max-marks').value = mark.max_marks;
            document.getElementById('mark-exam-type').value = mark.exam_type || 'regular';
            document.getElementById('mark-semester').value = mark.semester;
            document.getElementById('mark-date').value = mark.exam_date || '';

            this.closeModal('marks-modal');
            this.showModal('mark-modal');

        } catch (error) {
            console.error('Error loading mark:', error);
            Utils.showToast('Failed to load mark details', 'error');
        }
    },

    /**
     * Save mark (create or update)
     * @param {Event} event
     */
    async saveMark(event) {
        if (event) event.preventDefault();

        const markId = document.getElementById('mark-id').value;
        const studentId = document.getElementById('mark-student-id').value;
        const isEdit = !!markId;

        const formData = {
            student_id: studentId,
            subject: document.getElementById('mark-subject').value.trim(),
            marks: parseInt(document.getElementById('mark-marks').value),
            max_marks: parseInt(document.getElementById('mark-max-marks').value),
            exam_type: document.getElementById('mark-exam-type').value,
            semester: parseInt(document.getElementById('mark-semester').value),
            exam_date: document.getElementById('mark-date').value || null
        };

        // Validate
        const subjectValidation = Validation.validateSubject(formData.subject);
        if (!subjectValidation.valid) {
            Utils.showToast(subjectValidation.error, 'error');
            return;
        }

        const marksValidation = Validation.validateMarks(formData.marks);
        if (!marksValidation.valid) {
            Utils.showToast(marksValidation.error, 'error');
            return;
        }

        if (formData.marks > formData.max_marks) {
            Utils.showToast('Marks cannot exceed maximum marks', 'error');
            return;
        }

        const saveBtn = document.getElementById('save-mark-btn');
        Utils.showLoading(saveBtn, 'Saving...');

        try {
            const supabaseClient = getSupabaseClient();

            if (isEdit) {
                const { error } = await supabaseClient
                    .from('marks')
                    .update(formData)
                    .eq('id', markId);

                if (error) throw error;

                await Auth.logAuditEvent('update_mark', 'marks', markId, formData);
                Utils.showToast('Mark updated successfully', 'success');
            } else {
                const { data: newMark, error } = await supabaseClient
                    .from('marks')
                    .insert(formData)
                    .select()
                    .single();

                if (error) throw error;

                await Auth.logAuditEvent('create_mark', 'marks', newMark.id, formData);
                Utils.showToast('Mark added successfully', 'success');
            }

            this.closeModal('mark-modal');
            this.showStudentMarks(studentId);

        } catch (error) {
            console.error('Save mark error:', error);
            Utils.showToast(Utils.handleApiError(error), 'error');
        } finally {
            Utils.hideLoading(saveBtn);
        }
    },

    /**
     * Delete a mark
     * @param {string} markId
     * @param {string} studentId
     */
    async deleteMark(markId, studentId) {
        const confirmed = await Utils.confirmAction(
            'Are you sure you want to delete this mark? This cannot be undone.',
            'Delete',
            'Cancel'
        );

        if (!confirmed) return;

        try {
            const supabaseClient = getSupabaseClient();

            const { error } = await supabaseClient
                .from('marks')
                .delete()
                .eq('id', markId);

            if (error) throw error;

            await Auth.logAuditEvent('delete_mark', 'marks', markId, null);
            Utils.showToast('Mark deleted successfully', 'success');

            this.showStudentMarks(studentId);

        } catch (error) {
            console.error('Delete mark error:', error);
            Utils.showToast(Utils.handleApiError(error), 'error');
        }
    },

    // ============================================================
    // NOTICES CRUD
    // ============================================================
    /**
     * Load notices
     */
    async loadNotices() {
        const container = document.getElementById('notices-table-container');
        if (container) {
            container.innerHTML = '<div class="loading-spinner"></div>';
        }

        try {
            const supabaseClient = getSupabaseClient();

            const { data: notices, error } = await supabaseClient
                .from('notices')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            this.noticesData = notices || [];
            this.renderNoticesTable(notices);

        } catch (error) {
            console.error('Error loading notices:', error);
            if (container) {
                container.innerHTML = `
                    <div class="error-state">
                        <p>Failed to load notices.</p>
                        <button onclick="AdminDashboard.loadNotices()" class="btn btn-secondary">Retry</button>
                    </div>
                `;
            }
        }
    },

    /**
     * Render notices table
     * @param {Array} notices
     */
    renderNoticesTable(notices) {
        const container = document.getElementById('notices-table-container');
        if (!container) return;

        if (!notices || notices.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📋</div>
                    <h3>No Notices</h3>
                    <p>Create your first notice to inform students.</p>
                    <button onclick="AdminDashboard.showAddNoticeModal()" class="btn btn-primary">
                        Create Notice
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Title</th>
                            <th>Priority</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th>Expires</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${notices.map(notice => `
                            <tr>
                                <td>${Utils.truncateText(Utils.sanitizeForDisplay(notice.title), 40)}</td>
                                <td>${Utils.getPriorityBadge(notice.priority)}</td>
                                <td>${Utils.getStatusBadge(notice.is_active ? 'active' : 'inactive')}</td>
                                <td>${Utils.formatDate(notice.created_at)}</td>
                                <td>${notice.expires_at ? Utils.formatDate(notice.expires_at) : 'Never'}</td>
                                <td class="actions-cell">
                                    <button class="btn btn-sm btn-primary" 
                                            onclick="AdminDashboard.showEditNoticeModal('${notice.id}')">
                                        ✏️
                                    </button>
                                    <button class="btn btn-sm btn-${notice.is_active ? 'warning' : 'success'}" 
                                            onclick="AdminDashboard.toggleNotice('${notice.id}', ${!notice.is_active})">
                                        ${notice.is_active ? '🔕' : '🔔'}
                                    </button>
                                    <button class="btn btn-sm btn-danger" 
                                            onclick="AdminDashboard.deleteNotice('${notice.id}')">
                                        🗑️
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    /**
     * Show add notice modal
     */
    showAddNoticeModal() {
        const form = document.getElementById('notice-form');
        if (form) form.reset();
        
        document.getElementById('notice-modal-title').textContent = 'Create Notice';
        document.getElementById('notice-id').value = '';
        document.getElementById('notice-active').checked = true;
        
        this.showModal('notice-modal');
    },

    /**
     * Show edit notice modal
     * @param {string} noticeId
     */
    showEditNoticeModal(noticeId) {
        const notice = this.noticesData.find(n => n.id === noticeId);
        if (!notice) return;

        document.getElementById('notice-modal-title').textContent = 'Edit Notice';
        document.getElementById('notice-id').value = notice.id;
        document.getElementById('notice-title').value = notice.title;
        document.getElementById('notice-description').value = notice.description;
        document.getElementById('notice-priority').value = notice.priority;
        document.getElementById('notice-expires').value = notice.expires_at ? notice.expires_at.split('T')[0] : '';
        document.getElementById('notice-active').checked = notice.is_active;

        this.showModal('notice-modal');
    },

    /**
     * Save notice (create or update)
     * @param {Event} event
     */
    async saveNotice(event) {
        if (event) event.preventDefault();

        const noticeId = document.getElementById('notice-id').value;
        const isEdit = !!noticeId;

        const formData = {
            title: document.getElementById('notice-title').value.trim(),
            description: document.getElementById('notice-description').value.trim(),
            priority: document.getElementById('notice-priority').value,
            expires_at: document.getElementById('notice-expires').value || null,
            is_active: document.getElementById('notice-active').checked,
            author_name: sessionStorage.getItem('userName') || 'Admin'
        };

        // Validate
        const titleValidation = Validation.validateNoticeTitle(formData.title);
        if (!titleValidation.valid) {
            Utils.showToast(titleValidation.error, 'error');
            return;
        }

        const descValidation = Validation.validateNoticeDescription(formData.description);
        if (!descValidation.valid) {
            Utils.showToast(descValidation.error, 'error');
            return;
        }

        const saveBtn = document.getElementById('save-notice-btn');
        Utils.showLoading(saveBtn, 'Saving...');

        try {
            const supabaseClient = getSupabaseClient();

            if (isEdit) {
                const { error } = await supabaseClient
                    .from('notices')
                    .update(formData)
                    .eq('id', noticeId);

                if (error) throw error;

                await Auth.logAuditEvent('update_notice', 'notices', noticeId, formData);
                Utils.showToast('Notice updated successfully', 'success');
            } else {
                const { data: newNotice, error } = await supabaseClient
                    .from('notices')
                    .insert(formData)
                    .select()
                    .single();

                if (error) throw error;

                await Auth.logAuditEvent('create_notice', 'notices', newNotice.id, formData);
                Utils.showToast('Notice created successfully', 'success');
            }

            this.closeModal('notice-modal');
            await this.loadNotices();
            await this.loadStats();

        } catch (error) {
            console.error('Save notice error:', error);
            Utils.showToast(Utils.handleApiError(error), 'error');
        } finally {
            Utils.hideLoading(saveBtn);
        }
    },

    /**
     * Toggle notice active status
     * @param {string} noticeId
     * @param {boolean} isActive
     */
    async toggleNotice(noticeId, isActive) {
        try {
            const supabaseClient = getSupabaseClient();

            const { error } = await supabaseClient
                .from('notices')
                .update({ is_active: isActive })
                .eq('id', noticeId);

            if (error) throw error;

            Utils.showToast(`Notice ${isActive ? 'activated' : 'deactivated'}`, 'success');
            await this.loadNotices();

        } catch (error) {
            console.error('Toggle notice error:', error);
            Utils.showToast('Failed to update notice', 'error');
        }
    },

    /**
     * Delete a notice
     * @param {string} noticeId
     */
    async deleteNotice(noticeId) {
        const confirmed = await Utils.confirmAction(
            'Are you sure you want to delete this notice?',
            'Delete',
            'Cancel'
        );

        if (!confirmed) return;

        try {
            const supabaseClient = getSupabaseClient();

            const { error } = await supabaseClient
                .from('notices')
                .delete()
                .eq('id', noticeId);

            if (error) throw error;

            await Auth.logAuditEvent('delete_notice', 'notices', noticeId, null);
            Utils.showToast('Notice deleted successfully', 'success');

            await this.loadNotices();
            await this.loadStats();

        } catch (error) {
            console.error('Delete notice error:', error);
            Utils.showToast(Utils.handleApiError(error), 'error');
        }
    },

    // ============================================================
    // FILTERS
    // ============================================================
    /**
     * Setup filter handlers
     */
    setupFilters() {
        // Department filter
        const deptFilter = document.getElementById('filter-department');
        if (deptFilter) {
            deptFilter.addEventListener('change', () => {
                this.filters.department = deptFilter.value;
                this.loadStudents();
            });
        }

        // Year filter
        const yearFilter = document.getElementById('filter-year');
        if (yearFilter) {
            yearFilter.addEventListener('change', () => {
                this.filters.year = yearFilter.value;
                this.loadStudents();
            });
        }

        // Semester filter
        const semFilter = document.getElementById('filter-semester');
        if (semFilter) {
            semFilter.addEventListener('change', () => {
                this.filters.semester = semFilter.value;
                this.loadStudents();
            });
        }

        // Search filter
        const searchInput = document.getElementById('search-students');
        if (searchInput) {
            const debouncedSearch = Utils.debounce((value) => {
                this.filters.search = value;
                this.loadStudents();
            }, 300);

            searchInput.addEventListener('input', (e) => {
                debouncedSearch(e.target.value);
            });
        }
    },

    /**
     * Clear all filters
     */
    clearFilters() {
        this.filters = {
            department: '',
            year: '',
            semester: '',
            search: ''
        };

        document.getElementById('filter-department').value = '';
        document.getElementById('filter-year').value = '';
        document.getElementById('filter-semester').value = '';
        document.getElementById('search-students').value = '';

        this.loadStudents();
    },

    // ============================================================
    // MODALS
    // ============================================================
    /**
     * Setup modal event handlers
     */
    setupModals() {
        // Close buttons
        document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) this.closeModal(modal.id);
            });
        });

        // Close on backdrop click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal(modal.id);
                }
            });
        });

        // Close on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const openModal = document.querySelector('.modal.active');
                if (openModal) this.closeModal(openModal.id);
            }
        });

        // Form submissions
        document.getElementById('student-form')?.addEventListener('submit', (e) => this.saveStudent(e));
        document.getElementById('mark-form')?.addEventListener('submit', (e) => this.saveMark(e));
        document.getElementById('notice-form')?.addEventListener('submit', (e) => this.saveNotice(e));
    },

    /**
     * Show a modal
     * @param {string} modalId
     */
    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            
            // Focus first input
            setTimeout(() => {
                const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea');
                if (firstInput) firstInput.focus();
            }, 100);
        }
    },

    /**
     * Close a modal
     * @param {string} modalId
     */
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    },

    // ============================================================
    // USER ROLE MANAGEMENT
    // ============================================================
    
    usersData: [],
    userFilters: {
        role: '',
        search: ''
    },

    /**
     * Load all users from profiles table
     */
    async loadUsers() {
        const container = document.getElementById('users-table-container');
        if (!container) return;

        container.innerHTML = '<div class="loading-spinner"></div>';

        try {
            const supabaseClient = getSupabaseClient();
            
            let query = supabaseClient
                .from('profiles')
                .select('id, email, full_name, role, created_at')
                .order('created_at', { ascending: false });

            // Apply role filter
            if (this.userFilters.role) {
                query = query.eq('role', this.userFilters.role);
            }

            // Apply search filter
            if (this.userFilters.search) {
                query = query.ilike('email', `%${this.userFilters.search}%`);
            }

            const { data, error } = await query;

            if (error) throw error;

            this.usersData = data || [];
            this.renderUsersTable();

        } catch (error) {
            console.error('Error loading users:', error);
            container.innerHTML = `
                <div class="error-state">
                    <p>Failed to load users</p>
                    <button class="btn btn-primary" onclick="AdminDashboard.loadUsers()">Retry</button>
                </div>
            `;
        }
    },

    /**
     * Render users table
     */
    renderUsersTable() {
        const container = document.getElementById('users-table-container');
        if (!container) return;

        if (this.usersData.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No users found</p>
                </div>
            `;
            return;
        }

        const currentUserId = sessionStorage.getItem('userId');

        let html = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Full Name</th>
                        <th>Email</th>
                        <th>Current Role</th>
                        <th>Registered On</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
        `;

        this.usersData.forEach(user => {
            const isCurrentUser = user.id === currentUserId;
            const roleClass = user.role === 'admin' ? 'badge-admin' : 'badge-student';
            const roleLabel = user.role === 'admin' ? 'Admin' : 'Student';
            const registeredDate = Utils.formatDate ? Utils.formatDate(user.created_at) : new Date(user.created_at).toLocaleDateString();

            html += `
                <tr>
                    <td>${Utils.escapeHtml ? Utils.escapeHtml(user.full_name) : user.full_name}</td>
                    <td>${Utils.escapeHtml ? Utils.escapeHtml(user.email) : user.email}</td>
                    <td><span class="badge ${roleClass}">${roleLabel}</span></td>
                    <td>${registeredDate}</td>
                    <td class="actions-cell">
                        ${isCurrentUser ? 
                            '<span class="text-muted">(You)</span>' : 
                            `<select class="role-select" onchange="AdminDashboard.changeUserRole('${user.id}', this.value)" ${isCurrentUser ? 'disabled' : ''}>
                                <option value="student" ${user.role === 'student' ? 'selected' : ''}>Student</option>
                                <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                            </select>`
                        }
                    </td>
                </tr>
            `;
        });

        html += `
                </tbody>
            </table>
        `;

        container.innerHTML = html;
    },

    /**
     * Change user role
     * @param {string} userId - User ID
     * @param {string} newRole - New role ('student' or 'admin')
     */
    async changeUserRole(userId, newRole) {
        if (!['student', 'admin'].includes(newRole)) {
            Utils.showToast('Invalid role', 'error');
            return;
        }

        // Confirm action
        const user = this.usersData.find(u => u.id === userId);
        if (!user) return;

        const confirmed = await Utils.showConfirm(
            `Change ${user.email}'s role to ${newRole.toUpperCase()}?`
        );

        if (!confirmed) {
            // Reset the select to previous value
            this.renderUsersTable();
            return;
        }

        try {
            const supabaseClient = getSupabaseClient();

            const { error } = await supabaseClient
                .from('profiles')
                .update({ role: newRole })
                .eq('id', userId);

            if (error) throw error;

            // Update local data
            const userIndex = this.usersData.findIndex(u => u.id === userId);
            if (userIndex !== -1) {
                this.usersData[userIndex].role = newRole;
            }

            // Log the action
            await Auth.logAuditEvent('role_change', 'profiles', userId, {
                email: user.email,
                old_role: user.role,
                new_role: newRole
            });

            Utils.showToast(`User role changed to ${newRole}`, 'success');
            this.renderUsersTable();

        } catch (error) {
            console.error('Error changing role:', error);
            Utils.showToast('Failed to change role', 'error');
            this.renderUsersTable();
        }
    },

    /**
     * Setup user filters
     */
    setupUserFilters() {
        // Search filter
        const searchInput = document.getElementById('search-users');
        if (searchInput) {
            let debounceTimer;
            searchInput.addEventListener('input', (e) => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    this.userFilters.search = e.target.value.trim();
                    this.loadUsers();
                }, 300);
            });
        }

        // Role filter
        const roleFilter = document.getElementById('filter-role');
        if (roleFilter) {
            roleFilter.addEventListener('change', (e) => {
                this.userFilters.role = e.target.value;
                this.loadUsers();
            });
        }
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    AdminDashboard.init();
});

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdminDashboard;
}
