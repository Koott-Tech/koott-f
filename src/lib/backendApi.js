import { clearAuthData, getStoredToken } from './authStorage';

const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001/api';

// Global refresh token callback - will be set by AuthContext
let globalRefreshTokenCallback = null;

// Function to set the refresh token callback
export const setRefreshTokenCallback = (callback) => {
  globalRefreshTokenCallback = callback;
};

// Request deduplication - prevent duplicate simultaneous requests
const pendingRequests = new Map();

// Regional detection for timeout adjustment
const detectRegion = () => {
  if (typeof window === 'undefined') return 'default';
  
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // Middle East and high-latency regions
    const highLatencyRegions = [
      'Asia/Dubai', 'Asia/Qatar', 'Asia/Kuwait', 'Asia/Bahrain', 
      'Asia/Riyadh', 'Asia/Muscat', 'Asia/Abu_Dhabi', 'Asia/Doha'
    ];
    return highLatencyRegions.some(tz => timezone === tz) ? 'high-latency' : 'default';
  } catch (error) {
    return 'default';
  }
};

// Get timeout based on region and endpoint type
const getTimeoutForRequest = (endpoint) => {
  const isPaymentEndpoint = endpoint.includes('/payment/');
  const isRescheduleEndpoint = endpoint.includes('/reschedule') || endpoint.includes('/reschedule-request');
  const isRecurringBlocksEndpoint = endpoint.includes('/recurring-blocks');
  const isDateBlocksEndpoint = endpoint.includes('/date-blocks')
    || endpoint.includes('/blocking-options');
  const region = detectRegion();
  
  // Payment and reschedule endpoints always get 30s
  if (isPaymentEndpoint || isRescheduleEndpoint) {
    return 30000;
  }
  // Blocks: several Google Calendar calls, a DB upsert, and an availability
  // sync — together these can exceed 15s.
  if (isRecurringBlocksEndpoint || isDateBlocksEndpoint) {
    return 45000;
  }
  // Bulk admin session listing can be slow on large date ranges
  if (endpoint.includes('/admin/sessions/all')) {
    return 60000;
  }
  // Public psychologist availability range: optional ?sync=1 runs GCal sync — must not abort at 15s
  if (endpoint.includes('/availability/psychologist/') && endpoint.includes('/range')) {
    return 60000;
  }
  // Finance month views can touch large historical ranges and Render cold starts.
  if (
    endpoint.includes('/finance/payouts') ||
    endpoint.includes('/finance/commissions') ||
    endpoint.includes('/finance/doctors/')
  ) {
    return 60000;
  }
  
  // High-latency regions get 25s, others get 15s
  return region === 'high-latency' ? 25000 : 15000;
};

// Helper function to handle API responses
const handleResponse = async (response, options = {}) => {
  if (!response.ok) {
    try {
      const error = await response.json();
      
      // Only log errors if not silenced
      if (!options.silent) {
        console.error('Backend API Error Response:', {
          status: response.status,
          statusText: response.statusText,
          // Don't log full error object to avoid exposing sensitive data
          errorMessage: error?.message || error?.error || 'Unknown error',
          // Don't log headers to avoid exposing tokens or sensitive headers
        });
      }
      
      // Handle authentication/authorization errors - auto logout
      // Skip auto-redirect for login/register endpoints (they handle errors themselves)
      const isAuthEndpoint = options.endpoint?.includes('/auth/login') || 
                            options.endpoint?.includes('/auth/register');
      
      // For login/register endpoints, let them handle their own errors (including 400 for validation/duplicate email)
      if (isAuthEndpoint && (response.status === 400 || response.status === 401 || response.status === 403)) {
        // Return the actual error message from the backend for login/register
        const backendError = error?.message || error?.error || 'Authentication failed';
        // Create and throw error immediately - don't let it fall through to other handlers
        // This error will be caught by the outer catch and re-thrown
        const authError = new Error(backendError);
        // Store the error in a way that won't be caught by the parseError handler
        throw authError;
      }
      
      if ((response.status === 401 || response.status === 403) && !isAuthEndpoint) {
        // 403 from CSRF (Origin/Referer check) must not clear auth - it's a config issue, not a session issue.
        // In production, backend returns 403 when ALLOWED_ORIGINS doesn't include the frontend origin.
        const isCsrfFailure = response.status === 403 && (
          (error?.message && (error.message.includes('CSRF') || error.message.includes('ALLOWED_ORIGINS'))) ||
          (error?.error && String(error.error).includes('CSRF'))
        );
        if (isCsrfFailure) {
          throw new Error(error?.message || error?.error || 'CSRF validation failed. Ensure the backend ALLOWED_ORIGINS includes this site\'s URL.');
        }

        // Check if it's a token expiration error
        const isTokenExpired = error.error === 'Token expired' || 
                              error.error === 'bad_jwt' || 
                              error.message?.includes('expired') ||
                              error.message?.includes('token is expired');
        
        // Auth error detected
        
        // Clear auth data
        if (typeof window !== 'undefined') {
          clearAuthData();
          
          // Store error message for auth modal to display
          const errorMsg = isTokenExpired 
            ? 'Your session has expired. Please log in again to continue.' 
            : 'Authentication failed. Please log in again.';
          localStorage.setItem('auth_error', errorMsg);
          
          // Redirect to home - auth modal will be shown by components that need it
          window.location.href = '/';
        }
        
        throw new Error(isTokenExpired ? 'Session expired' : 'Authentication failed');
      }
      
      // Handle empty error responses
      if (!error || Object.keys(error).length === 0) {
        if (response.status === 404) {
          throw new Error('Resource not found');
        } else if (response.status === 204) {
          // No content - this is often successful for DELETE operations
          return null;
        } else if (response.status === 200) {
          // 200 with empty response - this is successful but no data
          return null;
        } else {
          throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
        }
      }
      
      // Preserve backend message and attach validation details for 400 so UI can show them
      const errorMsg = error?.message || error?.error || `HTTP error! status: ${response.status}`;
      const err = new Error(errorMsg);
      // Keep the status and the backend's code (e.g. WITHIN_24H / NEEDS_TEAM) for the UI.
      err.status = response.status;
      if (error?.code) err.code = error.code;
      if (error?.kind) err.kind = error.kind;
      // Field errors { errors: { field: message } } for forms (FormDrawer).
      if (error?.errors && typeof error.errors === 'object' && !Array.isArray(error.errors)) err.errors = error.errors;
      if (response.status === 400 && error?.details && Array.isArray(error.details)) {
        err.details = error.details;
      }
      throw err;
    } catch (parseError) {
      // If this is already an Error object (from our throw above), re-throw it immediately
      // This preserves the original error message from the backend
      if (parseError instanceof Error && parseError.message && !parseError.message.includes('HTTP error')) {
        // This is a valid error we threw - re-throw it as-is
        throw parseError;
      }
      
      // Only log if it's actually a parse error (not an Error we threw)
      if (!(parseError instanceof Error)) {
      console.error('Failed to parse error response:', parseError);
      }
      
      // If JSON parsing fails, provide a more helpful error message
      let errorMessage = `HTTP error! status: ${response.status}`;
      if (response.statusText) {
        errorMessage += ` - ${response.statusText}`;
      }
      
      // Add specific error messages for common status codes
      // But preserve any specific error message we might have
      const isAuthEndpoint = options.endpoint?.includes('/auth/login') || 
                            options.endpoint?.includes('/auth/register');
      
      switch (response.status) {
        case 400:
          // For auth endpoints, preserve the error message we threw earlier
          // The error should have been re-thrown above, but if we reach here, use the error message
          if (isAuthEndpoint) {
            // If parseError is an Error with a message, use it (it should have been re-thrown, but just in case)
            if (parseError instanceof Error && parseError.message && !parseError.message.includes('HTTP error')) {
              errorMessage = parseError.message;
            } else {
              // Fallback: try to get message from the error object if available
          errorMessage = 'Please check your input and try again.';
            }
          } else {
            errorMessage = 'Please check your input and try again.';
          }
          break;
        case 401:
        case 403:
          // Auto logout on auth errors even if parsing fails
          // Skip auto-redirect for login/register endpoints (they handle errors themselves)
          const isAuthEndpointParse = options.endpoint?.includes('/auth/login') || 
                                options.endpoint?.includes('/auth/register');
          if (typeof window !== 'undefined' && !isAuthEndpointParse) {
            clearAuthData();
            localStorage.setItem('auth_error', 'Your session has expired. Please log in again.');
            window.location.href = '/';
          }
          // For login/register endpoints, provide a more helpful message
          if (isAuthEndpointParse) {
            errorMessage = 'Invalid email or password. No account found. Please create a new account.';
          } else {
          errorMessage = 'Authentication required. Please log in again.';
          }
          break;
        case 404:
          errorMessage = 'Resource not found. The requested endpoint does not exist.';
          break;
        case 500:
          errorMessage = 'Internal server error. Please try again later.';
          break;
        case 502:
        case 503:
        case 504:
          errorMessage = 'Service temporarily unavailable. Please try again later.';
          break;
      }
      
      throw new Error(errorMessage);
    }
  }
  
  // Handle successful responses
  try {
    const responseText = await response.text();
    
    // Handle empty responses
    if (!responseText || responseText.trim() === '') {
      return null;
    }
    
    return JSON.parse(responseText);
  } catch (parseError) {
    console.error('Response parsing failed:', parseError);
    throw new Error('Invalid response format from server');
  }
};

// Helper function to make API requests with token refresh support, retry logic, and deduplication
async function apiRequest(endpoint, options = {}) {
  const url = `${BACKEND_BASE_URL}${endpoint}`;
  
  // Request deduplication - prevent duplicate simultaneous requests
  const requestKey = `${endpoint}-${JSON.stringify(options)}`;
  if (pendingRequests.has(requestKey)) {
    return pendingRequests.get(requestKey);
  }
  
  // Get token from localStorage if available
  let token = typeof window !== 'undefined' ? getStoredToken() : null;
  
  const makeRequest = async (authToken, retryCount = 0) => {
    const timeoutMs = getTimeoutForRequest(endpoint);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(authToken && { 'Authorization': `Bearer ${authToken}` }),
        ...options.headers,
      },
      signal: controller.signal,
      ...options,
    };

    try {
      const response = await fetch(url, config);
      clearTimeout(timeoutId);
      
      // If we get a 401 and have a refresh callback, try to refresh the token
      if (response.status === 401 && globalRefreshTokenCallback && authToken) {
        const newToken = await globalRefreshTokenCallback();
        
        if (newToken && newToken !== authToken) {
          // Retry the request with the new token
          const retryConfig = {
            ...config,
            headers: {
              ...config.headers,
              'Authorization': `Bearer ${newToken}`,
            },
          };
          clearTimeout(timeoutId);
          return await fetch(url, retryConfig);
        }
      }
      
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      
      // Better error messages
      if (error.name === 'AbortError') {
        const isNetworkError = typeof navigator !== 'undefined' && !navigator.onLine;
        throw new Error(
          isNetworkError 
            ? 'No internet connection. Please check your network and try again.'
            : `Request timeout after ${timeoutMs}ms. The server may be slow or unreachable. Please try again.`
        );
      }
      
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        // Provide more helpful error message with endpoint info
        const endpointInfo = endpoint ? ` while calling ${endpoint}` : '';
        throw new Error(`Unable to connect to the server${endpointInfo}. Please check if the backend server is running and try again.`);
      }
      
      throw error;
    }
  };

  // Retry logic with exponential backoff — read requests only. A POST/PUT/DELETE that
  // failed with a 5xx or timed out may still have worked on the server (a Razorpay order,
  // a booking, a payment record), so repeating it could create duplicates.
  const method = String(options.method || 'GET').toUpperCase();
  const retryable = method === 'GET' || method === 'HEAD';
  // options.retries caps the 5xx/timeout retries (default 2). The admin shell's
  // background calls pass 0: /api/admin/* is rate limited per person.
  const readRetries = Number.isInteger(options.retries) ? Math.max(0, options.retries) : 2;
  const makeRequestWithRetry = async (authToken, maxRetries = retryable ? readRetries : 0) => {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await makeRequest(authToken, attempt);
        
        // Success or client error (4xx) - don't retry
        if (response.ok || response.status < 500) {
          return response;
        }
        
        // Server error (5xx) - retry
        if (attempt < maxRetries && response.status >= 500) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 5000); // Exponential backoff, max 5s
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        
        return response;
      } catch (error) {
        // Network/timeout errors - retry
        if (attempt < maxRetries && (
          error.message.includes('timeout') || 
          error.message.includes('network') ||
          error.message.includes('Failed to fetch')
        )) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }
  };

  const requestPromise = (async () => {
    try {
      const response = await makeRequestWithRetry(token);
      return await handleResponse(response, { silent: options.silent, endpoint: endpoint });
    } finally {
      // Clean up pending request
      pendingRequests.delete(requestKey);
    }
  })();
  
  // Store pending request
  pendingRequests.set(requestKey, requestPromise);
  
  try {
    return await requestPromise;
  } catch (error) {
    // Only log errors if not silenced
    if (!options.silent) {
      console.error('API Request Failed:', {
        url,
        error: error.message,
        errorType: error.constructor.name,
        errorStack: error.stack,
        fullError: error
      });
    }
    throw error;
  }
}

// Authentication API
export const authApi = {
  // Client registration (only clients can register)
  async registerClient(clientData) {
    return apiRequest('/auth/register/client', {
      method: 'POST',
      body: JSON.stringify(clientData),
    });
  },

  // User login (all user types)
  async login(credentials) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },

  // Get registration information
  async getRegistrationInfo() {
    return apiRequest('/auth/registration-info');
  },

  // Get current user profile
  async getProfile(options = {}) {
    return apiRequest('/auth/profile', options);
  },

  // Update profile picture
  async updateProfilePicture(profilePictureUrl) {
    return apiRequest('/auth/profile-picture', {
      method: 'PUT',
      body: JSON.stringify({ profile_picture_url: profilePictureUrl }),
    });
  },

  // Change password
  async changePassword(passwords) {
    return apiRequest('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify(passwords),
    });
  },

  // Logout
  async logout() {
    return apiRequest('/auth/logout', {
      method: 'POST',
    });
  },

  // Send password reset OTP
  async sendPasswordResetOTP(email) {
    return apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  // Google OAuth login
  async googleLogin(idToken) {
    return apiRequest('/auth/google-login', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  },

  // Reset password with OTP
  async resetPassword(email, otp, newPassword) {
    return apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    });
  },
};

// Client API
export const clientApi = {
  // Get client profile
  async getProfile() {
    return apiRequest('/clients/profile');
  },

  // Update client profile
  async updateProfile(profileData) {
    return apiRequest('/clients/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  },

  // Get client sessions
  async getSessions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/clients/sessions?${queryParams}`);
  },

  // Get single session with summary
  async getSession(sessionId) {
    return apiRequest(`/clients/sessions/${sessionId}`);
  },

  // Book a session
  async bookSession(sessionData) {
    return apiRequest('/clients/book-session', {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  },

  // Cancel a session
  async cancelSession(sessionId) {
    return apiRequest(`/clients/sessions/${sessionId}/cancel`, {
      method: 'PUT',
    });
  },

  // Request reschedule for a session
  async requestReschedule(sessionId) {
    return apiRequest(`/clients/sessions/${sessionId}/reschedule-request`, {
      method: 'POST',
    });
  },

  // Reschedule session with new date/time
  async rescheduleSession(sessionId, rescheduleData) {
    return apiRequest(`/clients/sessions/${sessionId}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify(rescheduleData),
    });
  },

  // Less than 24 h before (or a change only the team can make): ask Operations.
  // kind: 'cancel' | 'reschedule' | 'switch'
  async requestSessionChange(sessionId, kind, note) {
    return apiRequest(`/clients/sessions/${sessionId}/change-request`, {
      method: 'POST',
      body: JSON.stringify({ kind, note: note || undefined }),
    });
  },

  // 24 h or more before a single session: move it to another therapist at a free time.
  async switchTherapist(sessionId, { psychologist_id, new_date, new_time }) {
    return apiRequest(`/clients/sessions/${sessionId}/switch-therapist`, {
      method: 'POST',
      body: JSON.stringify({ psychologist_id, new_date, new_time }),
    });
  },

  // Get free assessment availability for rescheduling
  async getFreeAssessmentAvailabilityForReschedule(sessionId) {
    return apiRequest(`/clients/sessions/${sessionId}/free-assessment-availability`, {
      method: 'GET',
    });
  },

  // Submit session feedback
  async submitSessionFeedback(sessionId, feedbackData) {
    return apiRequest(`/clients/sessions/${sessionId}/feedback`, {
      method: 'POST',
      body: JSON.stringify(feedbackData),
    });
  },

  // A note from the client to their therapist on their own upcoming session
  // (sessions.client_note). An empty note clears it. Answers { id, client_note }.
  async saveSessionNote(sessionId, note) {
    return apiRequest(`/clients/sessions/${sessionId}/note`, {
      method: 'PUT',
      body: JSON.stringify({ note }),
      silent: true,
    });
  },

  // The follow-up nudge on Home: last therapist, last session date and a few free
  // slots with them. Its own fetch rather than apiRequest, whose 401/403 handling signs
  // the visitor out and redirects: a nudge must never do that. Parsed JSON on 2xx,
  // null on anything else (no nudge); auth state is never touched.
  async getFollowUp() {
    try {
      const token = typeof window !== 'undefined' ? getStoredToken() : null;
      const res = await fetch(`${BACKEND_BASE_URL}/clients/follow-up`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  },

  // The client's own refunds, read-only (the admin queue is a different route).
  async getRefunds() {
    return apiRequest('/clients/refunds', { method: 'GET' });
  },

  // Get client packages
  async getClientPackages() {
    return apiRequest('/clients/packages', {
      method: 'GET'
    });
  },

  // Book remaining session from package
  async bookRemainingSession(data) {
    return apiRequest('/clients/book-remaining-session', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Reserve assessment slot for payment
  async reserveAssessmentSlot(data) {
    return apiRequest('/clients/assessments/reserve-slot', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Book assessment session (after payment)
  async bookAssessment(data) {
    return apiRequest('/clients/assessments/book', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Get assessment sessions
  async getAssessmentSessions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    return apiRequest(`/clients/assessments/sessions?${queryParams}`);
  },

  // Reschedule assessment session (client)
  async rescheduleAssessmentSession(assessmentSessionId, data) {
    return apiRequest(`/clients/assessments/sessions/${assessmentSessionId}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Reserve time slot for payment
  async reserveSlot(data) {
    return apiRequest('/clients/reserve-slot', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Get available psychologists
  async getPsychologists(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/clients/psychologists?${queryParams}`);
  },

  // Get client receipts
  async getReceipts() {
    return apiRequest('/clients/receipts');
  },

  // What the client paid and what came back (only money actually taken), newest first.
  async getPayments() {
    return apiRequest('/clients/payments');
  },

  // The server-built Google Calendar link for one of the client's sessions: { data: { google, ics } }.
  async getSessionCalendarLink(sessionId) {
    return apiRequest(`/clients/sessions/${sessionId}/calendar`);
  },

  // Download one of the client's sessions as a .ics file (Apple / Outlook calendars).
  async downloadSessionIcs(sessionId) {
    const token = getStoredToken();
    if (!token) {
      throw new Error('No authentication token found');
    }

    let response;
    try {
      response = await fetch(`${BACKEND_BASE_URL}/clients/sessions/${sessionId}/calendar.ics`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` },
      });
    } catch {
      // A network failure surfaces as a bare TypeError ("Failed to fetch").
      throw new Error('Couldn\u2019t reach Koott. Check your connection and try again.');
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Failed to download the calendar file' }));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'koott-session.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    return { success: true };
  },

  // Download receipt (returns blob for PDF download)
  async downloadReceipt(receiptId) {
    const token = getStoredToken();
    if (!token) {
      throw new Error('No authentication token found');
    }

    // Use BACKEND_BASE_URL which already includes /api, so just add the path
    const response = await fetch(`${BACKEND_BASE_URL}/clients/receipts/${receiptId}/download`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Failed to download receipt' }));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    // Check if response is a PDF (content-type: application/pdf)
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/pdf')) {
      // Return blob for PDF download
      const blob = await response.blob();
      return { success: true, blob, contentType: 'application/pdf' };
    } else {
      // Fallback: try to parse as JSON (for legacy responses with downloadUrl)
      const data = await response.json();
      return data;
    }
  },

  // Get receipt by Razorpay order ID
  async getReceiptByOrderId(orderId) {
    // Add cache-busting timestamp to prevent stale data
    const timestamp = Date.now();
    return apiRequest(`/clients/receipts/order/${orderId}?_t=${timestamp}`);
  },
};

// Psychologist API
export const psychologistApi = {
  // Get psychologist profile
  async getProfile() {
    return apiRequest('/psychologists/profile');
  },

  // Update psychologist profile
  async updateProfile(profileData) {
    return apiRequest('/psychologists/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  },

  // Get psychologist sessions
  async getSessions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/psychologists/sessions?${queryParams}`);
  },

  // Get client's completed session history (for History popup). Private notes only for sessions conducted by current psychologist.
  async getClientSessionHistory(clientId) {
    return apiRequest(`/psychologists/clients/${encodeURIComponent(clientId)}/session-history`);
  },

  // Get monthly stats (completed and upcoming sessions)
  async getMonthlyStats() {
    return apiRequest('/psychologists/stats/monthly');
  },

  // Update session (notes, summary, status)
  async updateSession(sessionId, updateData) {
    return apiRequest(`/psychologists/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(updateData),
    });
  },

  // Complete session with summary, report, and notes
  async completeSession(sessionId, sessionData) {
    return apiRequest(`/psychologists/sessions/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  },

  // Upload session completion attachment (psychologist)
  async uploadAttachment(file) {
    const url = `${BACKEND_BASE_URL}/psychologists/upload/file`;
    const token = typeof window !== 'undefined' ? getStoredToken() : null;
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(token && { 'Authorization': `Bearer ${token}` }),
      },
      body: formData,
    });
    const result = await handleResponse(response);
    return result;
  },

  // Mark session as no-show
  async markSessionAsNoShow(sessionId, reason = '') {
    return apiRequest(`/psychologists/sessions/${sessionId}/no-show`, {
      method: 'PUT',
      body: JSON.stringify({ reason }),
    });
  },

  // Delete regular session
  async deleteSession(sessionId) {
    return apiRequest(`/psychologists/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },

  // Schedule pending assessment session
  async scheduleAssessmentSession(assessmentSessionId, scheduleData) {
    return apiRequest(`/psychologists/assessment-sessions/${assessmentSessionId}/schedule`, {
      method: 'POST',
      body: JSON.stringify(scheduleData),
    });
  },

  // Delete assessment session
  async deleteAssessmentSession(assessmentSessionId) {
    return apiRequest(`/psychologists/assessment-sessions/${assessmentSessionId}`, {
      method: 'DELETE',
    });
  },

  // Reschedule assessment session (psychologist)
  async rescheduleAssessmentSession(assessmentSessionId, data) {
    return apiRequest(`/psychologists/assessment-sessions/${assessmentSessionId}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // ── Private note password ──────────────────────────────
  async getPrivateNotePasswordStatus() {
    return apiRequest('/psychologists/private-notes/status');
  },
  async setupPrivateNotePassword(password) {
    return apiRequest('/psychologists/private-notes/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
  async changePrivateNotePassword(currentPassword, newPassword) {
    return apiRequest('/psychologists/private-notes/change', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  async verifyPrivateNotePassword(password) {
    return apiRequest('/psychologists/private-notes/verify', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
  async resetPrivateNotePassword(loginPassword, newPassword) {
    return apiRequest('/psychologists/private-notes/reset', {
      method: 'POST',
      body: JSON.stringify({ loginPassword, newPassword }),
    });
  },

  // Get availability
  async getAvailability(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/psychologists/availability?${queryParams}`);
  },

  // Update availability
  async updateAvailability(availabilityData) {
    return apiRequest('/psychologists/availability', {
      method: 'PUT',
      body: JSON.stringify(availabilityData),
    });
  },

  // Add new availability
  async addAvailability(availabilityData) {
    return apiRequest('/psychologists/availability', {
      method: 'POST',
      body: JSON.stringify(availabilityData),
    });
  },

  // Delete availability
  async deleteAvailability(availabilityId) {
    return apiRequest(`/psychologists/availability/${availabilityId}`, {
      method: 'DELETE',
    });
  },

  // The hours this therapist can block, cut from their own working hours.
  async getBlockingOptions() {
    return apiRequest('/psychologists/blocking-options');
  },

  // Date blocks (e.g. block the 3rd of November - that one date)
  async getDateBlocks() {
    return apiRequest('/psychologists/date-blocks');
  },
  async addDateBlock(data) {
    return apiRequest('/psychologists/date-blocks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async deleteDateBlock(blockId) {
    return apiRequest(`/psychologists/date-blocks/${blockId}`, {
      method: 'DELETE',
    });
  },

  // Weekly blocks (e.g. block every Sunday - repeats for the next six months)
  async getRecurringBlocks() {
    return apiRequest('/psychologists/recurring-blocks');
  },
  async addRecurringBlock(data) {
    return apiRequest('/psychologists/recurring-blocks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async deleteRecurringBlock(blockId) {
    return apiRequest(`/psychologists/recurring-blocks/${blockId}`, {
      method: 'DELETE',
    });
  },

  // Get Google Calendar events
  async getGoogleCalendarEvents(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/psychologists/google-calendar/events?${queryParams}`);
  },

  // Get notifications
  async getNotifications(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/notifications?${queryParams}`);
  },

  // Get unread notification count
  async getUnreadNotificationCount() {
    return apiRequest('/notifications/unread-count');
  },

  // Mark notification as read
  async markNotificationAsRead(notificationId) {
    return apiRequest(`/notifications/${notificationId}/read`, {
      method: 'PUT',
    });
  },

  // Mark all notifications as read
  async markAllNotificationsAsRead() {
    return apiRequest('/notifications/mark-all-read', {
      method: 'PUT',
    });
  },

  // Delete notification
  async deleteNotification(notificationId) {
    return apiRequest(`/notifications/${notificationId}`, {
      method: 'DELETE',
    });
  },
};

// Admin API
/**
 * One request that never signs the person out: apiRequest clears the session
 * on any 401/403, but some admin endpoints answer 403 by design (history for
 * Operations, undoing someone else's change). A 401 tries the token refresh
 * once. No retries (the admin API is rate limited per person).
 * Resolves the parsed body. Throws an Error with err.status (0: unreachable),
 * and err.code / err.errors when the backend sends them.
 */
async function requestWithoutSignOut(endpoint, { method = 'GET', body, fallbackMessage } = {}) {
  const url = `${BACKEND_BASE_URL}${endpoint}`;
  const send = (token) => fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const token = typeof window !== 'undefined' ? getStoredToken() : null;
  let response;
  try {
    response = await send(token);
    if (response.status === 401 && globalRefreshTokenCallback && token) {
      const newToken = await globalRefreshTokenCallback();
      if (newToken && newToken !== token) response = await send(newToken);
    }
  } catch {
    const err = new Error('Couldn’t reach the server.');
    err.status = 0;
    throw err;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.success === false) {
    const err = new Error(data?.message || data?.error || fallbackMessage?.(response.status) || `Request failed (${response.status})`);
    err.status = response.status;
    if (data?.code) err.code = data.code;
    if (data?.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) err.errors = data.errors;
    throw err;
  }
  return data;
}

export const adminApi = {
  // ----- Admin shell (redesign S1.4-S1.6) -----------------------------------
  // One request each, no retries and no console noise: these run in the
  // background of every admin page and share the per-person admin rate limit.

  /** { success, data: { tasksOpen, inboxUnread, rescheduleRequests, leadsToCall, sessionsToMark } } */
  async getNavCounts() {
    return apiRequest('/admin/nav-counts', { retries: 0, silent: true });
  },

  /** { success, data: { items: [{ key, type, title, subtitle, createdAt, href, seen }] } } */
  async getInbox() {
    return apiRequest('/admin/inbox', { retries: 0, silent: true });
  },

  /** Body { keys: ['<type>:<uuid>', ...] } or { all: true }. 503 until migration 0038 is applied. */
  async markInboxSeen(body) {
    return apiRequest('/admin/inbox/seen', { method: 'POST', body: JSON.stringify(body), silent: true });
  },

  /** { success, data: { clients, bookings, leads, therapists } }, up to 5 each. */
  async searchAdmin(q) {
    return apiRequest(`/admin/search?q=${encodeURIComponent(q)}`, { retries: 0, silent: true });
  },

  /**
   * A list endpoint's CSV export (redesign S2.1): GET `endpoint` (with its
   * filters and format=csv) carrying the auth header, one request, no retries.
   * Resolves { blob, filename }; the filename comes from Content-Disposition.
   */
  async downloadCsv(endpoint, fallbackName = 'export.csv') {
    const url = `${BACKEND_BASE_URL}${endpoint}`;
    const get = (token) => fetch(url, {
      headers: { Accept: 'text/csv', ...(token && { Authorization: `Bearer ${token}` }) },
    });
    const token = typeof window !== 'undefined' ? getStoredToken() : null;
    let response = await get(token);
    if (response.status === 401 && globalRefreshTokenCallback && token) {
      const newToken = await globalRefreshTokenCallback();
      if (newToken && newToken !== token) response = await get(newToken);
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message || body?.error || `Export failed (${response.status})`);
    }
    const disposition = response.headers.get('content-disposition') || '';
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    const filename = match ? decodeURIComponent(match[1]) : fallbackName;
    return { blob: await response.blob(), filename };
  },

  // ----- Saved views (redesign S2.3) ----------------------------------------
  // View = { id, page, name, filters, position, created_at }. Until migration
  // 0039 is applied the list says setupNeeded: true and the writes answer 503.
  // Errors keep err.status (409: duplicate name).

  /** { success, data: { page, shared: [SharedView], mine: [View], setupNeeded? } } */
  async listViews(page) {
    return apiRequest(`/admin/views?page=${encodeURIComponent(page)}`, { retries: 0, silent: true });
  },

  /** Body { page, name, filters, position? } → { success, data: View } (201). */
  async createView(body) {
    return apiRequest('/admin/views', { method: 'POST', body: JSON.stringify(body), silent: true });
  },

  /** Body { name?, filters?, position? } → { success, data: { view: View, mine: [View] } }. */
  async updateView(id, body) {
    return apiRequest(`/admin/views/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body), silent: true });
  },

  /** → { success, data: { deleted: id } } */
  async deleteView(id) {
    return apiRequest(`/admin/views/${encodeURIComponent(id)}`, { method: 'DELETE', silent: true });
  },

  // ----- Record history and undo (redesign S2.6, S2.7) ---------------------

  /**
   * A record's audit trail: GET /leads/access-log?record=<id>, one request, no
   * retries. Resolves [Entry] (newest first, max 300; see HistorySection).
   * Fetched directly rather than through apiRequest: that one signs the person
   * out on any 403, and this endpoint answers 403 to Operations by design.
   * Errors carry err.status (403: not allowed to see history).
   * resource narrows it to one kind of record ('client' | 'lead' | 'session' |
   * 'staff'), e.g. a staff member's role changes on Roles and access.
   */
  async getRecordHistory(recordId, { resource } = {}) {
    const qs = `record=${encodeURIComponent(recordId)}${resource ? `&resource=${encodeURIComponent(resource)}` : ''}`;
    const body = await requestWithoutSignOut(`/leads/access-log?${qs}`, {
      fallbackMessage: (status) => `History failed to load (${status})`,
    });
    return body?.data?.entries ?? body?.entries ?? [];
  },

  /**
   * Undo a session change: POST /admin/sessions/:id/revert { field, to } with
   * field 'status' | 'psychologist_id'. Resolves { session, reverted, meetLinkRecreated? }.
   * A 409 throws with the server's message and err.code (nothing_to_undo,
   * already_undone, not_undoable, too_late, not_previous_value, changed_since,
   * slot_taken) and err.status, so a useUndoable inverse's toast shows it.
   * Not through apiRequest: the backend answers 403 when an Operations user
   * undoes someone else's change, and apiRequest signs out on any 403.
   */
  async revertSession(sessionId, { field, to }) {
    const res = await requestWithoutSignOut(`/admin/sessions/${encodeURIComponent(sessionId)}/revert`, {
      method: 'POST',
      body: { field, to },
      fallbackMessage: () => 'Couldn’t undo that.',
    });
    return res?.data ?? res;
  },

  /**
   * The client drawer's bundle (redesign S3.2): GET /admin/clients/:id/summary,
   * :id = clients.id or users.id. Admins and Operations. One request, no
   * retries, never signs out (a 403/404 stays in the drawer). Each call logs a
   * 'viewed client' access, so callers cache it (useClientSummary: 30 s).
   * Resolves data { client, stats, nextSession, packages, recentSessions,
   * payments, notes, leadSource, timeline }; errors carry err.status.
   */
  async getClientSummary(id) {
    const body = await requestWithoutSignOut(`/admin/clients/${encodeURIComponent(id)}/summary`, {
      fallbackMessage: (status) => (status === 404 ? 'Client not found.' : `The client failed to load (${status})`),
    });
    return body?.data ?? null;
  },

  /**
   * Home's numbers (redesign S3.3): GET /admin/metrics?from&to (IST days,
   * both included; admins and superadmins). One request, no retries, quiet;
   * callers cache it (useMetrics: 60 s per period). Resolves the answer
   * { success, data: { period, previous, kpis, funnel, utilisation } }.
   */
  async getMetrics({ from, to } = {}) {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const query = qs.toString();
    return apiRequest(`/admin/metrics${query ? `?${query}` : ''}`, { retries: 0, silent: true });
  },

  /**
   * Therapists for a filter's options (Bookings, redesign S3.1): one
   * background request, no retries (the admin API is rate limited per person).
   */
  async getTherapistOptions() {
    return apiRequest('/admin/psychologists?limit=1000', { retries: 0, silent: true });
  },

  // Get all users
  async getUsers(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/admin/users?${queryParams}`);
  },

  // Get all psychologists directly from psychologists table
  async getPsychologists(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/admin/psychologists?${queryParams}`);
  },

  // Lazily fetch sessions/bookings for a single psychologist from the doctors action menu
  async getPsychologistBookingDetails(psychologistId, params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') queryParams.append(key, value);
    });

    const queryString = queryParams.toString();
    return apiRequest(`/admin/psychologists/${psychologistId}/booking-details${queryString ? `?${queryString}` : ''}`);
  },

  // Get user details
  async getUserDetails(userId) {
    return apiRequest(`/admin/users/${userId}`);
  },

  // Update user role
  async updateUserRole(userId, newRole) {
    return apiRequest(`/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ new_role: newRole }),
    });
  },

  // Deactivate user
  async deactivateUser(userId, reason) {
    return apiRequest(`/admin/users/${userId}/deactivate`, {
      method: 'PUT',
      body: JSON.stringify({ reason }),
    });
  },

  // Get platform statistics
  async getPlatformStats(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    const queryString = queryParams.toString();
    const endpoint = queryString ? `/admin/stats/platform?${queryString}` : '/admin/stats/platform';
    return apiRequest(endpoint);
  },

  // Search users
  async searchUsers(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/admin/search/users?${queryParams}`);
  },

  // Create psychologist (admin only)
  async createPsychologist(psychologistData) {
    return apiRequest('/admin/psychologists', {
      method: 'POST',
      body: JSON.stringify(psychologistData),
    });
  },

  // Update psychologist (admin only)
  async updatePsychologist(psychologistId, psychologistData) {
    return apiRequest(`/admin/psychologists/${psychologistId}`, {
      method: 'PUT',
      body: JSON.stringify(psychologistData),
    });
  },

  // Upload image (admin). Optional `bucket` targets a specific storage bucket
  // (allowlist on backend: 'profile-pictures' default, 'manual-bookings' for payment proofs, etc.)
  async uploadImage(file, options = {}) {
    const url = `${BACKEND_BASE_URL}/admin/upload/image`;
    const token = typeof window !== 'undefined' ? getStoredToken() : null;
    const formData = new FormData();
    formData.append('file', file);
    if (options.bucket) formData.append('bucket', options.bucket);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(token && { 'Authorization': `Bearer ${token}` }),
      },
      body: formData,
    });
    const result = await handleResponse(response);
    return result;
  },

  // Upload document (admin). E.g. event materials (PDF, PPTX)
  async uploadDocument(file) {
    const url = `${BACKEND_BASE_URL}/admin/upload/document`;
    const token = typeof window !== 'undefined' ? getStoredToken() : null;
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(token && { 'Authorization': `Bearer ${token}` }),
      },
      body: formData,
    });
    const result = await handleResponse(response);
    return result;
  },

  // Delete psychologist (admin only)
  async deletePsychologist(psychologistId) {
    return apiRequest(`/admin/psychologists/${psychologistId}`, {
      method: 'DELETE',
    });
  },

  // Create packages for psychologist (admin only)
  async createPsychologistPackages(psychologistId, packagesData) {
    return apiRequest(`/admin/psychologists/${psychologistId}/packages`, {
      method: 'POST',
      body: JSON.stringify(packagesData),
    });
  },

  // Create user (admin only)
  async createUser(userData) {
    return apiRequest('/admin/users', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  // Update user (admin only)
  async updateUser(userId, userData) {
    return apiRequest(`/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    });
  },

  // Delete user (admin only)
  async deleteUser(userId) {
    return apiRequest(`/admin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  // Transfer a platform session to a different therapist (optionally with a new date/time,
  // and an extra amount collected: transfer_fee_amount / _method / _receipt_url, which
  // the server records as a payment).
  async transferSession(sessionId, {
    new_psychologist_id, new_date, new_time, new_duration,
    transfer_fee_amount, transfer_fee_method, transfer_fee_receipt_url,
  }) {
    return apiRequest(`/admin/sessions/${sessionId}/transfer`, {
      method: 'POST',
      body: JSON.stringify({
        new_psychologist_id, new_date, new_time, new_duration,
        transfer_fee_amount, transfer_fee_method, transfer_fee_receipt_url,
      }),
    });
  },

  // Reschedule session
  async rescheduleSession(sessionId, rescheduleData) {
    const mappedData = {
      // Admin backend expects updateSession payload keys
      scheduled_date: rescheduleData?.new_date || rescheduleData?.scheduled_date,
      scheduled_time: rescheduleData?.new_time || rescheduleData?.scheduled_time,
      // Keep status aligned with admin reschedule action
      status: rescheduleData?.status || 'rescheduled',
      ...(rescheduleData?.reason ? { reason: rescheduleData.reason } : {}),
      // No-show reschedule fee (only present when rescheduling a no-show session).
      ...(rescheduleData?.noshow_fee_amount !== undefined ? {
        noshow_fee_amount: rescheduleData.noshow_fee_amount,
        noshow_fee_method: rescheduleData.noshow_fee_method,
        noshow_fee_receipt_url: rescheduleData.noshow_fee_receipt_url,
      } : {}),
    };

    return apiRequest(`/admin/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(mappedData),
    });
  },

  // Update session payment details
  async updateSessionPayment(sessionId, paymentData) {
    return apiRequest(`/admin/sessions/${sessionId}/payment`, {
      method: 'PUT',
      body: JSON.stringify(paymentData),
    });
  },

  // Update session (comprehensive - all fields)
  async updateSession(sessionId, sessionData) {
    return apiRequest(`/admin/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(sessionData),
    });
  },

  // Complete session (admin - for free assessments and regular sessions)
  async completeSession(sessionId, sessionData) {
    return apiRequest(`/admin/sessions/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  },

  // Get psychologist availability for reschedule
  // `type` ('individual' | 'couple') cuts the free starts by session length;
  // `excludeSessionId` frees the slot of the session being rescheduled.
  // Weekly working hours per therapist (IST) — slots are cut from these
  async getWorkingHours(psychologistId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/working-hours`);
  },

  async saveWorkingHours(psychologistId, workingHours) {
    return apiRequest(`/admin/psychologists/${psychologistId}/working-hours`, {
      method: 'PUT',
      body: JSON.stringify({ workingHours }),
    });
  },

  // Blocking a therapist's time on their behalf. The therapist dashboard calls
  // the same endpoints under /psychologists, for whoever is signed in.
  async getBlockingOptions(psychologistId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/blocking-options`);
  },
  async getDateBlocks(psychologistId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/date-blocks`);
  },
  async addDateBlock(psychologistId, data) {
    return apiRequest(`/admin/psychologists/${psychologistId}/date-blocks`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async deleteDateBlock(psychologistId, blockId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/date-blocks/${blockId}`, {
      method: 'DELETE',
    });
  },
  async getRecurringBlocks(psychologistId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/recurring-blocks`);
  },
  async addRecurringBlock(psychologistId, data) {
    return apiRequest(`/admin/psychologists/${psychologistId}/recurring-blocks`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async deleteRecurringBlock(psychologistId, blockId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/recurring-blocks/${blockId}`, {
      method: 'DELETE',
    });
  },

  // Psychiatrist consultation pricing: { price15, price30, bundles: [{ sessions, price }] }
  async getPsychiatryPricing(psychologistId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/psychiatry-pricing`);
  },

  async savePsychiatryPricing(psychologistId, pricing) {
    return apiRequest(`/admin/psychologists/${psychologistId}/psychiatry-pricing`, {
      method: 'PUT',
      body: JSON.stringify(pricing),
    });
  },

  // Therapist groups (A, B, C …) — internal, one group per therapist
  async getTherapistGroups() {
    return apiRequest('/admin/therapist-groups');
  },

  async createTherapistGroup(group) {
    return apiRequest('/admin/therapist-groups', { method: 'POST', body: JSON.stringify(group) });
  },

  async updateTherapistGroup(groupId, group) {
    return apiRequest(`/admin/therapist-groups/${groupId}`, { method: 'PUT', body: JSON.stringify(group) });
  },

  async deleteTherapistGroup(groupId) {
    return apiRequest(`/admin/therapist-groups/${groupId}`, { method: 'DELETE' });
  },

  // Booking-page card order: { pattern: [groupId, …], repeat } — response includes a preview
  async getListingPattern() {
    return apiRequest('/admin/therapist-listing-pattern');
  },

  async saveListingPattern(pattern, repeat = true) {
    return apiRequest('/admin/therapist-listing-pattern', {
      method: 'PUT',
      body: JSON.stringify({ pattern, repeat }),
    });
  },

  // Booking-flow leads: numbers verified by WhatsApp code, booked or not
  async getBookingLeads({ status = 'all', q = '' } = {}) {
    const params = new URLSearchParams({ status });
    if (q) params.set('q', q);
    return apiRequest(`/admin/booking-leads?${params}`);
  },

  async setTherapistGroup(psychologistId, groupId) {
    return apiRequest(`/admin/psychologists/${psychologistId}/therapist-group`, {
      method: 'PUT',
      body: JSON.stringify({ groupId: groupId || null }),
    });
  },

  /**
   * One day's free start times for a therapist (the Bookings forms, redesign
   * S3.1): GET /admin/psychologists/:id/availability for that date. No
   * retries (the admin API is rate limited per person); callers cache it.
   */
  async getFreeTimes(psychologistId, date, { type, excludeSessionId } = {}) {
    const q = new URLSearchParams({ startDate: date, endDate: date });
    if (type) q.set('type', type);
    if (excludeSessionId) q.set('excludeSessionId', excludeSessionId);
    return apiRequest(`/admin/psychologists/${encodeURIComponent(psychologistId)}/availability?${q}`, {
      retries: 0,
      silent: true,
    });
  },

  /** Clients matching a name or email (the Bookings forms' client picker). No retries. */
  async searchClients(search = '', { limit = 100 } = {}) {
    const q = new URLSearchParams({ role: 'client', limit: String(limit), light: '1' });
    if (search) q.set('search', search);
    return apiRequest(`/admin/users?${q}`, { retries: 0, silent: true });
  },

  async getPsychologistAvailabilityForReschedule(psychologistId, startDate, endDate, { type, excludeSessionId } = {}) {
    const extra = `${type ? `&type=${type}` : ''}${excludeSessionId ? `&excludeSessionId=${excludeSessionId}` : ''}`;
    return apiRequest(`/admin/psychologists/${psychologistId}/availability?startDate=${startDate}&endDate=${endDate}${extra}`);
  },

  // Get all reschedule requests
  async getRescheduleRequests(status) {
    const query = status ? `?status=${status}` : '';
    return apiRequest(`/admin/reschedule-requests${query}`);
  },

  // Handle reschedule request (approve/reject) - admin
  async handleRescheduleRequest(notificationId, action, reason = '') {
    return apiRequest(`/admin/reschedule-requests/${notificationId}`, {
      method: 'PUT',
      body: JSON.stringify({ action, reason }),
    });
  },

  // Approve assessment reschedule request
  async approveAssessmentRescheduleRequest(notificationId, data) {
    return apiRequest(`/admin/reschedule-requests/assessment/${notificationId}/approve`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Reschedule assessment session (admin)
  async rescheduleAssessmentSession(assessmentSessionId, data) {
    return apiRequest(`/admin/assessment-sessions/${assessmentSessionId}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Delete assessment session (admin)
  async deleteAssessmentSession(assessmentSessionId) {
    return apiRequest(`/admin/assessment-sessions/${assessmentSessionId}`, {
      method: 'DELETE',
    });
  },

  // Set availability for a psychologist (admin)
  async setPsychologistAvailability({ psychologist_id, date, time_slots, is_available = true }) {
    return apiRequest('/availability/set', {
      method: 'POST',
      body: JSON.stringify({ psychologist_id, date, time_slots, is_available })
    });
  },

  // Get psychologist calendar events
  async getPsychologistCalendarEvents(psychologistId, startDate, endDate) {
    return apiRequest(`/admin/psychologists/${psychologistId}/calendar-events?startDate=${startDate}&endDate=${endDate}`);
  },

  /** Paginated admin booking list, straight from `sessions`. */
  async getAdminBookings(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      queryParams.append(key, String(value));
    });
    const q = queryParams.toString();
    return apiRequest(`/admin/sessions/all${q ? `?${q}` : ''}`);
  },

  /** Get a single session by id. */
  async getAdminBookingDetails(id) {
    return apiRequest(`/admin/sessions/${id}`);
  },

  /** Edit a booking. */
  async editAdminBooking(id, updates) {
    return apiRequest(`/admin/sessions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  /** Delete a booking. */
  async deleteAdminBooking(id) {
    return apiRequest(`/admin/sessions/${id}`, {
      method: 'DELETE',
    });
  },

  /** Mark a booking as completed. */
  async completeAdminBooking(id) {
    return apiRequest(`/admin/sessions/${id}/complete`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /**
   * Admin / Operations: mark a session as a no-show and say whose — 'client' (didn't join) or
   * 'therapist' (didn't join; a fine is planned). Status stays no_show either way.
   */
  async markNoShow(id, noShowBy = 'client') {
    return apiRequest(`/admin/sessions/${id}/no-show`, {
      method: 'PUT',
      body: JSON.stringify({ no_show_by: noShowBy === 'therapist' ? 'therapist' : 'client' }),
    });
  },

  /** Mark a booking as no-show. */
  async noShowAdminBooking(id) {
    return apiRequest(`/admin/sessions/${id}/no-show`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /** Cancel a session (any source) and mark as refunded. Removes the Google Calendar event. */
  async cancelRefundSession(sessionId) {
    return apiRequest(`/admin/sessions/${sessionId}/cancel-refund`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /** Put a platform session on hold WITHOUT refund — frees the slot, keeps it reschedulable. */
  async cancelOnlySession(sessionId) {
    return apiRequest(`/admin/sessions/${sessionId}/cancel-only`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /** Finance: mark manual/admin session payment as verified. */
  async verifyPayment(sessionId) {
    return apiRequest(`/admin/sessions/${sessionId}/verify-payment`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /** Cancel a booking and mark as refunded. Removes the Google Calendar event. */
  async cancelRefundAdminBooking(id) {
    return apiRequest(`/admin/sessions/${id}/cancel-refund`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  // Create manual booking (admin only)
  async createManualBooking(bookingData) {
    return apiRequest('/admin/bookings/manual', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
  },

  // Create a manual PACKAGE booking — schedules all N sessions upfront (one payment,
  // N sessions each with calendar event + Meet link + email/WhatsApp).
  async createManualPackageBooking(bookingData) {
    return apiRequest('/admin/bookings/manual-package', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
  },

  // Create record-only booking (admin only): session record only, no Meet, no notifications
  async createRecordOnlyBooking(bookingData) {
    return apiRequest('/admin/bookings/record-only', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
  },

  // Record-only PACKAGE: record N already-happened package sessions, rest bookable later.
  async createRecordOnlyPackage(data) {
    return apiRequest('/admin/bookings/record-only-package', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Book the next session of a client's package.
  // package_group_id = the purchase the clicked session belongs to, so the new session
  // joins THAT purchase (a client can have two purchases of the same plan).
  async bookPackageNextSession({ client_id, package_id, package_group_id, scheduled_date, scheduled_time, duration_minutes }) {
    return apiRequest('/admin/bookings/book-package-next-session', {
      method: 'POST',
      body: JSON.stringify({ client_id, package_id, package_group_id, scheduled_date, scheduled_time, duration_minutes }),
    });
  },

  /** Therapist roster with booking counts / latest activity. Optional { dateFrom, dateTo }. */
  async getTherapistsSummary(params = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') return;
      q.append(k, String(v));
    });
    const qs = q.toString();
    return apiRequest(`/admin/therapists/summary${qs ? `?${qs}` : ''}`);
  },

  // Get packages with remaining sessions (admin only - for Packages tab)
  async getPackagesWithRemaining() {
    return apiRequest('/admin/bookings/packages-with-remaining');
  },

  // Stable A/B/C labels for clients with multiple packages from the same therapist.
  // Returns { labels: { "<clientId>|<psychId>": { "<groupId>": "A", ... } } }.
  async getPackageLabels() {
    return apiRequest('/admin/bookings/package-labels');
  },

  // Free Assessment Timeslots API
  async getFreeAssessmentTimeslots() {
    return apiRequest('/free-assessment-timeslots');
  },

  async createFreeAssessmentTimeslot(timeslotData) {
    return apiRequest('/free-assessment-timeslots', {
      method: 'POST',
      body: JSON.stringify(timeslotData),
    });
  },

  async updateFreeAssessmentTimeslot(id, timeslotData) {
    return apiRequest(`/free-assessment-timeslots/${id}`, {
      method: 'PUT',
      body: JSON.stringify(timeslotData),
    });
  },

  async deleteFreeAssessmentTimeslot(id) {
    return apiRequest(`/free-assessment-timeslots/${id}`, {
      method: 'DELETE',
    });
  },

  async bulkCreateFreeAssessmentTimeslots(timeslotsData) {
    return apiRequest('/free-assessment-timeslots/bulk', {
      method: 'POST',
      body: JSON.stringify(timeslotsData),
    });
  },

  async bulkUpdateFreeAssessmentTimeslots(timeslotsData) {
    return apiRequest('/free-assessment-timeslots/bulk/update', {
      method: 'PUT',
      body: JSON.stringify(timeslotsData),
    });
  },

  async getDateConfigsRange(startDate, endDate) {
    return apiRequest(`/free-assessment-timeslots/date-configs-range?startDate=${startDate}&endDate=${endDate}`);
  },

  async createDateConfig(dateConfigData) {
    return apiRequest('/free-assessment-timeslots/date-config', {
      method: 'POST',
      body: JSON.stringify(dateConfigData),
    });
  },

  async getDateConfig(date) {
    return apiRequest(`/free-assessment-timeslots/date-config/${date}`);
  },

  async deleteDateConfig(date) {
    return apiRequest(`/free-assessment-timeslots/date-config/${date}`, {
      method: 'DELETE',
    });
  },

  async getAvailabilityRange(startDate, endDate) {
    return apiRequest(`/free-assessment-timeslots/availability-range?startDate=${startDate}&endDate=${endDate}`);
  },

  // Counselling Services Management
  async getCounsellingServices(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/counselling/admin?${queryParams}`);
  },

  async getCounsellingService(id) {
    return apiRequest(`/counselling/admin/${id}`);
  },

  async createCounsellingService(serviceData) {
    return apiRequest('/counselling/admin', {
      method: 'POST',
      body: JSON.stringify(serviceData),
    });
  },

  async updateCounsellingService(id, serviceData) {
    return apiRequest(`/counselling/admin/${id}`, {
      method: 'PUT',
      body: JSON.stringify(serviceData),
    });
  },

  async deleteCounsellingService(id) {
    return apiRequest(`/counselling/admin/${id}`, {
      method: 'DELETE',
    });
  },

  // Assessment Services Management
  async getAssessments(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/assessments/admin?${queryParams}`);
  },

  async getAssessment(id) {
    return apiRequest(`/assessments/admin/${id}`);
  },

  async createAssessment(assessmentData) {
    return apiRequest('/assessments/admin', {
      method: 'POST',
      body: JSON.stringify(assessmentData),
    });
  },

  async updateAssessment(id, assessmentData) {
    return apiRequest(`/assessments/admin/${id}`, {
      method: 'PUT',
      body: JSON.stringify(assessmentData),
    });
  },

  async deleteAssessment(id) {
    return apiRequest(`/assessments/admin/${id}`, {
      method: 'DELETE',
    });
  },
  
  // Update all psychologists with default availability
  async updateAllPsychologistsAvailability() {
    return apiRequest('/admin/availability/update-all', {
      method: 'POST',
    });
  },

  // Add next day availability (daily task)
  async addNextDayAvailability() {
    return apiRequest('/admin/availability/add-next-day', {
      method: 'POST',
    });
  },
  
  // Better Parenting CMS (admin)
  async getBetterParentingPages(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => { if (value) queryParams.append(key, value); });
    return apiRequest(`/better-parenting/admin?${queryParams}`);
  },
  async getBetterParentingPage(id) {
    return apiRequest(`/better-parenting/admin/${id}`);
  },
  async createBetterParentingPage(data) {
    return apiRequest('/better-parenting/admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateBetterParentingPage(id, data) {
    return apiRequest(`/better-parenting/admin/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteBetterParentingPage(id) {
    return apiRequest(`/better-parenting/admin/${id}`, {
      method: 'DELETE',
    });
  },

  // Get free assessments (admin only)
  async getFreeAssessments(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/free-assessments/admin/list${queryParams.toString() ? `?${queryParams}` : ''}`);
  },

  // Delete free assessment (admin only)
  async deleteFreeAssessment(assessmentId) {
    return apiRequest(`/free-assessments/admin/${assessmentId}`, {
      method: 'DELETE',
    });
  },

  // Workshop / event registrations (Supabase-backed)
  async getEventRegistrations() {
    return apiRequest('/admin/event-registrations');
  },
  async createEventRegistration(data) {
    return apiRequest('/admin/event-registrations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateEventRegistration(registrationId, data) {
    return apiRequest(`/admin/event-registrations/${registrationId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteEventRegistration(registrationId) {
    return apiRequest(`/admin/event-registrations/${registrationId}`, {
      method: 'DELETE',
    });
  },

  // Marketing event pages CMS (/events/[slug])
  async getEventPagesAdmin(params = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== '') q.append(k, v);
    });
    return apiRequest(`/event-pages/admin?${q}`);
  },
  async getEventPageAdmin(id) {
    return apiRequest(`/event-pages/admin/${id}`);
  },
  async createEventPage(data) {
    return apiRequest('/event-pages/admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateEventPage(id, data) {
    return apiRequest(`/event-pages/admin/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteEventPage(id) {
    return apiRequest(`/event-pages/admin/${id}`, {
      method: 'DELETE',
    });
  },
};

// Careers API
export const careersApi = {
  // Public list
  async getCareers(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== '') query.append(k, v);
    });
    const qs = query.toString();
    return apiRequest(`/careers${qs ? `?${qs}` : ''}`);
  },

  // Public detail
  async getCareerBySlug(slug) {
    return apiRequest(`/careers/slug/${encodeURIComponent(slug)}`);
  },

  // Admin list
  async getCareersAdmin(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== '') query.append(k, v);
    });
    return apiRequest(`/careers/admin?${query.toString()}`);
  },

  async getCareer(id) {
    return apiRequest(`/careers/admin/${encodeURIComponent(id)}`);
  },

  async createCareer(data) {
    return apiRequest('/careers/admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateCareer(id, data) {
    return apiRequest(`/careers/admin/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteCareer(id) {
    return apiRequest(`/careers/admin/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

// Superadmin API
export const superadminApi = {
  // ----- Roles and access (admin redesign Phase 4) --------------------------
  // Superadmin only. Through requestWithoutSignOut: a 403 or 409 stays on the
  // page (apiRequest signs out on any 403), errors carry err.status and
  // err.code, and nothing is retried (the admin rate limit is shared).

  /** GET /superadmin/staff → data { staff: [StaffRow], roles: [{ role, label }] }. */
  async getStaff() {
    const body = await requestWithoutSignOut('/superadmin/staff', {
      fallbackMessage: (status) => `Staff failed to load (${status})`,
    });
    return body?.data ?? { staff: [], roles: [] };
  },

  /**
   * PATCH /superadmin/staff/:id/role { role } → data { staff: StaffRow, changed }.
   * Error codes: UNKNOWN_ROLE (400), NOT_STAFF (404), OWN_ROLE,
   * LAST_SUPERADMIN, CHANGED_MEANWHILE (409).
   */
  async changeStaffRole(id, role) {
    const body = await requestWithoutSignOut(`/superadmin/staff/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: { role },
      fallbackMessage: () => 'Couldn’t change the role.',
    });
    return body?.data ?? null;
  },

  /** GET /superadmin/roles → data { areas: [string], roles: [RoleAccess] } (covers /api/admin only). */
  async getRoleAccess() {
    const body = await requestWithoutSignOut('/superadmin/roles', {
      fallbackMessage: (status) => `Role access failed to load (${status})`,
    });
    return body?.data ?? { areas: [], roles: [] };
  },

  // Create admin user
  async createAdmin(adminData) {
    return apiRequest('/superadmin/create-admin', {
      method: 'POST',
      body: JSON.stringify(adminData),
    });
  },

  // Delete user
  async deleteUser(userId) {
    return apiRequest(`/superadmin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  // Get platform analytics
  async getPlatformAnalytics(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/superadmin/analytics/platform?${queryParams}`);
  },

  // System maintenance
  async systemMaintenance(action, target) {
    return apiRequest('/superadmin/maintenance', {
      method: 'POST',
      body: JSON.stringify({ action, target }),
    });
  },

  // Get system logs
  async getSystemLogs(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/superadmin/logs/system?${queryParams}`);
  },
};

// Dashboard API
export const dashboardApi = {
  // Get recent users for dashboard
  async getRecentUsers(limit = 5) {
    return apiRequest(`/admin/recent-users?limit=${limit}`);
  },

  // Get recent bookings for dashboard
  async getRecentBookings(limit = 5) {
    return apiRequest(`/admin/recent-bookings?limit=${limit}`);
  },

  // Get dashboard statistics
  async getDashboardStats() {
    return apiRequest('/admin/stats/dashboard');
  },

  // Get recent activities
  async getRecentActivities(limit = 10) {
    return apiRequest(`/admin/activities?limit=${limit}`);
  },
};

// Sessions API
export const sessionsApi = {
  // Create session (admin only)
  async createSession(sessionData) {
    return apiRequest('/sessions', {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  },

  // Get session by ID (public)
  async getSession(sessionId) {
    return apiRequest(`/sessions/${sessionId}`);
  },

  // Get all sessions (admin only)
  async getAllSessions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null && v !== '') queryParams.append(key, String(v));
        });
        return;
      }
      queryParams.append(key, value);
    });

    return apiRequest(`/admin/sessions/all?${queryParams}`);
  },

  // Get single session details by ID (admin only) - for session details modal
  async getSessionDetails(sessionId) {
    return apiRequest(`/admin/sessions/${sessionId}`);
  },

  // Update session status (admin only)
  async updateSessionStatus(sessionId, status, notes) {
    return apiRequest(`/sessions/${sessionId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, notes }),
    });
  },

  // Reschedule session (admin only)
  async rescheduleSession(sessionId, newDate, newTime) {
    return apiRequest(`/sessions/${sessionId}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify({ new_date: newDate, new_time: newTime }),
    });
  },

  // Get session statistics (admin only)
  async getSessionStats(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/sessions/stats/overview?${queryParams}`);
  },

  // Advanced session search (admin only)
  async searchSessions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value);
    });
    
    return apiRequest(`/sessions/search/advanced?${queryParams}`);
  },

  // Delete session (admin only)
  async deleteSession(sessionId) {
    return apiRequest(`/admin/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },

  // Mark session as no-show (admin or psychologist)
  async markSessionAsNoShow(sessionId, reason = '') {
    return apiRequest(`/admin/sessions/${sessionId}/no-show`, {
      method: 'PUT',
      body: JSON.stringify({ reason }),
    });
  },
};

// Public API (no authentication required)
export const publicApi = {
  // Get all psychologists (public)
  async getPsychologists() {
    return apiRequest('/public/psychologists');
  },

  // Get psychologist availability (public)
  async getPsychologistAvailability(psychologistId) {
    return apiRequest(`/availability/public/psychologist/${psychologistId}`);
  },

  // Get psychologist availability range (public)
  // If withSync = true, backend will first run a Google Calendar sync
  // for that psychologist before computing availability (used on therapist profile)
  async getPsychologistAvailabilityRange(psychologistId, startDate, endDate, withSync = false) {
    const syncParam = withSync ? '&sync=1' : '';
    // Add timestamp to prevent browser/API caching
    const timestamp = Date.now();
    return apiRequest(
      `/availability/psychologist/${psychologistId}/range?startDate=${startDate}&endDate=${endDate}${syncParam}&_t=${timestamp}`
    );
  },

  // Get psychologist packages (public)
  async getPsychologistPackages(psychologistId) {
    return apiRequest(`/public/psychologists/${psychologistId}/packages`);
  },

  // Get single psychologist details (public)
  async getPsychologistDetails(psychologistId) {
    return apiRequest(`/public/psychologists/${psychologistId}/details`);
  },
};

// Messages API
export const messagesApi = {
  // Get user conversations
  async getConversations() {
    return apiRequest('/messages/conversations');
  },

  // Get messages for a conversation
  async getMessages(conversationId) {
    return apiRequest(`/messages/conversations/${conversationId}/messages`);
  },

  // Send a message
  async sendMessage(conversationId, messageData) {
    return apiRequest(`/messages/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify(messageData),
    });
  },

  // Mark messages as read
  async markAsRead(conversationId) {
    return apiRequest(`/messages/conversations/${conversationId}/read`, {
      method: 'PUT',
    });
  },

  // Create new conversation
  async createConversation(sessionId) {
    return apiRequest('/messages/conversations', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
  },
};

// Payment API
export const paymentApi = {
  // Create cash payment
  async createCashPayment(paymentData) {
    return apiRequest('/payment/cash', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  },

  // Create payment order
  async createPaymentOrder(paymentData) {
    return apiRequest('/payment/create-order', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  },

  // Get payment status
  async getPaymentStatus(transactionId) {
    return apiRequest(`/payment/status/${transactionId}`);
  },

  // Get booking status by order ID (for success page polling)
  async getBookingStatusByOrderId(orderId) {
    return apiRequest(`/payment/booking-status/${orderId}`);
  },

  // Verify payment signature (optional, doesn't create session)
  async verifyPaymentSignature(paymentData) {
    return apiRequest('/payment/verify-signature', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  },
};

// Doctors API (for superadmin)
export const doctorsApi = {
  async getAll() {
    return apiRequest('/psychologists');
  },

  async getById(id) {
    return apiRequest(`/psychologists/${id}`);
  },

  async create(doctorData) {
    return apiRequest('/psychologists', {
      method: 'POST',
      body: JSON.stringify(doctorData),
    });
  },

  async update(id, doctorData) {
    return apiRequest(`/psychologists/${id}`, {
      method: 'PUT',
      body: JSON.stringify(doctorData),
    });
  },

  async delete(id) {
    return apiRequest(`/psychologists/${id}`, {
      method: 'DELETE',
    });
  },
};

// Users API (for superadmin)
export const usersApi = {
  async getAll() {
    return apiRequest('/admin/users');
  },

  async getById(id) {
    return apiRequest(`/admin/users/${id}`);
  },

  async create(userData) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  async update(id, userData) {
    return apiRequest(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    });
  },

  async delete(id) {
    return apiRequest(`/admin/users/${id}`, {
      method: 'DELETE',
    });
  },
};

// Bookings API (for superadmin)
export const bookingsApi = {
  async getAll() {
    return apiRequest('/admin/sessions');
  },

  async getById(id) {
    return apiRequest(`/sessions/${id}`);
  },

  async create(bookingData) {
    return apiRequest('/sessions', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
  },

  async update(id, bookingData) {
    return apiRequest(`/sessions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(bookingData),
    });
  },

  async delete(id) {
    return apiRequest(`/sessions/${id}`, {
      method: 'DELETE',
    });
  },
};

// Finance API
export const financeApi = {
  // Therapist groups (internal) — read-only; admins manage them via adminApi
  async getTherapistGroups() {
    return apiRequest('/therapist-groups');
  },

  async getTherapistGroupsReport(params = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) q.append(k, v); });
    return apiRequest(`/therapist-groups/report?${q}`);
  },

  // Dashboard
  async getDashboard(params = {}) {
    const queryParams = new URLSearchParams();
    
    // Frontend should always pass valid date strings
    // If dates are provided, always send them (even if empty string, backend will handle)
    // If dates are undefined/null, don't send (backend will use IST defaults)
    if (params.dateFrom !== undefined && params.dateFrom !== null) {
      // Send the date (even if empty string - backend will default)
      queryParams.append('dateFrom', params.dateFrom);
    }
    if (params.dateTo !== undefined && params.dateTo !== null) {
      // Send the date (even if empty string - backend will default)
      queryParams.append('dateTo', params.dateTo);
    }
    if (params.includeCharts !== undefined) {
      queryParams.append('includeCharts', params.includeCharts.toString());
    }
    if (params.allTime === true || params.allTime === 'true') {
      queryParams.append('allTime', 'true');
    }
    const queryString = queryParams.toString();
    const url = queryString ? `/finance/dashboard?${queryString}` : '/finance/dashboard';
    console.log('Finance API getDashboard:', { 
      url, 
      receivedParams: { dateFrom: params.dateFrom, dateTo: params.dateTo, includeCharts: params.includeCharts },
      willSendDateFrom: params.dateFrom !== undefined && params.dateFrom !== null,
      willSendDateTo: params.dateTo !== undefined && params.dateTo !== null
    });
    return apiRequest(url);
  },

  // Sessions
  async getSessions(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/sessions${queryString ? `?${queryString}` : ''}`);
  },

  async getDoctorBookings(psychologistId, params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(
      `/finance/doctors/${psychologistId}/bookings${queryString ? `?${queryString}` : ''}`
    );
  },

  /** Full financial profile for one therapist: every session + commission split + payout state. */
  async getDoctorFinanceProfile(psychologistId, params = {}) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const queryString = new URLSearchParams(clean).toString();
    return apiRequest(
      `/finance/doctors/${psychologistId}/profile${queryString ? `?${queryString}` : ''}`
    );
  },

  // Get all sessions (same handler as admin, but finance-authenticated route — not /admin/sessions/all)
  async getAllSessions(params = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null && v !== '') queryParams.append(key, String(v));
        });
        return;
      }
      queryParams.append(key, value);
    });

    return apiRequest(`/finance/sessions/all?${queryParams}`);
  },

  async getSessionDetails(sessionId) {
    return apiRequest(`/finance/sessions/${sessionId}`);
  },

  async updateSession(sessionId, sessionData) {
    return apiRequest(`/finance/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(sessionData),
    });
  },

  async updateSessionCommission(sessionId, commissionAmount, sessionAmount, payoutStatus, sessionSequence) {
    return apiRequest(`/finance/sessions/${sessionId}/commission`, {
      method: 'PUT',
      body: JSON.stringify({
        commission_amount: commissionAmount,
        ...(sessionAmount !== undefined ? { session_amount: sessionAmount } : {}),
        // 'paid' settles this one session only — it moves to the Completed tab on its own.
        ...(payoutStatus ? { payout_status: payoutStatus } : {}),
        // 'first' | 'followup' — the server re-derives the doctor amount from the rate card.
        ...(sessionSequence ? { session_sequence: sessionSequence } : {}),
      }),
    });
  },

  async getPsychologists() {
    return apiRequest('/finance/psychologists');
  },

  async sendReceiptEmail(payload) {
    return apiRequest('/finance/receipts/send-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getSalaryEmployees() {
    return apiRequest('/finance/settings/salary-employees');
  },

  async saveSalaryEmployee(employee) {
    return apiRequest('/finance/settings/salary-employees', {
      method: 'POST',
      body: JSON.stringify(employee),
    });
  },

  async getClients() {
    return apiRequest('/finance/clients');
  },

  // Revenue
  async getRevenue(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/revenue${queryString ? `?${queryString}` : ''}`);
  },

  // Commissions
  async getCommissions(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/commissions${queryString ? `?${queryString}` : ''}`);
  },

  async updateCommissionRate(psychologistId, data) {
    return apiRequest(`/finance/commissions/${psychologistId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Expenses
  async getExpenses(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/expenses${queryString ? `?${queryString}` : ''}`);
  },

  async createExpense(data) {
    return apiRequest('/finance/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Razorpay payout reached the bank: { date, gross, received, reference_number?, notes? }.
  // gross − received is saved as a "Razorpay fees" expense.
  async createRazorpaySettlement(data) {
    return apiRequest('/finance/razorpay-settlements', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Collected via Razorpay, settled so far, fees recorded, still with Razorpay.
  async getRazorpaySettlementSummary() {
    return apiRequest('/finance/razorpay-settlements/summary');
  },

  // Sales forecast + target for months from..to ('YYYY-MM'); default the current month.
  async getForecast({ from, to } = {}) {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    return apiRequest(`/finance/forecast${q.toString() ? `?${q}` : ''}`);
  },

  async getTargets({ from, to } = {}) {
    const q = new URLSearchParams({ from, to: to || from });
    return apiRequest(`/finance/targets?${q}`);
  },

  // { from, to, amount, mode: 'each' | 'split', notes } — amount '' clears those months.
  async setTargets(data) {
    return apiRequest('/finance/targets', { method: 'PUT', body: JSON.stringify(data) });
  },

  // ---- Profit & Loss, Balance Sheet, Fixed Assets
  async getProfitLoss({ from, to, compare } = {}) {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (compare) q.set('compare', 'previous');
    return apiRequest(`/finance/reports/profit-loss?${q}`);
  },
  async getBalanceSheet(asOf) {
    return apiRequest(`/finance/reports/balance-sheet${asOf ? `?as_of=${asOf}` : ''}`);
  },
  async getFixedAssets(asOf) {
    return apiRequest(`/finance/assets${asOf ? `?as_of=${asOf}` : ''}`);
  },
  async createFixedAsset(data) {
    return apiRequest('/finance/assets', { method: 'POST', body: JSON.stringify(data) });
  },
  async updateFixedAsset(id, data) {
    return apiRequest(`/finance/assets/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  async deleteFixedAsset(id) {
    return apiRequest(`/finance/assets/${id}`, { method: 'DELETE' });
  },
  async fixedAssetFromExpense(expenseId, data = {}) {
    return apiRequest(`/finance/assets/from-expense/${expenseId}`, { method: 'POST', body: JSON.stringify(data) });
  },
  async getBalanceItems(asOf) {
    return apiRequest(`/finance/balance-items${asOf ? `?as_of=${asOf}` : ''}`);
  },
  async saveBalanceItem(data, id) {
    return apiRequest(id ? `/finance/balance-items/${id}` : '/finance/balance-items', { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) });
  },
  async deleteBalanceItem(id) {
    return apiRequest(`/finance/balance-items/${id}`, { method: 'DELETE' });
  },
  async getExpenseGroups() {
    return apiRequest('/finance/expense-groups');
  },
  // TDS on therapist payouts (fixed 10%): months, quarters, per-therapist totals, deposits.
  async getTds(fy) {
    return apiRequest(`/finance/tds${fy ? `?fy=${fy}` : ''}`);
  },
  async addTdsDeposit(data) {
    return apiRequest('/finance/tds/deposits', { method: 'POST', body: JSON.stringify(data) });
  },
  async deleteTdsDeposit(id) {
    return apiRequest(`/finance/tds/deposits/${id}`, { method: 'DELETE' });
  },
  async setExpenseGroup(name, plGroup) {
    return apiRequest('/finance/expense-groups', { method: 'PUT', body: JSON.stringify({ name, pl_group: plGroup || null }) });
  },

  async updateExpense(expenseId, data) {
    return apiRequest(`/finance/expenses/${expenseId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteExpense(expenseId) {
    return apiRequest(`/finance/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },

  async approveExpense(expenseId) {
    return apiRequest(`/finance/expenses/${expenseId}/approve`, {
      method: 'POST',
    });
  },

  // Income
  async getIncome(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/income${queryString ? `?${queryString}` : ''}`);
  },

  async createIncome(data) {
    return apiRequest('/finance/income', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateIncome(incomeId, data) {
    return apiRequest(`/finance/income/${incomeId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteIncome(incomeId) {
    return apiRequest(`/finance/income/${incomeId}`, {
      method: 'DELETE',
    });
  },

  // Settings
  async getExpenseCategories() {
    return apiRequest('/finance/settings/categories');
  },

  async createExpenseCategory(data) {
    return apiRequest('/finance/settings/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getIncomeSources() {
    return apiRequest('/finance/settings/income-sources');
  },

  async createIncomeSource(data) {
    return apiRequest('/finance/settings/income-sources', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Payouts
  async getPayouts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/payouts${queryString ? `?${queryString}` : ''}`);
  },

  async getPendingPayouts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/payouts/pending${queryString ? `?${queryString}` : ''}`);
  },

  async getDoctorPayouts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/payouts/doctors${queryString ? `?${queryString}` : ''}`);
  },

  async getPayoutDetails(payoutId) {
    return apiRequest(`/finance/payouts/${payoutId}`);
  },

  async processPayout(data) {
    return apiRequest('/finance/payouts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async markPayoutAsPaid(data) {
    return apiRequest('/finance/payouts/mark-paid', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Free Assessments
  async getFreeAssessments(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiRequest(`/finance/free-assessments${queryString ? `?${queryString}` : ''}`);
  },

  /** Finance: verify manual session payment (finance-accessible route, no admin role needed). */
  async verifyPayment(sessionId) {
    return apiRequest(`/finance/sessions/${sessionId}/verify-payment`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /** Finance: cancel & refund a session. */
  async cancelRefundSession(sessionId) {
    return apiRequest(`/finance/sessions/${sessionId}/cancel-refund`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  /** Finance: delete a session. */
  async deleteSession(sessionId) {
    return apiRequest(`/finance/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },
};

// Leads (operations and admins). The list and every write are in
// staffApi.leadsApi; this is the single-lead read for a drawer opened by link.
export const leadsApi = {
  /**
   * GET /leads/:id → { success, data: { lead } }, `lead` shaped like one item
   * of the list's `leads`. Throws with err.status 400 (not a UUID) or 404
   * ("Lead not found."). One request, no retries (shared rate limit).
   */
  async get(id) {
    return apiRequest(`/leads/${encodeURIComponent(id)}`, { retries: 0, silent: true });
  },
};

// Default export with common methods for backward compatibility
export const backendApi = {
  auth: authApi,
  client: clientApi,
  psychologist: psychologistApi,
  admin: adminApi,
  superadmin: superadminApi,
  sessions: sessionsApi,
  dashboard: dashboardApi,
  doctors: doctorsApi,
  users: usersApi,
  bookings: bookingsApi,
  finance: financeApi,
  
  // Generic GET method for backward compatibility
  async get(endpoint) {
    return apiRequest(endpoint, { method: 'GET' });
  },
  
  // Generic POST method for backward compatibility
  async post(endpoint, data) {
    return apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  
  // Generic PUT method for backward compatibility
  async put(endpoint, data) {
    return apiRequest(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  
  // Generic PATCH method (used by the coupon admin toggle)
  async patch(endpoint, data) {
    return apiRequest(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(data ?? {}),
    });
  },

  // Generic DELETE method for backward compatibility
  async delete(endpoint) {
    return apiRequest(endpoint, {
      method: 'DELETE',
    });
  },
};

export default backendApi;
