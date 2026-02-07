/**
 * Authentication Module
 * Secure Student Portal
 * 
 * Handles login, logout, OTP verification, session management
 * 
 * SECURITY FEATURES:
 * - Rate limiting for login attempts
 * - Account lockout after failed attempts
 * - Session timeout (30 minutes)
 * - Secure session management
 * - Audit logging
 */

const Auth = {
    // ============================================================
    // STATE MANAGEMENT
    // ============================================================
    loginAttempts: {},          // Track login attempts per email
    lastActivity: Date.now(),   // Track last user activity
    sessionCheckInterval: null, // Interval for session checks
    isInitialized: false,

    // ============================================================
    // INITIALIZATION
    // ============================================================
    /**
     * Initialize authentication module
     */
    init() {
        if (this.isInitialized) return;
        
        // Load persisted login attempts
        this.loadLoginAttempts();
        
        // Setup activity tracking for session timeout
        this.setupActivityTracking();
        
        // Start session monitoring
        this.startSessionMonitor();
        
        this.isInitialized = true;
        console.log('✓ Auth module initialized');
    },

    /**
     * Load login attempts from sessionStorage
     */
    loadLoginAttempts() {
        try {
            const stored = sessionStorage.getItem('loginAttempts');
            if (stored) {
                this.loginAttempts = JSON.parse(stored);
                this.cleanupExpiredAttempts();
            }
        } catch (e) {
            this.loginAttempts = {};
        }
    },

    /**
     * Save login attempts to sessionStorage
     */
    saveLoginAttempts() {
        try {
            sessionStorage.setItem('loginAttempts', JSON.stringify(this.loginAttempts));
        } catch (e) {
            console.error('Failed to save login attempts');
        }
    },

    // ============================================================
    // LOGIN HANDLING
    // ============================================================
    /**
     * Handle login form submission
     * @param {Event} event - Form submit event
     */
    async handleLogin(event) {
        if (event) event.preventDefault();
        
        const email = document.getElementById('email')?.value?.trim().toLowerCase();
        const password = document.getElementById('password')?.value;
        const loginBtn = document.getElementById('login-btn');
        
        // Clear previous errors
        this.clearError();
        
        // Validate inputs
        const emailValidation = Validation.validateEmail(email);
        if (!emailValidation.valid) {
            this.showError(emailValidation.error);
            return;
        }
        
        if (!password) {
            this.showError('Password is required');
            return;
        }
        
        // Check rate limiting / account lockout
        if (this.isAccountLocked(email)) {
            const remaining = this.getLockoutRemainingTime(email);
            const minutes = Math.ceil(remaining / 60000);
            this.showError(`Account temporarily locked. Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`);
            return;
        }
        
        // Show loading state
        Utils.showLoading(loginBtn, 'Signing in...');
        
        try {
            const supabaseClient = getSupabaseClient();
            if (!supabaseClient) {
                throw new Error('Authentication service unavailable');
            }
            
            // Attempt Supabase login
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });
            
            if (error) {
                this.recordFailedAttempt(email);
                throw error;
            }
            
            if (data.user) {
                // Clear failed attempts on success
                this.clearAttempts(email);
                
                // Handle successful login
                await this.handleSuccessfulLogin(data.user);
            }
            
        } catch (error) {
            console.error('Login error:', error);
            
            // Clear password field for security
            const passwordField = document.getElementById('password');
            if (passwordField) passwordField.value = '';
            
            this.showError(Utils.handleApiError(error));
        } finally {
            Utils.hideLoading(loginBtn);
        }
    },

    /**
     * Handle successful login - fetch role and redirect
     * @param {Object} user - Supabase user object
     */
    async handleSuccessfulLogin(user) {
        try {
            const supabaseClient = getSupabaseClient();
            
            // Fetch user profile to get role
            const { data: profile, error } = await supabaseClient
                .from('profiles')
                .select('role, full_name')
                .eq('id', user.id)
                .single();
            
            if (error) {
                console.error('Profile fetch error:', error);
                throw new Error('Failed to load user profile');
            }
            
            if (!profile) {
                throw new Error('User profile not found');
            }
            
            // Store session info (non-sensitive only)
            sessionStorage.setItem('userRole', profile.role);
            sessionStorage.setItem('userName', profile.full_name);
            sessionStorage.setItem('userId', user.id);
            sessionStorage.setItem('loginTime', Date.now().toString());
            this.lastActivity = Date.now();
            
            // Log successful login
            await this.logAuditEvent('login_success', null, null, {
                email: user.email,
                role: profile.role
            });
            
            // Show success and redirect
            Utils.showToast(`Welcome, ${profile.full_name}!`, 'success');
            
            setTimeout(() => {
                this.redirectByRole(profile.role);
            }, 500);
            
        } catch (error) {
            console.error('Post-login error:', error);
            this.showError(error.message || 'Login failed. Please try again.');
        }
    },

    /**
     * Redirect user based on their role
     * @param {string} role - User role
     */
    redirectByRole(role) {
        switch (role) {
            case USER_ROLES.ADMIN:
                window.location.href = 'admin-dashboard.html';
                break;
            case USER_ROLES.STUDENT:
                window.location.href = 'student-dashboard.html';
                break;
            default:
                this.showError('Invalid user role');
                this.logout();
        }
    },

    // ============================================================
    // OTP HANDLING
    // ============================================================
    /**
     * Send OTP to user's email
     * @param {string} email - User's email
     */
    async sendOTP(email) {
        try {
            const supabaseClient = getSupabaseClient();
            
            const { error } = await supabaseClient.auth.signInWithOtp({
                email: email,
                options: {
                    shouldCreateUser: false
                }
            });
            
            if (error) throw error;
            
            this.showOTPSection();
            Utils.showToast('Verification code sent to your email', 'success');
            
        } catch (error) {
            console.error('OTP send error:', error);
            this.showError('Failed to send verification code. Please try again.');
        }
    },

    /**
     * Verify OTP code
     */
    async verifyOTP() {
        const email = document.getElementById('email')?.value?.trim().toLowerCase();
        const otp = document.getElementById('otp')?.value?.trim();
        const verifyBtn = document.getElementById('verify-otp-btn');
        
        if (!otp || otp.length !== 6 || !/^\d+$/.test(otp)) {
            this.showError('Please enter a valid 6-digit code');
            return;
        }
        
        Utils.showLoading(verifyBtn, 'Verifying...');
        
        try {
            const supabaseClient = getSupabaseClient();
            
            const { data, error } = await supabaseClient.auth.verifyOtp({
                email: email,
                token: otp,
                type: 'email'
            });
            
            if (error) throw error;
            
            if (data.user) {
                await this.handleSuccessfulLogin(data.user);
            }
            
        } catch (error) {
            console.error('OTP verification error:', error);
            this.showError('Invalid verification code. Please try again.');
        } finally {
            Utils.hideLoading(verifyBtn);
        }
    },

    /**
     * Show OTP input section
     */
    showOTPSection() {
        const otpSection = document.getElementById('otp-section');
        const loginSection = document.getElementById('login-section');
        
        if (otpSection) otpSection.style.display = 'block';
        
        // Disable login fields
        const emailField = document.getElementById('email');
        const passwordField = document.getElementById('password');
        const loginBtn = document.getElementById('login-btn');
        
        if (emailField) emailField.disabled = true;
        if (passwordField) passwordField.disabled = true;
        if (loginBtn) loginBtn.style.display = 'none';
        
        // Focus OTP field
        const otpField = document.getElementById('otp');
        if (otpField) otpField.focus();
    },

    // ============================================================
    // AUTHENTICATION STATE
    // ============================================================
    /**
     * Check if user is authenticated and authorized
     * @param {string} requiredRole - Required role for the page (optional)
     * @returns {Promise<Object|null>} User object or null
     */
    async checkAuth(requiredRole = null) {
        try {
            const supabaseClient = getSupabaseClient();
            if (!supabaseClient) {
                this.redirectToLogin('Authentication service unavailable');
                return null;
            }
            
            const { data: { session }, error } = await supabaseClient.auth.getSession();
            
            if (error || !session) {
                this.redirectToLogin();
                return null;
            }
            
            // Set API auth token for backend requests
            if (typeof API !== 'undefined' && session.access_token) {
                API.setAuthToken(session.access_token);
            }
            
            // Check session timeout
            if (this.isSessionTimedOut()) {
                Utils.showToast('Session expired. Please login again.', 'warning');
                await this.logout();
                return null;
            }
            
            // Verify role if required
            if (requiredRole) {
                let userRole = sessionStorage.getItem('userRole');
                
                // If no cached role, fetch from database
                if (!userRole) {
                    const { data: profile } = await supabaseClient
                        .from('profiles')
                        .select('role, full_name')
                        .eq('id', session.user.id)
                        .single();
                    
                    if (profile) {
                        sessionStorage.setItem('userRole', profile.role);
                        sessionStorage.setItem('userName', profile.full_name);
                        userRole = profile.role;
                    }
                }
                
                // Check role authorization
                if (userRole !== requiredRole) {
                    console.warn(`Unauthorized access: ${userRole} trying to access ${requiredRole} page`);
                    
                    // Log unauthorized access attempt
                    await this.logAuditEvent('unauthorized_access', null, null, {
                        attemptedRole: requiredRole,
                        actualRole: userRole,
                        page: window.location.pathname
                    });
                    
                    this.showAccessDenied();
                    return null;
                }
            }
            
            // Update activity timestamp
            this.lastActivity = Date.now();
            
            return session.user;
            
        } catch (error) {
            console.error('Auth check error:', error);
            this.redirectToLogin();
            return null;
        }
    },

    /**
     * Check if session has timed out
     * @returns {boolean}
     */
    isSessionTimedOut() {
        const timeout = APP_CONFIG.SESSION_TIMEOUT;
        const inactiveTime = Date.now() - this.lastActivity;
        return inactiveTime > timeout;
    },

    // ============================================================
    // LOGOUT
    // ============================================================
    /**
     * Logout user and clear session
     */
    async logout() {
        try {
            const supabaseClient = getSupabaseClient();
            
            // Log logout event
            await this.logAuditEvent('logout', null, null, null);
            
            if (supabaseClient) {
                await supabaseClient.auth.signOut();
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            // Always clear session data
            this.clearSessionData();
            
            // Stop session monitoring
            if (this.sessionCheckInterval) {
                clearInterval(this.sessionCheckInterval);
            }
            
            // Redirect to login
            window.location.href = 'index.html';
        }
    },

    /**
     * Clear all session data
     */
    clearSessionData() {
        sessionStorage.removeItem('userRole');
        sessionStorage.removeItem('userName');
        sessionStorage.removeItem('userId');
        sessionStorage.removeItem('loginTime');
        sessionStorage.removeItem('loginAttempts');
    },

    // ============================================================
    // RATE LIMITING
    // ============================================================
    /**
     * Record a failed login attempt
     * @param {string} email - User email
     */
    recordFailedAttempt(email) {
        const now = Date.now();
        
        if (!this.loginAttempts[email]) {
            this.loginAttempts[email] = {
                count: 0,
                firstAttempt: now,
                locked: false,
                lockUntil: 0
            };
        }
        
        this.loginAttempts[email].count++;
        this.loginAttempts[email].lastAttempt = now;
        
        // Lock account after max attempts
        if (this.loginAttempts[email].count >= APP_CONFIG.MAX_LOGIN_ATTEMPTS) {
            this.loginAttempts[email].locked = true;
            this.loginAttempts[email].lockUntil = now + APP_CONFIG.LOCKOUT_DURATION;
            
            this.logAuditEvent('account_locked', null, null, { 
                email,
                attempts: this.loginAttempts[email].count
            });
            
            console.warn(`Account locked: ${email} after ${this.loginAttempts[email].count} failed attempts`);
        }
        
        this.saveLoginAttempts();
    },

    /**
     * Check if account is locked
     * @param {string} email - User email
     * @returns {boolean}
     */
    isAccountLocked(email) {
        const attempts = this.loginAttempts[email];
        if (!attempts) return false;
        
        if (attempts.locked) {
            if (Date.now() > attempts.lockUntil) {
                // Lockout expired - unlock
                delete this.loginAttempts[email];
                this.saveLoginAttempts();
                return false;
            }
            return true;
        }
        
        return false;
    },

    /**
     * Get remaining lockout time
     * @param {string} email - User email
     * @returns {number} Remaining time in milliseconds
     */
    getLockoutRemainingTime(email) {
        const attempts = this.loginAttempts[email];
        if (!attempts?.locked) return 0;
        return Math.max(0, attempts.lockUntil - Date.now());
    },

    /**
     * Clear login attempts for an email
     * @param {string} email - User email
     */
    clearAttempts(email) {
        delete this.loginAttempts[email];
        this.saveLoginAttempts();
    },

    /**
     * Cleanup expired lockouts
     */
    cleanupExpiredAttempts() {
        const now = Date.now();
        const maxAge = APP_CONFIG.LOCKOUT_DURATION * 2;
        
        for (const email in this.loginAttempts) {
            const attempt = this.loginAttempts[email];
            if (attempt.lastAttempt && (now - attempt.lastAttempt > maxAge)) {
                delete this.loginAttempts[email];
            }
        }
        
        this.saveLoginAttempts();
    },

    // ============================================================
    // SESSION MANAGEMENT
    // ============================================================
    /**
     * Setup activity tracking for session timeout
     */
    setupActivityTracking() {
        const updateActivity = () => {
            this.lastActivity = Date.now();
        };
        
        // Throttle activity updates
        const throttledUpdate = Utils.throttle(updateActivity, 5000);
        
        // Track user activity
        ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'].forEach(event => {
            document.addEventListener(event, throttledUpdate, { passive: true });
        });
    },

    /**
     * Start session timeout monitoring
     */
    startSessionMonitor() {
        // Check session every minute
        this.sessionCheckInterval = setInterval(async () => {
            const timeout = APP_CONFIG.SESSION_TIMEOUT;
            const warning = APP_CONFIG.SESSION_WARNING;
            const inactive = Date.now() - this.lastActivity;
            
            // Warning before timeout
            if (inactive > timeout - warning && inactive < timeout) {
                const remaining = Math.ceil((timeout - inactive) / 60000);
                Utils.showToast(
                    `Session expires in ${remaining} minute${remaining > 1 ? 's' : ''}. Any activity will extend it.`,
                    'warning',
                    10000
                );
            }
            
            // Session timeout
            if (inactive > timeout) {
                Utils.showToast('Session expired due to inactivity.', 'warning');
                await this.logout();
            }
        }, 60000);
    },

    // ============================================================
    // UI HELPERS
    // ============================================================
    /**
     * Show error message
     * @param {string} message - Error message
     */
    showError(message) {
        const errorDiv = document.getElementById('error-message');
        if (errorDiv) {
            errorDiv.textContent = message;
            errorDiv.style.display = 'block';
            errorDiv.setAttribute('role', 'alert');
            
            // Add shake animation
            errorDiv.classList.add('shake');
            setTimeout(() => errorDiv.classList.remove('shake'), 500);
        } else {
            Utils.showToast(message, 'error');
        }
    },

    /**
     * Clear error message
     */
    clearError() {
        const errorDiv = document.getElementById('error-message');
        if (errorDiv) {
            errorDiv.textContent = '';
            errorDiv.style.display = 'none';
        }
    },

    /**
     * Redirect to login page
     * @param {string} message - Optional message to show
     */
    redirectToLogin(message = null) {
        // Don't redirect if already on login page
        const currentPage = window.location.pathname.split('/').pop();
        if (currentPage === 'index.html' || currentPage === '') return;
        
        if (message) {
            sessionStorage.setItem('loginMessage', message);
        }
        
        window.location.href = 'index.html';
    },

    /**
     * Show access denied page
     */
    showAccessDenied() {
        document.body.innerHTML = `
            <div class="access-denied-container">
                <div class="access-denied-content">
                    <h1>403</h1>
                    <h2>Access Denied</h2>
                    <p>You don't have permission to access this page.</p>
                    <a href="index.html" class="btn btn-primary">Return to Login</a>
                </div>
            </div>
        `;
    },

    /**
     * Toggle password visibility
     */
    togglePasswordVisibility() {
        const passwordField = document.getElementById('password');
        const toggleBtn = document.getElementById('toggle-password');
        
        if (passwordField && toggleBtn) {
            const isPassword = passwordField.type === 'password';
            passwordField.type = isPassword ? 'text' : 'password';
            toggleBtn.innerHTML = isPassword ? '🙈' : '👁️';
            toggleBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
        }
    },

    // ============================================================
    // AUDIT LOGGING
    // ============================================================
    /**
     * Log audit event
     * @param {string} action - Action performed
     * @param {string} tableName - Affected table
     * @param {string} recordId - Affected record ID
     * @param {Object} changes - Additional details
     */
    async logAuditEvent(action, tableName, recordId, changes) {
        try {
            const supabaseClient = getSupabaseClient();
            if (!supabaseClient) return;
            
            const userId = sessionStorage.getItem('userId');
            
            await supabaseClient.from('audit_logs').insert({
                user_id: userId || null,
                action: action,
                table_name: tableName,
                record_id: recordId,
                changes: changes,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            // Silent fail - audit logging should not break main flow
            console.error('Audit log error:', error);
        }
    },

    // ============================================================
    // USER INFO HELPERS
    // ============================================================
    /**
     * Get current user info from session
     * @returns {Object} User info
     */
    getCurrentUser() {
        return {
            id: sessionStorage.getItem('userId'),
            role: sessionStorage.getItem('userRole'),
            name: sessionStorage.getItem('userName')
        };
    },

    /**
     * Check if current user is admin
     * @returns {boolean}
     */
    isAdmin() {
        return sessionStorage.getItem('userRole') === USER_ROLES.ADMIN;
    },

    /**
     * Check if current user is student
     * @returns {boolean}
     */
    isStudent() {
        return sessionStorage.getItem('userRole') === USER_ROLES.STUDENT;
    },

    // ============================================================
    // SIGNUP HANDLING
    // ============================================================
    
    /**
     * Show signup form, hide login form
     * @param {Event} event - Click event
     */
    showSignupForm(event) {
        if (event) event.preventDefault();
        
        // Hide login form and header
        const loginForm = document.getElementById('login-form');
        const loginHeader = document.getElementById('login-header');
        
        // Show signup form and header
        const signupForm = document.getElementById('signup-form');
        const signupHeader = document.getElementById('signup-header');
        
        if (loginForm) loginForm.style.display = 'none';
        if (loginHeader) loginHeader.style.display = 'none';
        if (signupForm) signupForm.style.display = 'block';
        if (signupHeader) signupHeader.style.display = 'block';
        
        // Clear any messages
        this.clearError();
        this.clearSuccess();
        
        // Focus on first field
        const nameField = document.getElementById('signup-name');
        if (nameField) nameField.focus();
    },

    /**
     * Show login form, hide signup form
     * @param {Event} event - Click event
     */
    showLoginForm(event) {
        if (event) event.preventDefault();
        
        // Show login form and header
        const loginForm = document.getElementById('login-form');
        const loginHeader = document.getElementById('login-header');
        
        // Hide signup form and header
        const signupForm = document.getElementById('signup-form');
        const signupHeader = document.getElementById('signup-header');
        
        if (loginForm) loginForm.style.display = 'block';
        if (loginHeader) loginHeader.style.display = 'block';
        if (signupForm) signupForm.style.display = 'none';
        if (signupHeader) signupHeader.style.display = 'none';
        
        // Clear any messages
        this.clearError();
        this.clearSuccess();
        
        // Focus on email field
        const emailField = document.getElementById('email');
        if (emailField) emailField.focus();
    },

    /**
     * Handle signup form submission
     * @param {Event} event - Form submit event
     */
    async handleSignup(event) {
        if (event) event.preventDefault();
        
        const fullName = document.getElementById('signup-name')?.value?.trim();
        const email = document.getElementById('signup-email')?.value?.trim().toLowerCase();
        const password = document.getElementById('signup-password')?.value;
        const confirmPassword = document.getElementById('signup-confirm-password')?.value;
        const signupBtn = document.getElementById('signup-btn');
        
        // Clear previous messages
        this.clearError();
        this.clearSuccess();
        
        // Validate inputs
        if (!fullName || fullName.length < 2) {
            this.showError('Please enter your full name (at least 2 characters)');
            return;
        }
        
        const emailValidation = Validation.validateEmail(email);
        if (!emailValidation.valid) {
            this.showError(emailValidation.error);
            return;
        }
        
        const passwordValidation = Validation.validatePassword(password);
        if (!passwordValidation.valid) {
            this.showError(passwordValidation.error);
            return;
        }
        
        if (password !== confirmPassword) {
            this.showError('Passwords do not match');
            return;
        }
        
        // Show loading state
        Utils.showLoading(signupBtn, 'Creating account...');
        
        try {
            const supabaseClient = getSupabaseClient();
            if (!supabaseClient) {
                throw new Error('Authentication service unavailable');
            }
            
            // Create user in Supabase Auth
            const { data, error } = await supabaseClient.auth.signUp({
                email: email,
                password: password,
                options: {
                    data: {
                        full_name: fullName
                    }
                }
            });
            
            if (error) {
                throw error;
            }
            
            if (data.user) {
                // Create profile with default 'student' role
                const { error: profileError } = await supabaseClient
                    .from('profiles')
                    .insert({
                        id: data.user.id,
                        email: email,
                        full_name: fullName,
                        role: 'student'  // Default role is student
                    });
                
                if (profileError) {
                    console.error('Profile creation error:', profileError);
                    // Profile might already exist due to trigger, continue anyway
                }
                
                // Log signup event
                await this.logAuditEvent('signup_success', null, null, {
                    email: email,
                    role: 'student'
                });
                
                // Check if email confirmation is required
                if (data.user.confirmation_sent_at || !data.session) {
                    this.showSuccess('Account created successfully! Please check your email to verify your account, then sign in.');
                } else {
                    this.showSuccess('Account created successfully! You can now sign in.');
                }
                
                // Clear form
                document.getElementById('signup-form').reset();
                
                // Switch to login form after delay
                setTimeout(() => {
                    this.showLoginForm();
                    // Pre-fill email in login form
                    const loginEmail = document.getElementById('email');
                    if (loginEmail) loginEmail.value = email;
                }, 3000);
            }
            
        } catch (error) {
            console.error('Signup error:', error);
            
            // Handle specific errors
            let errorMessage = 'Signup failed. Please try again.';
            if (error.message) {
                if (error.message.includes('already registered')) {
                    errorMessage = 'This email is already registered. Please sign in instead.';
                } else if (error.message.includes('password')) {
                    errorMessage = 'Password does not meet requirements. Use at least 8 characters with uppercase, lowercase, number, and special character.';
                } else {
                    errorMessage = error.message;
                }
            }
            
            this.showError(errorMessage);
        } finally {
            Utils.hideLoading(signupBtn);
        }
    },

    /**
     * Show success message
     * @param {string} message - Success message
     */
    showSuccess(message) {
        const successEl = document.getElementById('success-message');
        if (successEl) {
            successEl.textContent = message;
            successEl.style.display = 'block';
            successEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    },

    /**
     * Clear success message
     */
    clearSuccess() {
        const successEl = document.getElementById('success-message');
        if (successEl) {
            successEl.textContent = '';
            successEl.style.display = 'none';
        }
    }
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    Auth.init();
});

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Auth;
}
