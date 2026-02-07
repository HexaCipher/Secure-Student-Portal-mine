/**
 * Utility Functions Module
 * Secure Student Portal
 * 
 * Common helper functions used across the application
 */

const Utils = {
    // ============================================================
    // SANITIZATION (delegates to Validation module)
    // ============================================================
    /**
     * Sanitize string for safe display (XSS prevention)
     * @param {string} str - String to sanitize
     * @returns {string} Sanitized string
     */
    sanitizeForDisplay(str) {
        if (typeof Validation !== 'undefined' && Validation.sanitizeForDisplay) {
            return Validation.sanitizeForDisplay(str);
        }
        // Fallback if Validation not loaded
        if (!str || typeof str !== 'string') return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    // ============================================================
    // DATE FORMATTING
    // ============================================================
    /**
     * Format date to readable string
     * @param {string|Date} date - Date to format
     * @param {string} format - Format type ('short', 'long', 'full', 'iso')
     * @returns {string} Formatted date string
     */
    formatDate(date, format = 'short') {
        if (!date) return 'N/A';
        
        const dateObj = new Date(date);
        if (isNaN(dateObj.getTime())) return 'Invalid Date';
        
        const options = {
            short: { year: 'numeric', month: 'short', day: 'numeric' },
            long: { year: 'numeric', month: 'long', day: 'numeric' },
            full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
            iso: {}
        };
        
        if (format === 'iso') {
            return dateObj.toISOString().split('T')[0];
        }
        
        return dateObj.toLocaleDateString('en-US', options[format] || options.short);
    },

    /**
     * Format date and time
     * @param {string|Date} date - Date to format
     * @returns {string} Formatted date and time string
     */
    formatDateTime(date) {
        if (!date) return 'N/A';
        
        const dateObj = new Date(date);
        if (isNaN(dateObj.getTime())) return 'Invalid Date';
        
        return dateObj.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    /**
     * Get relative time string (e.g., "2 hours ago")
     * @param {string|Date} date - Date to format
     * @returns {string} Relative time string
     */
    getRelativeTime(date) {
        if (!date) return 'N/A';
        
        const dateObj = new Date(date);
        if (isNaN(dateObj.getTime())) return 'Invalid Date';
        
        const now = new Date();
        const diffMs = now - dateObj;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffSecs < 60) return 'Just now';
        if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        
        return this.formatDate(date, 'short');
    },

    // ============================================================
    // GRADE & PERCENTAGE CALCULATIONS
    // ============================================================
    /**
     * Calculate percentage
     * @param {number} obtained - Marks obtained
     * @param {number} total - Total marks
     * @returns {string} Percentage rounded to 2 decimal places
     */
    calculatePercentage(obtained, total) {
        if (!total || total === 0) return 'N/A';
        if (isNaN(obtained) || isNaN(total)) return 'N/A';
        
        const percentage = (obtained / total) * 100;
        return percentage.toFixed(2);
    },

    /**
     * Get letter grade based on percentage
     * @param {number|string} percentage - Percentage value
     * @returns {string} Letter grade
     */
    getGrade(percentage) {
        if (percentage === null || percentage === undefined || percentage === 'N/A') {
            return 'N/A';
        }
        
        const pct = parseFloat(percentage);
        if (isNaN(pct)) return 'N/A';
        
        if (pct >= 90) return 'A+';
        if (pct >= 80) return 'A';
        if (pct >= 70) return 'B+';
        if (pct >= 60) return 'B';
        if (pct >= 50) return 'C';
        if (pct >= 40) return 'D';
        return 'F';
    },

    /**
     * Get grade color class
     * @param {string} grade - Letter grade
     * @returns {string} CSS class for color
     */
    getGradeColorClass(grade) {
        const colors = {
            'A+': 'grade-excellent',
            'A': 'grade-excellent',
            'B+': 'grade-good',
            'B': 'grade-good',
            'C': 'grade-average',
            'D': 'grade-poor',
            'F': 'grade-fail',
            'N/A': 'grade-na'
        };
        return colors[grade] || 'grade-na';
    },

    /**
     * Get grade color (hex)
     * @param {string} grade - Letter grade
     * @returns {string} Hex color code
     */
    getGradeColor(grade) {
        const colors = {
            'A+': '#10B981',
            'A': '#34D399',
            'B+': '#60A5FA',
            'B': '#93C5FD',
            'C': '#FBBF24',
            'D': '#F97316',
            'F': '#EF4444',
            'N/A': '#6B7280'
        };
        return colors[grade] || '#6B7280';
    },

    // ============================================================
    // TOAST NOTIFICATIONS
    // ============================================================
    /**
     * Show toast notification
     * @param {string} message - Message to display
     * @param {string} type - Type: 'success', 'error', 'warning', 'info'
     * @param {number} duration - Duration in milliseconds (default 3000)
     */
    showToast(message, type = 'info', duration = 3000) {
        // Remove existing toasts
        document.querySelectorAll('.toast-notification').forEach(t => t.remove());
        
        // Create toast container if not exists
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast-notification toast-${type}`;
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'polite');
        
        // Icons for different types
        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };
        
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span class="toast-message">${Validation.sanitizeForDisplay(message)}</span>
            <button class="toast-close" onclick="this.parentElement.remove()" aria-label="Close notification">×</button>
        `;
        
        container.appendChild(toast);
        
        // Trigger show animation
        requestAnimationFrame(() => {
            toast.classList.add('toast-show');
        });
        
        // Auto-remove after duration
        if (duration > 0) {
            setTimeout(() => {
                toast.classList.remove('toast-show');
                toast.classList.add('toast-hide');
                setTimeout(() => toast.remove(), 300);
            }, duration);
        }
        
        return toast;
    },

    // ============================================================
    // LOADING STATES
    // ============================================================
    /**
     * Show loading spinner on element
     * @param {HTMLElement|string} element - Element or element ID
     * @param {string} text - Loading text (optional)
     */
    showLoading(element, text = 'Loading...') {
        const el = typeof element === 'string' ? document.getElementById(element) : element;
        if (!el) return;
        
        el.classList.add('loading');
        el.disabled = true;
        el.dataset.originalContent = el.innerHTML;
        el.innerHTML = `<span class="spinner"></span><span class="loading-text">${text}</span>`;
    },

    /**
     * Hide loading spinner on element
     * @param {HTMLElement|string} element - Element or element ID
     */
    hideLoading(element) {
        const el = typeof element === 'string' ? document.getElementById(element) : element;
        if (!el) return;
        
        el.classList.remove('loading');
        el.disabled = false;
        if (el.dataset.originalContent) {
            el.innerHTML = el.dataset.originalContent;
            delete el.dataset.originalContent;
        }
    },

    /**
     * Show page loading overlay
     * @param {string} containerId - Container element ID (optional, defaults to body)
     */
    showPageLoading(containerId = null) {
        let container = containerId ? document.getElementById(containerId) : document.body;
        if (!container) container = document.body;
        
        // Remove existing overlay
        document.querySelectorAll('.page-loading-overlay').forEach(o => o.remove());
        
        const overlay = document.createElement('div');
        overlay.className = 'page-loading-overlay';
        overlay.innerHTML = `
            <div class="page-loading-spinner">
                <div class="spinner-large"></div>
                <p>Loading...</p>
            </div>
        `;
        
        container.appendChild(overlay);
    },

    /**
     * Hide page loading overlay
     */
    hidePageLoading() {
        document.querySelectorAll('.page-loading-overlay').forEach(o => o.remove());
    },

    // ============================================================
    // UTILITY FUNCTIONS
    // ============================================================
    /**
     * Debounce function calls
     * @param {Function} func - Function to debounce
     * @param {number} delay - Delay in milliseconds
     * @returns {Function} Debounced function
     */
    debounce(func, delay = 300) {
        let timeoutId;
        return function (...args) {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => func.apply(this, args), delay);
        };
    },

    /**
     * Throttle function calls
     * @param {Function} func - Function to throttle
     * @param {number} limit - Time limit in milliseconds
     * @returns {Function} Throttled function
     */
    throttle(func, limit = 300) {
        let inThrottle;
        return function (...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    },

    /**
     * Show confirmation dialog
     * @param {string} message - Confirmation message
     * @param {string} title - Dialog title
     * @param {Object} options - Additional options
     * @returns {Promise<boolean>} User's choice
     */
    async confirmAction(message, title = 'Confirm Action', options = {}) {
        return new Promise((resolve) => {
            // Remove existing modals
            document.querySelectorAll('.confirm-modal').forEach(m => m.remove());
            
            const modal = document.createElement('div');
            modal.className = 'modal-overlay confirm-modal';
            modal.innerHTML = `
                <div class="modal-content confirm-dialog">
                    <h3 class="modal-title">${Validation.sanitizeForDisplay(title)}</h3>
                    <p class="modal-message">${Validation.sanitizeForDisplay(message)}</p>
                    <div class="modal-actions">
                        <button class="btn btn-secondary" id="confirm-cancel">
                            ${options.cancelText || 'Cancel'}
                        </button>
                        <button class="btn ${options.danger ? 'btn-danger' : 'btn-primary'}" id="confirm-yes">
                            ${options.confirmText || 'Confirm'}
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
            // Add animation class
            requestAnimationFrame(() => modal.classList.add('modal-show'));
            
            const cancelBtn = modal.querySelector('#confirm-cancel');
            const confirmBtn = modal.querySelector('#confirm-yes');
            
            const closeModal = (result) => {
                modal.classList.remove('modal-show');
                setTimeout(() => modal.remove(), 200);
                resolve(result);
            };
            
            cancelBtn.onclick = () => closeModal(false);
            confirmBtn.onclick = () => closeModal(true);
            
            // Close on overlay click
            modal.onclick = (e) => {
                if (e.target === modal) closeModal(false);
            };
            
            // Close on Escape key
            const handleEscape = (e) => {
                if (e.key === 'Escape') {
                    closeModal(false);
                    document.removeEventListener('keydown', handleEscape);
                }
            };
            document.addEventListener('keydown', handleEscape);
            
            // Focus confirm button
            confirmBtn.focus();
        });
    },

    // ============================================================
    // PRIORITY & STATUS HELPERS
    // ============================================================
    /**
     * Get priority badge HTML
     * @param {string} priority - Priority level
     * @returns {string} HTML badge string
     */
    getPriorityBadge(priority) {
        const badges = {
            high: { class: 'badge-danger', label: 'High', color: '#EF4444' },
            medium: { class: 'badge-warning', label: 'Medium', color: '#F59E0B' },
            low: { class: 'badge-success', label: 'Low', color: '#10B981' }
        };
        const badge = badges[priority?.toLowerCase()] || badges.medium;
        return `<span class="badge ${badge.class}">${badge.label}</span>`;
    },

    /**
     * Get status badge HTML
     * @param {string} status - Status value
     * @returns {string} HTML badge string
     */
    getStatusBadge(status) {
        const badges = {
            active: { class: 'badge-success', label: 'Active' },
            inactive: { class: 'badge-secondary', label: 'Inactive' }
        };
        const badge = badges[status?.toLowerCase()] || badges.inactive;
        return `<span class="badge ${badge.class}">${badge.label}</span>`;
    },

    /**
     * Format department code to full name
     * @param {string} code - Department code
     * @returns {string} Full department name
     */
    formatDepartment(code) {
        const departments = {
            'CS': 'Computer Science',
            'IT': 'Information Technology',
            'ECE': 'Electronics & Communication',
            'ME': 'Mechanical Engineering',
            'Civil': 'Civil Engineering',
            'EEE': 'Electrical & Electronics'
        };
        return departments[code] || code || 'Unknown';
    },

    // ============================================================
    // DATA EXPORT
    // ============================================================
    /**
     * Export table data to CSV
     * @param {Array} data - Array of objects
     * @param {string} filename - Filename without extension
     * @param {Array} headers - Optional custom headers
     */
    exportToCSV(data, filename = 'export', headers = null) {
        if (!data || !data.length) {
            this.showToast('No data to export', 'warning');
            return;
        }
        
        const headerRow = headers || Object.keys(data[0]);
        const csvContent = [
            headerRow.join(','),
            ...data.map(row => headerRow.map(header => {
                let value = row[header];
                if (value === null || value === undefined) value = '';
                if (typeof value === 'string') {
                    // Escape quotes and wrap in quotes if contains comma or quotes
                    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
                        value = `"${value.replace(/"/g, '""')}"`;
                    }
                }
                return value;
            }).join(','))
        ].join('\n');
        
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().split('T')[0];
        link.href = URL.createObjectURL(blob);
        link.download = `${filename}_${timestamp}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        
        this.showToast('File downloaded successfully', 'success');
    },

    /**
     * Parse CSV file to array of objects
     * @param {File} file - CSV file
     * @returns {Promise<Array>} Parsed data
     */
    async parseCSV(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                try {
                    const text = e.target.result;
                    const lines = text.split(/\r?\n/);
                    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
                    
                    const data = lines.slice(1)
                        .filter(line => line.trim())
                        .map(line => {
                            // Handle quoted values with commas
                            const values = [];
                            let current = '';
                            let inQuotes = false;
                            
                            for (const char of line) {
                                if (char === '"') {
                                    inQuotes = !inQuotes;
                                } else if (char === ',' && !inQuotes) {
                                    values.push(current.trim().replace(/^"|"$/g, ''));
                                    current = '';
                                } else {
                                    current += char;
                                }
                            }
                            values.push(current.trim().replace(/^"|"$/g, ''));
                            
                            const row = {};
                            headers.forEach((header, index) => {
                                row[header] = values[index] || '';
                            });
                            return row;
                        });
                    
                    resolve(data);
                } catch (error) {
                    reject(new Error('Failed to parse CSV file'));
                }
            };
            
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    },

    // ============================================================
    // MISC HELPERS
    // ============================================================
    /**
     * Generate unique ID
     * @returns {string} Unique ID
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    },

    /**
     * Truncate text with ellipsis
     * @param {string} text - Text to truncate
     * @param {number} maxLength - Maximum length
     * @returns {string} Truncated text
     */
    truncateText(text, maxLength = 100) {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength).trim() + '...';
    },

    /**
     * Handle API errors and return user-friendly message
     * SECURITY: Never expose internal error details
     * @param {Error} error - Error object
     * @returns {string} User-friendly error message
     */
    handleApiError(error) {
        // Log for debugging (in production, send to logging service)
        console.error('API Error:', error);
        
        // Return generic message - don't expose internal details
        const genericMessage = 'An error occurred. Please try again.';
        
        if (!error) return genericMessage;
        
        // Check for common Supabase/network errors
        const errorMessage = error.message?.toLowerCase() || '';
        
        if (errorMessage.includes('invalid login credentials')) {
            return 'Invalid email or password';
        }
        if (errorMessage.includes('email not confirmed')) {
            return 'Please verify your email address';
        }
        if (errorMessage.includes('user already registered')) {
            return 'An account with this email already exists';
        }
        if (errorMessage.includes('rate limit') || errorMessage.includes('too many requests')) {
            return 'Too many attempts. Please try again later.';
        }
        if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
            return 'Network error. Please check your connection.';
        }
        if (errorMessage.includes('unauthorized') || errorMessage.includes('401')) {
            return 'Session expired. Please login again.';
        }
        if (errorMessage.includes('forbidden') || errorMessage.includes('403')) {
            return 'You don\'t have permission to perform this action.';
        }
        if (errorMessage.includes('not found') || errorMessage.includes('404')) {
            return 'The requested resource was not found.';
        }
        if (errorMessage.includes('duplicate') || errorMessage.includes('unique')) {
            return 'This record already exists.';
        }
        
        return genericMessage;
    },

    /**
     * Copy text to clipboard
     * @param {string} text - Text to copy
     * @returns {Promise<boolean>} Success status
     */
    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('Copied to clipboard', 'success');
            return true;
        } catch (error) {
            console.error('Copy failed:', error);
            this.showToast('Failed to copy', 'error');
            return false;
        }
    },

    /**
     * Format number with commas
     * @param {number} num - Number to format
     * @returns {string} Formatted number
     */
    formatNumber(num) {
        if (num === null || num === undefined || isNaN(num)) return 'N/A';
        return num.toLocaleString();
    },

    /**
     * Check if element is in viewport
     * @param {HTMLElement} element - Element to check
     * @returns {boolean} Whether element is visible
     */
    isInViewport(element) {
        const rect = element.getBoundingClientRect();
        return (
            rect.top >= 0 &&
            rect.left >= 0 &&
            rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
            rect.right <= (window.innerWidth || document.documentElement.clientWidth)
        );
    },

    /**
     * Scroll to element smoothly
     * @param {string|HTMLElement} element - Element ID or element
     * @param {number} offset - Offset from top (for fixed headers)
     */
    scrollToElement(element, offset = 0) {
        const el = typeof element === 'string' ? document.getElementById(element) : element;
        if (!el) return;
        
        const top = el.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top, behavior: 'smooth' });
    },

    /**
     * Format file size to human-readable
     * @param {number} bytes - File size in bytes
     * @returns {string} Formatted file size
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    /**
     * Get ordinal suffix for number (1st, 2nd, 3rd, etc.)
     * @param {number} n - Number
     * @returns {string} Number with ordinal suffix
     */
    getOrdinal(n) {
        const s = ['th', 'st', 'nd', 'rd'];
        const v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Utils;
}
