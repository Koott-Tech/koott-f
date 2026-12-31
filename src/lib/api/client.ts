/**
 * The `client` section (AD-6, story 1.2): what a signed-in client's browser
 * asks koott-b — sign-in, their profile, sessions, payments, refunds, messages,
 * and the availability reads that leave their own payment hold out. Browser
 * only. Each group keeps the name and methods it had in lib/backendApi, so a
 * screen only changed its import; each call sends and answers what it did.
 * Add a call: a method on the group that owns the path, through apiRequest
 * (the 'app' profile: the session cookie, timeouts, read retries, the old error wording,
 * sign-out on 401/403); a type in lib/api/types when a screen reads fields;
 * a fixture in e2e/support/mock/fixtures for the gate and journeys.
 */

import { ApiError } from './errors';
import { read } from './read';
import { apiUrl, appRequest as apiRequest, request, timeoutFor } from './request';
import { hasSession } from './session';

// Authentication API
export const authApi = {
  // Client registration (only clients can register)
  async registerClient(clientData) {
    return apiRequest('/auth/register/client', {
      method: 'POST',
      body: JSON.stringify(clientData),
    });
  },

  // User login (all user types). `rememberMe: false` asks koott-b for a cookie that
  // ends with the browser; absent or true, one that lasts the session's life (10.2).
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
  async getProfile(options: any = {}) {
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

  // Log out: koott-b revokes the session and clears the cookie (10.2). Always 200;
  // keepalive so a page that navigates away at once doesn't cancel it. The Response,
  // never a sign-out redirect (lib/api/auth endServerSession reads it).
  async logout() {
    return request<Response>('/auth/logout', { profile: 'response', method: 'POST', keepalive: true, timeout: 5000 });
  },

  // Send password reset OTP
  async sendPasswordResetOTP(email) {
    return apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  // Google sign-in's exchange (POST /auth/google-login) is lib/api/auth's exchangeGoogleToken.

  // Reset password with OTP
  async resetPassword(email, otp, newPassword) {
    return apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    });
  },

  // Reset password with the token of the email's link (story 5.10). The Response, read by
  // lib/passwordReset: the 'app' profile would log a refusal and, on a 401/403, sign out
  // whoever is signed in here and go Home.
  async resetPasswordByLink(token, newPassword) {
    const path = '/auth/reset-password';
    const stop = new AbortController();
    setTimeout(() => stop.abort(), timeoutFor(path));
    return request<Response>(path, {
      profile: 'response',
      method: 'POST',
      body: { token, newPassword },
      signal: stop.signal,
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
  async getSessions(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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

  /**
   * What cancelling this session brings, asked before the client confirms: { refund } is
   * 'after_check' | 'automatic' | 'by_hand' | 'plan' | 'package' | null. It writes nothing.
   */
  async getSessionRefund(sessionId) {
    return apiRequest(`/clients/sessions/${sessionId}/refund`);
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
      const res = await request<Response>('/clients/follow-up', { profile: 'response', method: 'GET', json: true });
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
  async getAssessmentSessions(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
  async getPsychologists(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
    if (!hasSession()) {
      throw new Error('No authentication token found');
    }

    let response: Response;
    try {
      response = await request<Response>(`/clients/sessions/${sessionId}/calendar.ics`, { profile: 'response', method: 'GET' });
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
    if (!hasSession()) {
      throw new Error('No authentication token found');
    }

    const response = await request<Response>(`/clients/receipts/${receiptId}/download`, { profile: 'response', method: 'GET' });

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

/**
 * The client's list reads, named for useApi (AD-8; story 5.1): the same calls as the
 * clientApi methods they wrap (same paths, parameters and answers), keyed in the shared
 * SWR cache by section + path + parameters. Log out forgets them (useApi's
 * clearClientReads).
 *
 *   const { data, error, isLoading, mutate } = useApi(clientReads.packages);
 *   useApi(clientReads.sessions, { status: 'completed', page: 2, limit: 5 });
 */
export const clientReads = {
  /** GET /clients/packages (getClientPackages) */
  packages: read('client', '/clients/packages', () => clientApi.getClientPackages()),
  /** GET /clients/receipts (getReceipts) */
  receipts: read('client', '/clients/receipts', () => clientApi.getReceipts()),
  /** GET /clients/sessions?status&page&limit (getSessions) */
  sessions: read('client', '/clients/sessions', (params: { status?: string; page?: number; limit?: number } = {}) => clientApi.getSessions(params)),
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
// No client cash call: POST /payment/cash is staff-only (story 12.1; koott-b answers a
// client 403 CASH_STAFF_ONLY, which this profile would also read as a sign-out).
export const paymentApi = {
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

// Public API (no authentication required)
export const availabilityApi = {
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

};

// Coupons and the booking pages' calendar read (were lib/backendApi's generic get/post).
export const bookingApi = {
  /** POST /coupons/validate { code, ... } (the coupon field). */
  async validateCoupon(data) {
    return apiRequest('/coupons/validate', { method: 'POST', body: JSON.stringify(data) });
  },

  /** GET /availability-controller/google-calendar-busy-times?psychologist_id&start_date&end_date (the old booking pages). */
  async getGoogleCalendarBusyTimes(psychologistId, startDate, endDate) {
    return apiRequest(
      `/availability-controller/google-calendar-busy-times?psychologist_id=${psychologistId}&start_date=${startDate}&end_date=${endDate}`,
      { method: 'GET' },
    );
  },
};

// ---- the booking flow's own answers (the screens read status and body) -----
// These return the Response, because each screen reads the status and the body
// in its own way (a 409 SLOT_ALREADY_BOOKED, a retry-after on the OTP, ...).

const SEND_JSON = { 'Content-Type': 'application/json' };

type Query = Record<string, unknown>;

export const slotsApi = {
  /**
   * GET /availability/public/psychologist/:id/slots?startDate&endDate&type — the
   * Response. Signed in, the session cookie goes along (koott-b then leaves this
   * client's own payment hold out).
   */
  answer(psychologistId: string, query: Query) {
    return request<Response>(`/availability/public/psychologist/${psychologistId}/slots`, {
      profile: 'response', query,
    });
  },
};

export const checkoutApi = {
  /** POST /payment/success { razorpay_order_id, razorpay_payment_id, razorpay_signature } (no token): the Response. */
  confirm(ids: unknown, { signal, keepalive }: { signal?: AbortSignal; keepalive?: boolean } = {}) {
    return request<Response>('/payment/success', {
      profile: 'response', method: 'POST', headers: SEND_JSON,
      body: typeof ids === 'string' ? ids : JSON.stringify(ids), signal, keepalive,
    });
  },

  /**
   * GET /payment/booking-status/:orderId for the ad conversion count (story 6.1): the JSON
   * body whatever the status, null when it is not JSON. Not paymentApi's call of the same
   * address, which signs the client out on a 401/403 and retries: counting must never
   * touch the booking. The answer is public, so no session cookie goes along.
   */
  paymentState(orderId: string) {
    return request<any>(`/payment/booking-status/${encodeURIComponent(orderId)}`, {
      profile: 'body', credentials: 'omit', timeout: 15000,
    });
  },

  /** POST /payment/failure { razorpay_order_id, error } (no token): the Response. */
  reportFailure(body: unknown) {
    return request<Response>('/payment/failure', {
      profile: 'response', method: 'POST', headers: SEND_JSON, body: JSON.stringify(body),
    });
  },

  /** POST /coupons/validate { code, amount } (signed in, the session cookie goes along): the Response. */
  checkCoupon(body: unknown) {
    return request<Response>('/coupons/validate', {
      profile: 'response', method: 'POST', headers: SEND_JSON, body: JSON.stringify(body),
    });
  },

  /** GET /clients/coupons (signed in): the offers this client can still use, as the Response. A
      Response, so an answer of any kind never signs the client out in the middle of booking. */
  offers() {
    return request<Response>('/clients/coupons', { profile: 'response' });
  },

  /**
   * POST /payment/hold-slot { psychologistId, scheduledDate, scheduledTime, packageId?, sessionMinutes? }
   * (signed in): keeps the time while the client reads Review and pay. The Response:
   * 200 { data: { slotHeldUntil } }, 409 SLOT_TAKEN; a koott-b from before it answers 404.
   */
  holdSlot(body: unknown) {
    return request<Response>('/payment/hold-slot', {
      profile: 'response', method: 'POST', headers: SEND_JSON, body: JSON.stringify(body),
    });
  },

  /**
   * POST /phone-verification/:step (send, verify, create-account …): the Response.
   * Signed in, the session cookie goes along (the number is attached to that account);
   * verify (a known number) and create-account set the session cookie.
   */
  phone(step: string, body: unknown) {
    return request<Response>(`/phone-verification/${step}`, {
      profile: 'response', method: 'POST', headers: SEND_JSON, body: JSON.stringify(body),
    });
  },
};

// ---- the analytics beacon (lib/analytics) -----------------------------------
// keepalive posts that never throw into the page; the caller adds `.catch`.

export const analyticsApi = {
  /** POST /analytics/events { context, events } (signed in, the session cookie goes along). */
  events(body: string) {
    return request<Response>('/analytics/events', { profile: 'response', method: 'POST', keepalive: true, headers: SEND_JSON, body });
  },

  /** The same through navigator.sendBeacon (page hide; the browser decides what it sends). */
  beacon(body: string): boolean {
    return navigator.sendBeacon(apiUrl('/analytics/events'), new Blob([body], { type: 'text/plain' }));
  },

  /** POST /analytics/identify { context, method } with the session cookie just set. */
  identify(body: unknown) {
    return request<Response>('/analytics/identify', {
      profile: 'response', method: 'POST', keepalive: true, headers: SEND_JSON, body: JSON.stringify(body),
    });
  },

  /** POST /analytics/consent { anonymousId, analytics, advertising, version, at, source } (no token). */
  consent(body: unknown) {
    return request<Response>('/analytics/consent', {
      profile: 'response', method: 'POST', keepalive: true, headers: SEND_JSON, body: JSON.stringify(body),
    });
  },
};

/**
 * The signed-in user's registration for an event (koott-b 6.4, story 6.3 req 8):
 * GET, POST and DELETE /events/:slug/registration with the session cookie, never
 * cached. Each resolves to `{ registered, registeredAt, joinUrl }` (and koott-b's
 * `message`); a refusal throws an ApiError with koott-b's status, `code`
 * (NOT_A_USER_ACCOUNT, EVENT_CANCELLED, EVENT_ENDED, RATE_LIMITED) and line.
 * Browser only: the event page's registration card calls these after it
 * hydrates, so the page's HTML is the same for everyone. `joinUrl` stays in the
 * card's memory; nothing writes it to a URL or to storage.
 */
const registrationPath = (slug: string) => `/events/${encodeURIComponent(slug)}/registration`;
const registrationOf = (json: any) => {
  const d = json?.data || {};
  return {
    registered: Boolean(d.registered),
    registeredAt: d.registeredAt ?? null,
    joinUrl: typeof d.joinUrl === 'string' && d.joinUrl ? d.joinUrl : null,
    message: typeof json?.message === 'string' ? json.message : null,
  };
};

export const eventRegistrationApi = {
  /** GET: the signed-in user's registration (registered false when there is none). */
  async get(slug: string) {
    return registrationOf(await request(registrationPath(slug), { cache: 'no-store' }));
  },
  /** POST: register the signed-in user (201, or 200 when already registered). */
  async register(slug: string) {
    return registrationOf(await request(registrationPath(slug), { method: 'POST', cache: 'no-store' }));
  },
  /** DELETE: cancel the signed-in user's registration. */
  async cancel(slug: string) {
    return registrationOf(await request(registrationPath(slug), { method: 'DELETE', cache: 'no-store' }));
  },
};
