/**
 * Student Dashboard Module
 * Secure Student Portal
 * 
 * Handles student-specific functionality:
 * - Profile display
 * - View marks (read-only)
 * - View notices
 * - Tab navigation
 * 
 * SECURITY: Students can only view their own data (enforced by RLS)
 */

const StudentDashboard = {
    // ============================================================
    // STATE
    // ============================================================
    currentTab: 'profile',
    studentData: null,
    marksData: null,
    noticesData: null,
    isLoading: false,

    // ============================================================
    // INITIALIZATION
    // ============================================================
    /**
     * Initialize student dashboard
     */
    async init() {
        console.log('Initializing Student Dashboard...');
        
        // Check authentication and authorization
        const user = await Auth.checkAuth(USER_ROLES.STUDENT);
        if (!user) return;

        Utils.showPageLoading();

        try {
            // Setup UI
            this.setupNavigation();
            this.setupLogout();
            this.displayUserInfo();

            // Load initial data
            await this.loadAllData();

            // Show default tab
            this.showTab('profile');

            console.log('✓ Student Dashboard initialized');

        } catch (error) {
            console.error('Dashboard initialization error:', error);
            Utils.showToast('Error loading dashboard', 'error');
        } finally {
            Utils.hideLoading();
        }
    },

    /**
     * Load all student data in parallel
     */
    async loadAllData() {
        try {
            await Promise.all([
                this.loadStudentProfile(),
                this.loadStudentMarks(),
                this.loadNotices()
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

        // Handle browser back/forward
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
        // Update nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.tab === tabName);
        });

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.toggle('active', tab.id === `${tabName}-tab`);
        });

        this.currentTab = tabName;

        // Update URL
        if (pushState) {
            history.pushState({ tab: tabName }, '', `#${tabName}`);
        }

        // Refresh data if needed
        this.refreshTabData(tabName);
    },

    /**
     * Refresh data for specific tab
     * @param {string} tabName
     */
    async refreshTabData(tabName) {
        switch (tabName) {
            case 'profile':
                if (!this.studentData) await this.loadStudentProfile();
                break;
            case 'marks':
                if (!this.marksData) await this.loadStudentMarks();
                break;
            case 'notices':
                await this.loadNotices(); // Always refresh notices
                break;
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
            userNameEl.textContent = sessionStorage.getItem('userName') || 'Student';
        }
        if (userRoleEl) {
            userRoleEl.textContent = 'Student';
        }
    },

    // ============================================================
    // PROFILE
    // ============================================================
    /**
     * Load and display student profile
     */
    async loadStudentProfile() {
        const container = document.getElementById('profile-container');
        if (!container) return;

        container.innerHTML = '<div class="loading-spinner"></div>';

        try {
            const supabaseClient = getSupabaseClient();
            const userId = sessionStorage.getItem('userId');

            // Fetch student profile
            const { data: student, error } = await supabaseClient
                .from('students')
                .select(`
                    id,
                    roll_number,
                    full_name,
                    email,
                    department,
                    year,
                    semester,
                    admission_date,
                    phone,
                    address,
                    date_of_birth,
                    guardian_name,
                    guardian_phone,
                    created_at
                `)
                .eq('user_id', userId)
                .single();

            if (error) throw error;

            if (!student) {
                container.innerHTML = `
                    <div class="empty-state">
                        <p>Profile not found. Please contact an administrator.</p>
                    </div>
                `;
                return;
            }

            this.studentData = student;
            this.renderProfile(student);

        } catch (error) {
            console.error('Error loading profile:', error);
            container.innerHTML = `
                <div class="error-state">
                    <p>Failed to load profile. Please try again.</p>
                    <button onclick="StudentDashboard.loadStudentProfile()" class="btn btn-secondary">
                        Retry
                    </button>
                </div>
            `;
        }
    },

    /**
     * Render student profile
     * @param {Object} student - Student data
     */
    renderProfile(student) {
        const container = document.getElementById('profile-container');
        if (!container) return;

        container.innerHTML = `
            <div class="profile-card">
                <div class="profile-header">
                    <div class="profile-avatar">
                        ${this.getInitials(student.full_name)}
                    </div>
                    <div class="profile-title">
                        <h2>${Utils.sanitizeForDisplay(student.full_name)}</h2>
                        <span class="roll-number">${Utils.sanitizeForDisplay(student.roll_number)}</span>
                    </div>
                </div>
                
                <div class="profile-details">
                    <div class="detail-section">
                        <h3>Academic Information</h3>
                        <div class="detail-grid">
                            <div class="detail-item">
                                <label>Department</label>
                                <span>${Utils.formatDepartment(student.department)}</span>
                            </div>
                            <div class="detail-item">
                                <label>Year</label>
                                <span>${student.year}${this.getOrdinalSuffix(student.year)} Year</span>
                            </div>
                            <div class="detail-item">
                                <label>Semester</label>
                                <span>Semester ${student.semester}</span>
                            </div>
                            <div class="detail-item">
                                <label>Admission Date</label>
                                <span>${Utils.formatDate(student.admission_date)}</span>
                            </div>
                        </div>
                    </div>

                    <div class="detail-section">
                        <h3>Contact Information</h3>
                        <div class="detail-grid">
                            <div class="detail-item">
                                <label>Email</label>
                                <span>${Utils.sanitizeForDisplay(student.email)}</span>
                            </div>
                            <div class="detail-item">
                                <label>Phone</label>
                                <span>${student.phone || 'Not provided'}</span>
                            </div>
                            <div class="detail-item full-width">
                                <label>Address</label>
                                <span>${student.address || 'Not provided'}</span>
                            </div>
                        </div>
                    </div>

                    <div class="detail-section">
                        <h3>Personal Information</h3>
                        <div class="detail-grid">
                            <div class="detail-item">
                                <label>Date of Birth</label>
                                <span>${student.date_of_birth ? Utils.formatDate(student.date_of_birth) : 'Not provided'}</span>
                            </div>
                            <div class="detail-item">
                                <label>Guardian Name</label>
                                <span>${student.guardian_name || 'Not provided'}</span>
                            </div>
                            <div class="detail-item">
                                <label>Guardian Phone</label>
                                <span>${student.guardian_phone || 'Not provided'}</span>
                            </div>
                            <div class="detail-item">
                                <label>Member Since</label>
                                <span>${Utils.formatDate(student.created_at)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    /**
     * Get initials from name
     * @param {string} name
     * @returns {string}
     */
    getInitials(name) {
        if (!name) return '?';
        return name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    },

    /**
     * Get ordinal suffix for number
     * @param {number} n
     * @returns {string}
     */
    getOrdinalSuffix(n) {
        const s = ['th', 'st', 'nd', 'rd'];
        const v = n % 100;
        return s[(v - 20) % 10] || s[v] || s[0];
    },

    // ============================================================
    // MARKS
    // ============================================================
    /**
     * Load and display student marks
     */
    async loadStudentMarks() {
        const container = document.getElementById('marks-container');
        if (!container) return;

        container.innerHTML = '<div class="loading-spinner"></div>';

        try {
            const supabaseClient = getSupabaseClient();
            const userId = sessionStorage.getItem('userId');

            // First get student ID
            const { data: student } = await supabaseClient
                .from('students')
                .select('id')
                .eq('user_id', userId)
                .single();

            if (!student) {
                throw new Error('Student record not found');
            }

            // Fetch marks
            const { data: marks, error } = await supabaseClient
                .from('marks')
                .select(`
                    id,
                    subject,
                    marks,
                    max_marks,
                    semester,
                    exam_type,
                    exam_date,
                    created_at
                `)
                .eq('student_id', student.id)
                .order('semester', { ascending: true })
                .order('exam_date', { ascending: false });

            if (error) throw error;

            this.marksData = marks || [];
            this.renderMarks(marks);

        } catch (error) {
            console.error('Error loading marks:', error);
            container.innerHTML = `
                <div class="error-state">
                    <p>Failed to load marks. Please try again.</p>
                    <button onclick="StudentDashboard.loadStudentMarks()" class="btn btn-secondary">
                        Retry
                    </button>
                </div>
            `;
        }
    },

    /**
     * Render marks table
     * @param {Array} marks - Marks data
     */
    renderMarks(marks) {
        const container = document.getElementById('marks-container');
        if (!container) return;

        if (!marks || marks.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📚</div>
                    <h3>No Marks Available</h3>
                    <p>Your marks will appear here once they are uploaded.</p>
                </div>
            `;
            return;
        }

        // Group by semester
        const bySemester = this.groupBySemester(marks);
        
        // Calculate overall stats
        const stats = this.calculateOverallStats(marks);

        container.innerHTML = `
            <div class="marks-overview">
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-value">${stats.totalSubjects}</div>
                        <div class="stat-label">Subjects</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${stats.averagePercentage.toFixed(1)}%</div>
                        <div class="stat-label">Overall Average</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value ${Utils.getGradeColorClass(stats.overallGrade)}">${stats.overallGrade}</div>
                        <div class="stat-label">Overall Grade</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${Object.keys(bySemester).length}</div>
                        <div class="stat-label">Semesters</div>
                    </div>
                </div>
            </div>

            <div class="semester-tabs">
                ${Object.keys(bySemester).map((sem, i) => `
                    <button class="semester-tab ${i === 0 ? 'active' : ''}" 
                            data-semester="${sem}"
                            onclick="StudentDashboard.showSemester(${sem})">
                        Semester ${sem}
                    </button>
                `).join('')}
            </div>

            <div class="semester-content">
                ${Object.entries(bySemester).map(([sem, semMarks], i) => `
                    <div class="semester-marks ${i === 0 ? 'active' : ''}" id="semester-${sem}">
                        ${this.renderSemesterMarks(sem, semMarks)}
                    </div>
                `).join('')}
            </div>

            <div class="marks-actions">
                <button onclick="StudentDashboard.exportMarks()" class="btn btn-secondary">
                    📥 Export to CSV
                </button>
            </div>
        `;
    },

    /**
     * Render marks for a specific semester
     * @param {number} semester
     * @param {Array} marks
     * @returns {string} HTML string
     */
    renderSemesterMarks(semester, marks) {
        const stats = this.calculateSemesterStats(marks);
        
        return `
            <div class="semester-header">
                <h3>Semester ${semester}</h3>
                <div class="semester-stats">
                    <span>Average: ${stats.average.toFixed(1)}%</span>
                    <span class="${Utils.getGradeColorClass(stats.grade)}">Grade: ${stats.grade}</span>
                </div>
            </div>
            <div class="marks-table-wrapper">
                <table class="marks-table">
                    <thead>
                        <tr>
                            <th>Subject</th>
                            <th>Exam Type</th>
                            <th>Marks</th>
                            <th>Percentage</th>
                            <th>Grade</th>
                            <th>Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${marks.map(mark => {
                            const percentage = Utils.calculatePercentage(mark.marks, mark.max_marks);
                            const grade = Utils.getGrade(percentage);
                            return `
                                <tr>
                                    <td>${Utils.sanitizeForDisplay(mark.subject)}</td>
                                    <td>${Utils.sanitizeForDisplay(mark.exam_type || 'Regular')}</td>
                                    <td>${mark.marks} / ${mark.max_marks}</td>
                                    <td>${percentage.toFixed(1)}%</td>
                                    <td><span class="grade-badge ${Utils.getGradeColorClass(grade)}">${grade}</span></td>
                                    <td>${Utils.formatDate(mark.exam_date)}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    /**
     * Show specific semester
     * @param {number} semester
     */
    showSemester(semester) {
        // Update tabs
        document.querySelectorAll('.semester-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.semester === semester.toString());
        });

        // Update content
        document.querySelectorAll('.semester-marks').forEach(content => {
            content.classList.toggle('active', content.id === `semester-${semester}`);
        });
    },

    /**
     * Group marks by semester
     * @param {Array} marks
     * @returns {Object}
     */
    groupBySemester(marks) {
        return marks.reduce((acc, mark) => {
            const sem = mark.semester || 1;
            if (!acc[sem]) acc[sem] = [];
            acc[sem].push(mark);
            return acc;
        }, {});
    },

    /**
     * Calculate semester statistics
     * @param {Array} marks
     * @returns {Object}
     */
    calculateSemesterStats(marks) {
        if (!marks || marks.length === 0) {
            return { average: 0, grade: 'N/A' };
        }

        const percentages = marks.map(m => Utils.calculatePercentage(m.marks, m.max_marks));
        const average = percentages.reduce((a, b) => a + b, 0) / percentages.length;
        const grade = Utils.getGrade(average);

        return { average, grade };
    },

    /**
     * Calculate overall statistics
     * @param {Array} marks
     * @returns {Object}
     */
    calculateOverallStats(marks) {
        if (!marks || marks.length === 0) {
            return {
                totalSubjects: 0,
                averagePercentage: 0,
                overallGrade: 'N/A'
            };
        }

        const percentages = marks.map(m => Utils.calculatePercentage(m.marks, m.max_marks));
        const averagePercentage = percentages.reduce((a, b) => a + b, 0) / percentages.length;

        return {
            totalSubjects: marks.length,
            averagePercentage,
            overallGrade: Utils.getGrade(averagePercentage)
        };
    },

    /**
     * Export marks to CSV
     */
    exportMarks() {
        if (!this.marksData || this.marksData.length === 0) {
            Utils.showToast('No marks to export', 'warning');
            return;
        }

        const data = this.marksData.map(mark => ({
            Subject: mark.subject,
            'Exam Type': mark.exam_type || 'Regular',
            Marks: mark.marks,
            'Max Marks': mark.max_marks,
            Percentage: Utils.calculatePercentage(mark.marks, mark.max_marks).toFixed(1) + '%',
            Grade: Utils.getGrade(Utils.calculatePercentage(mark.marks, mark.max_marks)),
            Semester: mark.semester,
            Date: Utils.formatDate(mark.exam_date)
        }));

        const studentName = this.studentData?.full_name || 'Student';
        Utils.exportToCSV(data, `${studentName}_Marks.csv`);
        Utils.showToast('Marks exported successfully', 'success');
    },

    // ============================================================
    // NOTICES
    // ============================================================
    /**
     * Load and display notices
     */
    async loadNotices() {
        const container = document.getElementById('notices-container');
        if (!container) return;

        container.innerHTML = '<div class="loading-spinner"></div>';

        try {
            const supabaseClient = getSupabaseClient();

            // Fetch active notices
            const { data: notices, error } = await supabaseClient
                .from('notices')
                .select(`
                    id,
                    title,
                    description,
                    priority,
                    created_at,
                    expires_at,
                    author_name
                `)
                .or('expires_at.is.null,expires_at.gt.' + new Date().toISOString())
                .eq('is_active', true)
                .order('priority', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) throw error;

            this.noticesData = notices || [];
            this.renderNotices(notices);

        } catch (error) {
            console.error('Error loading notices:', error);
            container.innerHTML = `
                <div class="error-state">
                    <p>Failed to load notices. Please try again.</p>
                    <button onclick="StudentDashboard.loadNotices()" class="btn btn-secondary">
                        Retry
                    </button>
                </div>
            `;
        }
    },

    /**
     * Render notices list
     * @param {Array} notices - Notices data
     */
    renderNotices(notices) {
        const container = document.getElementById('notices-container');
        if (!container) return;

        if (!notices || notices.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📋</div>
                    <h3>No Notices</h3>
                    <p>There are no active notices at this time.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="notices-header">
                <h3>Notices & Announcements</h3>
                <span class="notice-count">${notices.length} notice${notices.length !== 1 ? 's' : ''}</span>
            </div>
            <div class="notices-list">
                ${notices.map(notice => this.renderNoticeCard(notice)).join('')}
            </div>
        `;
    },

    /**
     * Render single notice card
     * @param {Object} notice - Notice data
     * @returns {string} HTML string
     */
    renderNoticeCard(notice) {
        const priorityClass = notice.priority === 'high' ? 'high' : 
                              notice.priority === 'medium' ? 'medium' : 'low';
        
        return `
            <div class="notice-card priority-${priorityClass}">
                <div class="notice-header">
                    <h4>${Utils.sanitizeForDisplay(notice.title)}</h4>
                    ${Utils.getPriorityBadge(notice.priority)}
                </div>
                <div class="notice-body">
                    <p>${Utils.sanitizeForDisplay(notice.description)}</p>
                </div>
                <div class="notice-footer">
                    <span class="notice-author">
                        By ${Utils.sanitizeForDisplay(notice.author_name || 'Admin')}
                    </span>
                    <span class="notice-date">
                        ${Utils.getRelativeTime(notice.created_at)}
                    </span>
                </div>
            </div>
        `;
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    StudentDashboard.init();
});

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = StudentDashboard;
}
