/**
 * Input Validation Module
 * Secure Student Portal
 * 
 * SECURITY NOTE:
 * - Client-side validation is for UX only
 * - ALWAYS validate on server/database side
 * - Never trust client input
 * - RLS policies provide the real security
 */

const Validation = {
    // ============================================================
    // EMAIL VALIDATION
    // ============================================================
    /**
     * Validate email format
     * @param {string} email - Email to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateEmail(email) {
        if (!email || email.trim() === '') {
            return { valid: false, error: 'Email is required' };
        }
        
        const trimmedEmail = email.trim().toLowerCase();
        
        if (trimmedEmail.length > 254) {
            return { valid: false, error: 'Email is too long' };
        }
        
        // RFC 5322 compliant email regex (simplified)
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedEmail)) {
            return { valid: false, error: 'Please enter a valid email address' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // PASSWORD VALIDATION
    // ============================================================
    /**
     * Validate password strength
     * @param {string} password - Password to validate
     * @returns {Object} {valid: boolean, error: string|null, strength: string}
     */
    validatePassword(password) {
        if (!password) {
            return { valid: false, error: 'Password is required', strength: 'none' };
        }
        
        if (password.length < 8) {
            return { valid: false, error: 'Password must be at least 8 characters', strength: 'weak' };
        }
        
        const checks = {
            uppercase: /[A-Z]/.test(password),
            lowercase: /[a-z]/.test(password),
            number: /[0-9]/.test(password),
            special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
        };
        
        if (!checks.uppercase) {
            return { valid: false, error: 'Password must contain at least one uppercase letter', strength: 'weak' };
        }
        
        if (!checks.number) {
            return { valid: false, error: 'Password must contain at least one number', strength: 'medium' };
        }
        
        if (!checks.special) {
            return { valid: false, error: 'Password must contain at least one special character', strength: 'medium' };
        }
        
        // Calculate strength
        const passedChecks = Object.values(checks).filter(Boolean).length;
        let strength = 'weak';
        if (passedChecks >= 3 && password.length >= 8) strength = 'medium';
        if (passedChecks === 4 && password.length >= 12) strength = 'strong';
        
        return { valid: true, error: null, strength };
    },

    // ============================================================
    // ROLL NUMBER VALIDATION
    // ============================================================
    /**
     * Validate roll number format (6-11 digits)
     * @param {string} rollNumber - Roll number to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateRollNumber(rollNumber) {
        if (!rollNumber || rollNumber.trim() === '') {
            return { valid: false, error: 'Roll number is required' };
        }
        
        const trimmed = rollNumber.trim();
        const rollNumberRegex = /^[0-9]{6,11}$/;
        
        if (!rollNumberRegex.test(trimmed)) {
            return { valid: false, error: 'Roll number must be 6-11 digits (numbers only)' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // NAME VALIDATION
    // ============================================================
    /**
     * Validate name format
     * @param {string} name - Name to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateName(name) {
        if (!name || name.trim() === '') {
            return { valid: false, error: 'Name is required' };
        }
        
        const trimmed = name.trim();
        
        if (trimmed.length < 2) {
            return { valid: false, error: 'Name must be at least 2 characters' };
        }
        
        if (trimmed.length > 100) {
            return { valid: false, error: 'Name must be less than 100 characters' };
        }
        
        // Allow letters, spaces, hyphens, and apostrophes
        const nameRegex = /^[A-Za-z\s'\-]+$/;
        if (!nameRegex.test(trimmed)) {
            return { valid: false, error: 'Name can only contain letters, spaces, hyphens, and apostrophes' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // MARKS VALIDATION
    // ============================================================
    /**
     * Validate marks (0-100 integer)
     * @param {number|string} marks - Marks to validate
     * @param {number} maxMarks - Maximum marks allowed (default 100)
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateMarks(marks, maxMarks = 100) {
        if (marks === null || marks === undefined || marks === '') {
            return { valid: false, error: 'Marks are required' };
        }
        
        const marksNum = parseInt(marks, 10);
        
        if (isNaN(marksNum)) {
            return { valid: false, error: 'Marks must be a valid number' };
        }
        
        if (!Number.isInteger(marksNum)) {
            return { valid: false, error: 'Marks must be a whole number' };
        }
        
        if (marksNum < 0) {
            return { valid: false, error: 'Marks cannot be negative' };
        }
        
        if (marksNum > maxMarks) {
            return { valid: false, error: `Marks cannot exceed ${maxMarks}` };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // SUBJECT VALIDATION
    // ============================================================
    /**
     * Validate subject name
     * @param {string} subject - Subject name to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateSubject(subject) {
        if (!subject || subject.trim() === '') {
            return { valid: false, error: 'Subject is required' };
        }
        
        const trimmed = subject.trim();
        
        if (trimmed.length < 2) {
            return { valid: false, error: 'Subject must be at least 2 characters' };
        }
        
        if (trimmed.length > 50) {
            return { valid: false, error: 'Subject must be less than 50 characters' };
        }
        
        // Allow letters, numbers, and spaces
        const subjectRegex = /^[A-Za-z0-9\s]+$/;
        if (!subjectRegex.test(trimmed)) {
            return { valid: false, error: 'Subject can only contain letters, numbers, and spaces' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // DEPARTMENT VALIDATION
    // ============================================================
    /**
     * Validate department selection
     * @param {string} department - Department code to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateDepartment(department) {
        const allowedDepartments = ['cse', 'it', 'ece', 'me', 'mech', 'civil', 'eee', 'CS', 'IT', 'ECE', 'ME', 'Civil', 'EEE'];
        
        if (!department || department.trim() === '') {
            return { valid: false, error: 'Department is required' };
        }
        
        if (!allowedDepartments.includes(department.trim())) {
            return { valid: false, error: 'Please select a valid department' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // YEAR VALIDATION
    // ============================================================
    /**
     * Validate academic year (1-4)
     * @param {number|string} year - Year to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateYear(year) {
        if (year === null || year === undefined || year === '') {
            return { valid: false, error: 'Year is required' };
        }
        
        const yearNum = parseInt(year, 10);
        
        if (isNaN(yearNum)) {
            return { valid: false, error: 'Year must be a number' };
        }
        
        if (yearNum < 1 || yearNum > 4) {
            return { valid: false, error: 'Year must be between 1 and 4' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // DATE VALIDATION
    // ============================================================
    /**
     * Validate date format and range
     * @param {string} date - Date string to validate
     * @param {boolean} allowFuture - Whether to allow future dates
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateDate(date, allowFuture = false) {
        if (!date) {
            return { valid: false, error: 'Date is required' };
        }
        
        const dateObj = new Date(date);
        
        if (isNaN(dateObj.getTime())) {
            return { valid: false, error: 'Please enter a valid date' };
        }
        
        if (!allowFuture && dateObj > new Date()) {
            return { valid: false, error: 'Date cannot be in the future' };
        }
        
        // Check if date is not too old (e.g., before 1900)
        if (dateObj.getFullYear() < 1900) {
            return { valid: false, error: 'Please enter a valid date' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // NOTICE TITLE VALIDATION
    // ============================================================
    /**
     * Validate notice title
     * @param {string} title - Title to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateNoticeTitle(title) {
        if (!title || title.trim() === '') {
            return { valid: false, error: 'Title is required' };
        }
        
        const trimmed = title.trim();
        
        if (trimmed.length < 3) {
            return { valid: false, error: 'Title must be at least 3 characters' };
        }
        
        if (trimmed.length > 200) {
            return { valid: false, error: 'Title must be less than 200 characters' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // NOTICE DESCRIPTION VALIDATION
    // ============================================================
    /**
     * Validate notice description
     * @param {string} description - Description to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateNoticeDescription(description) {
        if (!description || description.trim() === '') {
            return { valid: false, error: 'Description is required' };
        }
        
        const trimmed = description.trim();
        
        if (trimmed.length < 10) {
            return { valid: false, error: 'Description must be at least 10 characters' };
        }
        
        if (trimmed.length > 2000) {
            return { valid: false, error: 'Description must be less than 2000 characters' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // PRIORITY VALIDATION
    // ============================================================
    /**
     * Validate priority level
     * @param {string} priority - Priority to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validatePriority(priority) {
        const allowedPriorities = ['low', 'medium', 'high'];
        
        if (!priority || priority.trim() === '') {
            return { valid: false, error: 'Priority is required' };
        }
        
        if (!allowedPriorities.includes(priority.trim().toLowerCase())) {
            return { valid: false, error: 'Please select a valid priority' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // SEMESTER VALIDATION
    // ============================================================
    /**
     * Validate semester selection
     * @param {number|string} semester - Semester to validate
     * @returns {Object} {valid: boolean, error: string|null}
     */
    validateSemester(semester) {
        if (semester === null || semester === undefined || semester === '') {
            return { valid: false, error: 'Semester is required' };
        }
        
        // Handle both number and string inputs
        const semesterNum = typeof semester === 'number' ? semester : parseInt(semester, 10);
        
        if (isNaN(semesterNum)) {
            return { valid: false, error: 'Semester must be a number' };
        }
        
        if (semesterNum < 1 || semesterNum > 8) {
            return { valid: false, error: 'Semester must be between 1 and 8' };
        }
        
        return { valid: true, error: null };
    },

    // ============================================================
    // INPUT SANITIZATION (XSS Prevention)
    // ============================================================
    /**
     * Sanitize input to prevent XSS attacks
     * @param {string} input - Input to sanitize
     * @returns {string} Sanitized input
     */
    sanitizeInput(input) {
        if (!input || typeof input !== 'string') {
            return '';
        }
        
        return input
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#x27;')
            .replace(/\//g, '&#x2F;')
            .replace(/`/g, '&#96;')
            .trim();
    },

    /**
     * Strip HTML tags from input
     * @param {string} input - Input to strip
     * @returns {string} Input without HTML tags
     */
    stripHTML(input) {
        if (!input || typeof input !== 'string') {
            return '';
        }
        
        return input.replace(/<[^>]*>/g, '').trim();
    },

    /**
     * Sanitize for safe display in innerHTML
     * Use textContent instead when possible
     * @param {string} input - Input to sanitize
     * @returns {string} Sanitized HTML-safe string
     */
    sanitizeForDisplay(input) {
        if (!input || typeof input !== 'string') {
            return '';
        }
        
        const div = document.createElement('div');
        div.textContent = input;
        return div.innerHTML;
    },

    // ============================================================
    // FORM VALIDATION HELPER
    // ============================================================
    /**
     * Validate entire form data against rules
     * @param {Object} formData - Form data object
     * @param {Object|Array} rules - Validation rules 
     *   - Object format: {field: validationFunction}
     *   - Array format: [{field: 'fieldName', validator: 'validatorMethodName'}, ...]
     * @returns {Object} errors object {fieldName: errorMessage} (empty if valid)
     */
    validateFormData(formData, rules) {
        const errors = {};
        
        // Handle array format: [{field: 'roll_number', validator: 'validateRollNumber'}, ...]
        if (Array.isArray(rules)) {
            for (const rule of rules) {
                const { field, validator } = rule;
                const validateFn = this[validator];
                
                if (typeof validateFn !== 'function') {
                    console.error(`Validation function '${validator}' not found`);
                    continue;
                }
                
                const result = validateFn.call(this, formData[field]);
                if (!result.valid) {
                    errors[field] = result.error;
                }
            }
        } 
        // Handle object format: {field: validationFunction}
        else if (typeof rules === 'object') {
            for (const [field, validateFn] of Object.entries(rules)) {
                if (typeof validateFn !== 'function') {
                    console.error(`Rule for '${field}' is not a function`);
                    continue;
                }
                
                const result = validateFn(formData[field]);
                if (!result.valid) {
                    errors[field] = result.error;
                }
            }
        }
        
        return errors;
    },

    // ============================================================
    // UI ERROR DISPLAY HELPERS
    // ============================================================
    /**
     * Display validation errors on a form
     * @param {Object} errors - Error object {fieldName: errorMessage}
     * @param {string} formId - ID of the form element
     */
    displayFormErrors(errors, formId) {
        const form = document.getElementById(formId);
        if (!form) return;
        
        // Clear previous errors
        this.clearFormErrors(formId);
        
        // Display new errors
        for (const [field, message] of Object.entries(errors)) {
            const input = form.querySelector(`[name="${field}"], #${field}`);
            const errorEl = form.querySelector(`#${field}-error, [data-error="${field}"]`);
            
            if (input) {
                input.classList.add('input-error');
                input.setAttribute('aria-invalid', 'true');
            }
            
            if (errorEl) {
                errorEl.textContent = message;
                errorEl.style.display = 'block';
                errorEl.setAttribute('role', 'alert');
            }
        }
    },

    /**
     * Clear all form validation errors
     * @param {string} formId - ID of the form element
     */
    clearFormErrors(formId) {
        const form = document.getElementById(formId);
        if (!form) return;
        
        // Remove error messages
        form.querySelectorAll('.error-message').forEach(el => {
            el.textContent = '';
            el.style.display = 'none';
        });
        
        // Remove error styling from inputs
        form.querySelectorAll('.input-error').forEach(el => {
            el.classList.remove('input-error');
            el.removeAttribute('aria-invalid');
        });
    },

    /**
     * Show error for a specific field
     * @param {string} fieldId - Field element ID
     * @param {string} message - Error message
     */
    showFieldError(fieldId, message) {
        const input = document.getElementById(fieldId);
        const errorEl = document.getElementById(`${fieldId}-error`);
        
        if (input) {
            input.classList.add('input-error');
            input.setAttribute('aria-invalid', 'true');
        }
        
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.style.display = 'block';
        }
    },

    /**
     * Clear error for a specific field
     * @param {string} fieldId - Field element ID
     */
    clearFieldError(fieldId) {
        const input = document.getElementById(fieldId);
        const errorEl = document.getElementById(`${fieldId}-error`);
        
        if (input) {
            input.classList.remove('input-error');
            input.removeAttribute('aria-invalid');
        }
        
        if (errorEl) {
            errorEl.textContent = '';
            errorEl.style.display = 'none';
        }
    }
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Validation;
}
