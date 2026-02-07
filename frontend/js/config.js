/**
 * Supabase Configuration
 * Secure Student Portal
 * 
 * SECURITY WARNING: 
 * - In production, use environment variables
 * - NEVER commit actual API keys to version control
 * - The anon key is safe to expose (RLS protects data)
 * - NEVER expose the service_role key in frontend
 */

// ============================================================
// SUPABASE CONFIGURATION - Replace with your project credentials
// ============================================================
const SUPABASE_URL = 'https://ovwsbbjpuriuraajvfdh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im92d3NiYmpwdXJpdXJhYWp2ZmRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzAzOTI1MjksImV4cCI6MjA4NTk2ODUyOX0.Ss4iFlUdyZyKly_07qaqnSucXfsR4gRp7vgNHQ2dqqM';

// ============================================================
// Initialize Supabase Client
// ============================================================
let supabaseClient = null;

/**
 * Initialize Supabase client
 * Must be called after Supabase CDN script loads
 * @returns {Object|null} Supabase client instance
 */
function initSupabase() {
    if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
                autoRefreshToken: true,
                persistSession: true,
                detectSessionInUrl: true,
                storage: window.localStorage,
                storageKey: 'student-portal-auth'
            }
        });
        console.log('✓ Supabase client initialized');
        return supabaseClient;
    } else {
        console.error('✗ Supabase library not loaded. Include the CDN script in your HTML.');
        return null;
    }
}

/**
 * Get the Supabase client instance
 * @returns {Object} Supabase client
 */
function getSupabaseClient() {
    if (!supabaseClient) {
        return initSupabase();
    }
    return supabaseClient;
}

// ============================================================
// APPLICATION CONFIGURATION
// ============================================================
const APP_CONFIG = {
    // Application info
    APP_NAME: 'Secure Student Portal',
    VERSION: '1.0.0',
    
    // Backend API URL
    API_URL: 'http://localhost:3000/api',
    
    // Use backend for API calls (set to true for enhanced security)
    USE_BACKEND: true,
    
    // Session Configuration
    SESSION_TIMEOUT: 30 * 60 * 1000,  // 30 minutes in milliseconds
    SESSION_WARNING: 5 * 60 * 1000,   // Warning 5 minutes before timeout
    
    // Rate Limiting Configuration
    MAX_LOGIN_ATTEMPTS: 5,
    LOCKOUT_DURATION: 15 * 60 * 1000, // 15 minutes lockout
    
    // Pagination
    ITEMS_PER_PAGE: 20,
    NOTICES_PER_PAGE: 10,
    
    // Allowed Departments
    DEPARTMENTS: [
        { code: 'CS', name: 'Computer Science' },
        { code: 'IT', name: 'Information Technology' },
        { code: 'ECE', name: 'Electronics & Communication' },
        { code: 'ME', name: 'Mechanical Engineering' },
        { code: 'Civil', name: 'Civil Engineering' },
        { code: 'EEE', name: 'Electrical & Electronics' }
    ],
    
    // Academic Years
    YEARS: [1, 2, 3, 4],
    
    // Semesters
    SEMESTERS: ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 
                'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'],
    
    // Priority Levels
    PRIORITIES: [
        { value: 'low', label: 'Low', color: '#10B981' },
        { value: 'medium', label: 'Medium', color: '#F59E0B' },
        { value: 'high', label: 'High', color: '#EF4444' }
    ],
    
    // Student Status
    STATUS_OPTIONS: [
        { value: 'active', label: 'Active' },
        { value: 'inactive', label: 'Inactive' }
    ],
    
    // Grade Thresholds
    GRADE_THRESHOLDS: [
        { min: 90, grade: 'A+', color: '#10B981' },
        { min: 80, grade: 'A', color: '#34D399' },
        { min: 70, grade: 'B+', color: '#60A5FA' },
        { min: 60, grade: 'B', color: '#93C5FD' },
        { min: 50, grade: 'C', color: '#FBBF24' },
        { min: 40, grade: 'D', color: '#F97316' },
        { min: 0, grade: 'F', color: '#EF4444' }
    ],
    
    // UI Theme Colors
    COLORS: {
        PRIMARY: '#1E40AF',
        SECONDARY: '#0D9488',
        SUCCESS: '#10B981',
        WARNING: '#F59E0B',
        ERROR: '#EF4444',
        INFO: '#3B82F6',
        BACKGROUND: '#F9FAFB',
        TEXT: '#1F2937',
        TEXT_LIGHT: '#6B7280'
    }
};

// ============================================================
// USER ROLES
// ============================================================
const USER_ROLES = {
    STUDENT: 'student',
    ADMIN: 'admin'
};

// ============================================================
// API ENDPOINTS (for optional backend)
// ============================================================
const API_ENDPOINTS = {
    BASE_URL: '', // Set this if using a backend API
    AUTH: {
        LOGIN: '/api/auth/login',
        LOGOUT: '/api/auth/logout',
        VERIFY_OTP: '/api/auth/verify-otp',
        REFRESH: '/api/auth/refresh'
    },
    STUDENT: {
        PROFILE: '/api/student/profile',
        MARKS: '/api/student/marks',
        NOTICES: '/api/student/notices'
    },
    ADMIN: {
        STUDENTS: '/api/admin/students',
        MARKS: '/api/admin/marks',
        NOTICES: '/api/admin/notices'
    }
};

// ============================================================
// Export for module use
// ============================================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { 
        SUPABASE_URL, 
        SUPABASE_ANON_KEY, 
        APP_CONFIG, 
        USER_ROLES,
        API_ENDPOINTS,
        initSupabase, 
        getSupabaseClient 
    };
}
