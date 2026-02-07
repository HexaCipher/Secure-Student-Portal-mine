/**
 * API Service Module
 * Secure Student Portal
 * 
 * Handles all communication with the backend server
 * This adds an extra layer of security with server-side validation
 */

const API = {
    // Backend server URL
    BASE_URL: 'http://localhost:3000/api',
    
    // Store the auth token
    authToken: null,

    // ============================================================
    // CONFIGURATION
    // ============================================================

    /**
     * Set the authentication token
     * @param {string} token - JWT token from Supabase
     */
    setAuthToken(token) {
        this.authToken = token;
    },

    /**
     * Get headers for API requests
     * @returns {Object} Headers object
     */
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (this.authToken) {
            headers['Authorization'] = `Bearer ${this.authToken}`;
        }
        
        return headers;
    },

    // ============================================================
    // HTTP METHODS
    // ============================================================

    /**
     * Make a GET request
     * @param {string} endpoint - API endpoint
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} Response data
     */
    async get(endpoint, params = {}) {
        const url = new URL(`${this.BASE_URL}${endpoint}`);
        Object.keys(params).forEach(key => {
            if (params[key] !== undefined && params[key] !== '') {
                url.searchParams.append(key, params[key]);
            }
        });
        
        const response = await fetch(url.toString(), {
            method: 'GET',
            headers: this.getHeaders(),
            credentials: 'include'
        });
        
        return this.handleResponse(response);
    },

    /**
     * Make a POST request
     * @param {string} endpoint - API endpoint
     * @param {Object} data - Request body
     * @returns {Promise<Object>} Response data
     */
    async post(endpoint, data = {}) {
        const response = await fetch(`${this.BASE_URL}${endpoint}`, {
            method: 'POST',
            headers: this.getHeaders(),
            credentials: 'include',
            body: JSON.stringify(data)
        });
        
        return this.handleResponse(response);
    },

    /**
     * Make a PUT request
     * @param {string} endpoint - API endpoint
     * @param {Object} data - Request body
     * @returns {Promise<Object>} Response data
     */
    async put(endpoint, data = {}) {
        const response = await fetch(`${this.BASE_URL}${endpoint}`, {
            method: 'PUT',
            headers: this.getHeaders(),
            credentials: 'include',
            body: JSON.stringify(data)
        });
        
        return this.handleResponse(response);
    },

    /**
     * Make a DELETE request
     * @param {string} endpoint - API endpoint
     * @returns {Promise<Object>} Response data
     */
    async delete(endpoint) {
        const response = await fetch(`${this.BASE_URL}${endpoint}`, {
            method: 'DELETE',
            headers: this.getHeaders(),
            credentials: 'include'
        });
        
        return this.handleResponse(response);
    },

    /**
     * Handle API response
     * @param {Response} response - Fetch response
     * @returns {Promise<Object>} Parsed response
     */
    async handleResponse(response) {
        const data = await response.json().catch(() => ({}));
        
        if (!response.ok) {
            const error = new Error(data.message || data.error || 'Request failed');
            error.status = response.status;
            error.data = data;
            throw error;
        }
        
        return data;
    },

    // ============================================================
    // AUTH API
    // ============================================================

    /**
     * Login via backend
     * @param {string} email 
     * @param {string} password 
     * @returns {Promise<Object>}
     */
    async login(email, password) {
        return this.post('/auth/login', { email, password });
    },

    /**
     * Signup via backend
     * @param {string} email 
     * @param {string} password 
     * @param {string} fullName 
     * @returns {Promise<Object>}
     */
    async signup(email, password, fullName) {
        return this.post('/auth/signup', { email, password, full_name: fullName });
    },

    /**
     * Logout via backend
     * @returns {Promise<Object>}
     */
    async logout() {
        return this.post('/auth/logout');
    },

    /**
     * Verify OTP
     * @param {string} email 
     * @param {string} otp 
     * @returns {Promise<Object>}
     */
    async verifyOTP(email, otp) {
        return this.post('/auth/verify-otp', { email, otp });
    },

    /**
     * Get current session info
     * @returns {Promise<Object>}
     */
    async getSession() {
        return this.get('/auth/session');
    },

    // ============================================================
    // STUDENT API
    // ============================================================

    /**
     * Get student profile
     * @returns {Promise<Object>}
     */
    async getStudentProfile() {
        return this.get('/student/profile');
    },

    /**
     * Update student profile
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async updateStudentProfile(data) {
        return this.put('/student/profile', data);
    },

    /**
     * Get student's marks
     * @param {Object} params - Query params (semester, subject, etc.)
     * @returns {Promise<Object>}
     */
    async getStudentMarks(params = {}) {
        return this.get('/student/marks', params);
    },

    /**
     * Get student's notices
     * @param {Object} params - Query params (page, limit, type)
     * @returns {Promise<Object>}
     */
    async getStudentNotices(params = {}) {
        return this.get('/student/notices', params);
    },

    /**
     * Get student's attendance
     * @returns {Promise<Object>}
     */
    async getStudentAttendance() {
        return this.get('/student/attendance');
    },

    // ============================================================
    // ADMIN API - STUDENTS
    // ============================================================

    /**
     * Get all students (admin)
     * @param {Object} params - Query params (page, limit, search, department)
     * @returns {Promise<Object>}
     */
    async getAllStudents(params = {}) {
        return this.get('/admin/students', params);
    },

    /**
     * Get single student by ID (admin)
     * @param {string} id 
     * @returns {Promise<Object>}
     */
    async getStudentById(id) {
        return this.get(`/admin/students/${id}`);
    },

    /**
     * Create new student (admin)
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async createStudent(data) {
        return this.post('/admin/students', data);
    },

    /**
     * Update student (admin)
     * @param {string} id 
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async updateStudent(id, data) {
        return this.put(`/admin/students/${id}`, data);
    },

    /**
     * Delete student (admin)
     * @param {string} id 
     * @returns {Promise<Object>}
     */
    async deleteStudent(id) {
        return this.delete(`/admin/students/${id}`);
    },

    // ============================================================
    // ADMIN API - MARKS
    // ============================================================

    /**
     * Get all marks with filters (admin)
     * @param {Object} params 
     * @returns {Promise<Object>}
     */
    async getAllMarks(params = {}) {
        return this.get('/admin/marks', params);
    },

    /**
     * Add marks for a student (admin)
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async addMarks(data) {
        return this.post('/admin/marks', data);
    },

    /**
     * Update marks (admin)
     * @param {string} id 
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async updateMarks(id, data) {
        return this.put(`/admin/marks/${id}`, data);
    },

    /**
     * Delete marks (admin)
     * @param {string} id 
     * @returns {Promise<Object>}
     */
    async deleteMarks(id) {
        return this.delete(`/admin/marks/${id}`);
    },

    /**
     * Bulk upload marks (admin)
     * @param {Array} marksArray 
     * @returns {Promise<Object>}
     */
    async bulkUploadMarks(marksArray) {
        return this.post('/admin/marks/bulk', { marks: marksArray });
    },

    // ============================================================
    // ADMIN API - NOTICES
    // ============================================================

    /**
     * Get all notices (admin)
     * @param {Object} params 
     * @returns {Promise<Object>}
     */
    async getAllNotices(params = {}) {
        return this.get('/admin/notices', params);
    },

    /**
     * Create notice (admin)
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async createNotice(data) {
        return this.post('/admin/notices', data);
    },

    /**
     * Update notice (admin)
     * @param {string} id 
     * @param {Object} data 
     * @returns {Promise<Object>}
     */
    async updateNotice(id, data) {
        return this.put(`/admin/notices/${id}`, data);
    },

    /**
     * Delete notice (admin)
     * @param {string} id 
     * @returns {Promise<Object>}
     */
    async deleteNotice(id) {
        return this.delete(`/admin/notices/${id}`);
    },

    // ============================================================
    // ADMIN API - USERS/ROLES
    // ============================================================

    /**
     * Get all user profiles (admin)
     * @param {Object} params 
     * @returns {Promise<Object>}
     */
    async getAllUsers(params = {}) {
        return this.get('/admin/users', params);
    },

    /**
     * Update user role (admin)
     * @param {string} userId 
     * @param {string} role 
     * @returns {Promise<Object>}
     */
    async updateUserRole(userId, role) {
        return this.put(`/admin/users/${userId}/role`, { role });
    },

    // ============================================================
    // ADMIN API - DASHBOARD
    // ============================================================

    /**
     * Get dashboard statistics (admin)
     * @returns {Promise<Object>}
     */
    async getDashboardStats() {
        return this.get('/admin/stats');
    },

    /**
     * Get audit logs (admin)
     * @param {Object} params 
     * @returns {Promise<Object>}
     */
    async getAuditLogs(params = {}) {
        return this.get('/admin/audit-logs', params);
    },

    // ============================================================
    // UTILITY METHODS
    // ============================================================

    /**
     * Check if backend is reachable
     * @returns {Promise<boolean>}
     */
    async healthCheck() {
        try {
            const response = await fetch('http://localhost:3000/health');
            const data = await response.json();
            return data.success === true;
        } catch {
            return false;
        }
    },

    /**
     * Initialize API with token from session
     */
    async init() {
        try {
            const supabaseClient = getSupabaseClient();
            if (supabaseClient) {
                const { data: { session } } = await supabaseClient.auth.getSession();
                if (session?.access_token) {
                    this.setAuthToken(session.access_token);
                }
            }
        } catch (error) {
            console.error('API init error:', error);
        }
    }
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
}
