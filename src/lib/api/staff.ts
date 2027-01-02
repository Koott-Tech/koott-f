/**
 * The `staff` section (AD-6, AD-9, story 1.2): the therapist, admin, finance,
 * operations and superadmin screens. Browser only and loosely typed (AD-9).
 * The groups from lib/backendApi keep their names and methods; the ones from
 * lib/staffApi are in lib/api/staff-ops. Each call sends and answers what it did.
 * Add a call: a method on the group that owns the path, through apiRequest (the
 * 'app' profile), requestWithoutSignOut (a 403 that must not sign out) or
 * staffFetch, and a fixture in e2e/support/mock/fixtures.
 */

import { ApiError, requestIdOf } from './errors';
import { appRequest as apiRequest, appUpload, request, staffRequest, timeoutFor, type RequestOptions } from './request';

// Psychologist API
export const psychologistApi = {
  // Get psychologist profile
  async getProfile() {
    return apiRequest('/psychologists/profile');
  },

  /** Their public profile, its changes that wait or were decided, and the lists to choose from: { profile, changes, tags }. */
  async getOwnProfile() {
    return apiRequest('/psychologists/profile/own', { cache: 'no-store' });
  },

  async uploadProfileImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return appUpload('/psychologists/profile/image', formData);
  },

  async uploadProfileAudio(file) {
    const formData = new FormData();
    formData.append('file', file);
    return appUpload('/psychologists/profile/audio', formData);
  },

  // Videos and articles are live at once; the rest waits for HR or Admin (koott-b utils/profileChanges.js).
  async updateProfile(profileData) {
    return apiRequest('/psychologists/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  },

  // Get psychologist sessions
  async getSessions(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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

  /**
   * What the completion form can fill in for this session: the client's details and this
   * therapist's last answers about them (story 5.2). Resolves { client, previous }.
   * The form works without it, so a failure must cost nothing: no sign-out on a 403
   * (requestWithoutSignOut), given up after 15 s, and never kept in the browser's cache.
   */
  async getCompletionPrefill(sessionId) {
    const body = await requestWithoutSignOut(
      `/psychologists/sessions/${encodeURIComponent(sessionId)}/completion-prefill`,
      { timeout: 15000, cache: 'no-store' },
    );
    return body?.data ?? null;
  },

  // Complete session with summary, report, and notes, and the answers of
  // lib/sessionCompletionAnswers (story 5.2)
  async completeSession(sessionId, sessionData) {
    return apiRequest(`/psychologists/sessions/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  },

  // Upload session completion attachment (psychologist)
  async uploadAttachment(file) {
    const formData = new FormData();
    formData.append('file', file);
    return appUpload('/psychologists/upload/file', formData);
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
  /**
   * One session's private notes (story 11.1): { success, data: { private_notes } },
   * answered only after verifyPrivateNotePassword set koott-b's unlock cookie.
   * Without one koott-b answers 403 NOTES_LOCKED, which must not sign anyone out
   * (requestWithoutSignOut; err.code is 'NOTES_LOCKED').
   */
  async getPrivateNotes(sessionId) {
    return requestWithoutSignOut(`/psychologists/sessions/${encodeURIComponent(sessionId)}/private-notes`);
  },

  // Get availability
  async getAvailability(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    return apiRequest(`/psychologists/availability?${queryParams}`);
  },

  /**
   * PUT /psychologists/availability { date, add, remove } (HH:MM): koott-b changes the stored hours of
   * that day and keeps the others, also the booked and blocked ones that getAvailability leaves out.
   */
  async changeAvailability({ date, add = [], remove = [] }: { date: string; add?: string[]; remove?: string[] }) {
    return apiRequest('/psychologists/availability', { method: 'PUT', body: JSON.stringify({ date, add, remove }) });
  },

  /** POST /psychologists/availability/clean-duplicates: hours stored twice are kept once. */
  async cleanAvailability() {
    return apiRequest('/psychologists/availability/clean-duplicates', { method: 'POST' });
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
  async getGoogleCalendarEvents(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    return apiRequest(`/psychologists/google-calendar/events?${queryParams}`);
  },

  // Get notifications
  async getNotifications(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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

/**
 * One request that never signs the person out: apiRequest clears the session
 * on any 401/403, but some admin endpoints answer 403 by design (history for
 * Operations, undoing someone else's change). A 401 tries the token refresh
 * once. No retries (the admin API is rate limited per person).
 * Resolves the parsed body. Throws an Error with err.status (0: unreachable),
 * and err.code / err.errors when the backend sends them.
 */
async function requestWithoutSignOut(
  endpoint: string,
  { method = 'GET', body, fallbackMessage, timeout, cache }: {
    method?: string; body?: unknown; fallbackMessage?: (status: number) => string; timeout?: number; cache?: RequestCache;
  } = {},
): Promise<any> {
  let response: Response;
  try {
    response = await request<Response>(endpoint, {
      profile: 'response',
      method,
      headers: { Accept: 'application/json' },
      json: body !== undefined,
      timeout,
      cache,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('Couldn’t reach the server.', { status: 0, code: 'network' });
  }
  const data: any = await response.json().catch(() => null);
  if (!response.ok || data?.success === false) {
    throw new ApiError(data?.message || data?.error || fallbackMessage?.(response.status) || `Request failed (${response.status})`, {
      status: response.status,
      requestId: requestIdOf(response),
      code: data?.code ? data.code : null,
      body: data,
      ...(data?.errors && typeof data.errors === 'object' && !Array.isArray(data.errors) && { errors: data.errors }),
    });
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
    const response = await request<Response>(endpoint, {
      profile: 'response', headers: { Accept: 'text/csv' },
    });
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
  async getRecordHistory(recordId, { resource }: any = {}) {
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
  async getMetrics({ from, to }: any = {}) {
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
  async getUsers(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    return apiRequest(`/admin/users?${queryParams}`, {
      refusal403: true, // finance opens /finance/users but may not see clients: no sign-out
    });
  },

  // Get all psychologists directly from psychologists table
  async getPsychologists(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    return apiRequest(`/admin/psychologists?${queryParams}`);
  },

  // Lazily fetch sessions/bookings for a single psychologist from the doctors action menu
  async getPsychologistBookingDetails(psychologistId, params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') queryParams.append(key, value as string);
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
  async getPlatformStats(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    const queryString = queryParams.toString();
    const endpoint = queryString ? `/admin/stats/platform?${queryString}` : '/admin/stats/platform';
    return apiRequest(endpoint);
  },

  // Search users
  async searchUsers(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
  async uploadImage(file, options: any = {}) {
    const formData = new FormData();
    formData.append('file', file);
    if (options.bucket) formData.append('bucket', options.bucket);
    return appUpload('/admin/upload/image', formData);
  },

  /**
   * A therapist's voice intro (koott-b 3.13): POST /admin/upload/audio, field
   * `file` → { success, url, bucket: 'therapist-voice', path }. koott-b takes
   * MP3, M4A, AAC, OGG and WebM up to 10 MB and answers 400 with its message
   * (UNSUPPORTED_FILE_TYPE, FILE_TOO_LARGE, NO_FILE) otherwise.
   */
  async uploadAudio(file) {
    const formData = new FormData();
    formData.append('file', file);
    return appUpload('/admin/upload/audio', formData);
  },

  /** GET /admin/tags → { data: { tags: { language, method, expertise, … } } }: the lists staff choose from (HR, Admin). */
  async getTagOptions() {
    return apiRequest('/admin/tags');
  },
  /** Add or change one entry of a list: { kind, value, label, sortOrder, isActive, keywords? }. */
  async saveTagOption(body: any) {
    return apiRequest('/admin/tags', { method: 'POST', refusal403: true, body: JSON.stringify(body) });
  },

  /**
   * One therapist's packages with their validity (koott-b 3.14), for the staff
   * form: GET /public/psychologists/:id/packages, past the browser's cache and
   * (?preview) koott-b's own ten minutes, so a changed price and a
   * saved validity reads back.
   */
  async getPsychologistPackages(psychologistId) {
    return apiRequest(`/public/psychologists/${encodeURIComponent(psychologistId)}/packages?preview=1`, { cache: 'no-store' });
  },

  // Upload document (admin). E.g. event materials (PDF, PPTX)
  async uploadDocument(file) {
    const formData = new FormData();
    formData.append('file', file);
    return appUpload('/admin/upload/document', formData);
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
      refusal403: true,
    });
  },

  // Update user (admin only)
  async updateUser(userId, userData) {
    return apiRequest(`/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
      refusal403: true,
    });
  },

  // Delete user (admin only)
  async deleteUser(userId) {
    return apiRequest(`/admin/users/${userId}`, {
      method: 'DELETE',
      refusal403: true, // "Cannot delete superadmin user" is shown, not a sign-out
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
      ...(rescheduleData?.status_was ? { status_was: rescheduleData.status_was } : {}),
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

  // Prices HR suggests and Admin approves (story 5.3): { status?: 'open' | 'decided' | 'all', therapist?, page?, limit? }
  async getPriceSuggestions(params: any = {}) {
    return apiRequest(`/admin/price-suggestions?${new URLSearchParams(params)}`, {
      refusal403: true, // a koott-b without this address refuses HR: no sign-out
    });
  },
  // switchesOff: the ids of the plans this switches off, exactly as the approver saw them.
  async approvePriceSuggestion(id: string, switchesOff: string[] = []) {
    return apiRequest(`/admin/price-suggestions/${id}/approve`, {
      method: 'POST',
      refusal403: true,
      ...(switchesOff.length ? { body: JSON.stringify({ switches_off: switchesOff }) } : {}),
    });
  },
  async refusePriceSuggestion(id: string) {
    return apiRequest(`/admin/price-suggestions/${id}/refuse`, { method: 'POST', refusal403: true });
  },

  // What therapists want changed in their public profile: { status?: 'open' | 'decided', page?, limit? }
  async getProfileChanges(params: any = {}) {
    return apiRequest(`/admin/profile-changes?${new URLSearchParams(params)}`, { refusal403: true });
  },
  async decideProfileChanges(ids: string[], approve: boolean, note = '') {
    return apiRequest('/admin/profile-changes/decide', { method: 'POST', refusal403: true, body: JSON.stringify({ ids, approve, ...(note && { note }) }) });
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
  async getBookingLeads({ status = 'all', q = '' }: any = {}) {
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
  async getFreeTimes(psychologistId, date, { type, excludeSessionId }: any = {}) {
    const q = new URLSearchParams({ startDate: date, endDate: date });
    if (type) q.set('type', type);
    if (excludeSessionId) q.set('excludeSessionId', excludeSessionId);
    return apiRequest(`/admin/psychologists/${encodeURIComponent(psychologistId)}/availability?${q}`, {
      retries: 0,
      silent: true,
    });
  },

  /** Clients matching a name or email (the Bookings forms' client picker). No retries. */
  async searchClients(search = '', { limit = 100 }: any = {}) {
    const q = new URLSearchParams({ role: 'client', limit: String(limit), light: '1' });
    if (search) q.set('search', search);
    return apiRequest(`/admin/users?${q}`, { retries: 0, silent: true });
  },

  async getPsychologistAvailabilityForReschedule(psychologistId, startDate, endDate, { type, excludeSessionId }: any = {}) {
    const extra = `${type ? `&type=${type}` : ''}${excludeSessionId ? `&excludeSessionId=${excludeSessionId}` : ''}`;
    return apiRequest(`/admin/psychologists/${psychologistId}/availability?startDate=${startDate}&endDate=${endDate}${extra}`, {
      refusal403: true, // a role that may not read free times is told so, not signed out
    });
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
  async getAdminBookings(params: any = {}) {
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

  /**
   * The session's WhatsApp message to one person once more (story 7.3): POST
   * /admin/sessions/:id/whatsapp-again. Without `seen` nothing goes out: koott-b refuses
   * with 409 ASK_FIRST, whose message is the question and whose body holds `seen`. That
   * goes back with the yes; the same yes sends one message however often it comes.
   */
  async whatsappAgain(sessionId, to, seen) {
    const res = await requestWithoutSignOut(`/admin/sessions/${encodeURIComponent(sessionId)}/whatsapp-again`, {
      method: 'POST',
      body: seen ? { to, sure: true, seen } : { to },
      fallbackMessage: () => 'koott-b gave no clear answer. Please look at the session again before you repeat it.',
    });
    // An answer cut off on its way is no "sent".
    if (res?.success !== true) throw new ApiError('koott-b’s answer could not be read.', { status: 0, code: 'invalid_json' });
    return res;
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
  // A package sold without a plan has no package_id: session_id is one of its sessions, and
  // separate_package answers koott-b's PACKAGE_MAYBE_SPLIT.
  async bookPackageNextSession({ client_id, package_id, package_group_id, session_id, separate_package, scheduled_date, scheduled_time, duration_minutes }: any) {
    return apiRequest('/admin/bookings/book-package-next-session', {
      method: 'POST',
      body: JSON.stringify({ client_id, package_id, package_group_id, session_id, separate_package, scheduled_date, scheduled_time, duration_minutes }),
    });
  },

  /** Therapist roster with booking counts / latest activity. Optional { dateFrom, dateTo }. */
  async getTherapistsSummary(params: any = {}) {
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
  async getCounsellingServices(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
  async getAssessments(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
  async getBetterParentingPages(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => { if (value) queryParams.append(key, value as string); });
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
  async getFreeAssessments(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
  async getEventPagesAdmin(params: any = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== '') q.append(k, v as string);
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
  async getCareers(params: any = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== '') query.append(k, v as string);
    });
    const qs = query.toString();
    return apiRequest(`/careers${qs ? `?${qs}` : ''}`);
  },

  // Public detail
  async getCareerBySlug(slug) {
    return apiRequest(`/careers/slug/${encodeURIComponent(slug)}`);
  },

  // Admin list
  async getCareersAdmin(params: any = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== '') query.append(k, v as string);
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
      refusal403: true, // "Cannot delete superadmin user" is shown, not a sign-out
    });
  },

  // Get platform analytics
  async getPlatformAnalytics(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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
  async getSystemLogs(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    return apiRequest(`/superadmin/logs/system?${queryParams}`);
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
  async getAllSessions(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null && v !== '') queryParams.append(key, String(v));
        });
        return;
      }
      queryParams.append(key, value as string);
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
  async getSessionStats(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
    });
    
    return apiRequest(`/sessions/stats/overview?${queryParams}`);
  },

  // Advanced session search (admin only)
  async searchSessions(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value as string);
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

type FinanceReadOptions = {
  /** Ask again even while the same request is on its way: its answer may be from before a payout was saved. */
  fresh?: boolean;
};

/**
 * One finance read. Throws unless the answer says `success: true`, so a page can
 * never take a failed read for ₹0 or an empty list (story 5.5, criterion 3).
 */
async function financeRead(path: string, { fresh = false }: FinanceReadOptions = {}): Promise<any> {
  const res = await request<any>(path, { profile: 'app', dedupe: !fresh });
  if (res?.success !== true) {
    throw new ApiError(res?.message || 'The figures could not be loaded. Please try again.', { status: 200, code: 'not_loaded', body: res });
  }
  return res;
}

// Finance API
export const financeApi = {
  // Therapist groups (internal) — read-only; admins manage them via adminApi
  async getTherapistGroups() {
    return financeRead('/therapist-groups');
  },

  async getTherapistGroupsReport(params: any = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) q.append(k, v as string); });
    return financeRead(`/therapist-groups/report?${q}`);
  },

  // Dashboard
  async getDashboard(params: any = {}) {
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
    return financeRead(url);
  },

  // Sessions
  async getSessions(params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/sessions${queryString ? `?${queryString}` : ''}`);
  },

  async getDoctorBookings(psychologistId, params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(
      `/finance/doctors/${psychologistId}/bookings${queryString ? `?${queryString}` : ''}`
    );
  },

  /** Full financial profile for one therapist: every session + commission split + payout state. */
  async getDoctorFinanceProfile(psychologistId, params: any = {}) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const queryString = new URLSearchParams(clean as Record<string, string>).toString();
    return financeRead(
      `/finance/doctors/${psychologistId}/profile${queryString ? `?${queryString}` : ''}`
    );
  },

  // Get all sessions (same handler as admin, but finance-authenticated route — not /admin/sessions/all)
  async getAllSessions(params: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null && v !== '') queryParams.append(key, String(v));
        });
        return;
      }
      queryParams.append(key, value as string);
    });

    return financeRead(`/finance/sessions/all?${queryParams}`);
  },

  async getSessionDetails(sessionId) {
    return financeRead(`/finance/sessions/${sessionId}`);
  },

  async updateSession(sessionId, sessionData) {
    return apiRequest(`/finance/sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(sessionData),
    });
  },

  // body: lib/payouts.js commissionEdit()
  async updateSessionCommission(sessionId, body) {
    return apiRequest(`/finance/sessions/${sessionId}/commission`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },

  async getPsychologists() {
    return financeRead('/finance/psychologists');
  },

  async sendReceiptEmail(payload) {
    return apiRequest('/finance/receipts/send-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getSalaryEmployees() {
    return financeRead('/finance/settings/salary-employees');
  },

  async saveSalaryEmployee(employee) {
    return apiRequest('/finance/settings/salary-employees', {
      method: 'POST',
      body: JSON.stringify(employee),
    });
  },

  /**
   * { search }: at most 50 clients whose name or email holds every word; '' gives
   * the first 50 by name. Without it, every client. The API before story 5.5
   * ignores `search` and answers every client.
   */
  async getClients({ search }: { search?: string } = {}) {
    return financeRead(`/finance/clients${search === undefined ? '' : `?${new URLSearchParams({ search })}`}`);
  },

  // Revenue
  async getRevenue(params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/revenue${queryString ? `?${queryString}` : ''}`);
  },

  // Commissions
  async getCommissions(params: any = {}, options?: FinanceReadOptions) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/commissions${queryString ? `?${queryString}` : ''}`, options);
  },

  async updateCommissionRate(psychologistId, data) {
    return apiRequest(`/finance/commissions/${psychologistId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Expenses
  async getExpenses(params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/expenses${queryString ? `?${queryString}` : ''}`);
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
    return financeRead('/finance/razorpay-settlements/summary');
  },

  // Sales forecast + target for months from..to ('YYYY-MM'); default the current month.
  async getForecast({ from, to }: any = {}) {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    return financeRead(`/finance/forecast${q.toString() ? `?${q}` : ''}`);
  },

  async getTargets({ from, to }: any = {}) {
    const q = new URLSearchParams({ from, to: to || from });
    return financeRead(`/finance/targets?${q}`);
  },

  // { from, to, amount, mode: 'each' | 'split', notes } — amount '' clears those months.
  async setTargets(data) {
    return apiRequest('/finance/targets', { method: 'PUT', body: JSON.stringify(data) });
  },

  // ---- Profit & Loss, Balance Sheet, Fixed Assets
  async getProfitLoss({ from, to, compare }: any = {}) {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (compare) q.set('compare', 'previous');
    return financeRead(`/finance/reports/profit-loss?${q}`);
  },
  async getBalanceSheet(asOf) {
    return financeRead(`/finance/reports/balance-sheet${asOf ? `?as_of=${asOf}` : ''}`);
  },
  async getFixedAssets(asOf) {
    return financeRead(`/finance/assets${asOf ? `?as_of=${asOf}` : ''}`);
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
  async fixedAssetFromExpense(expenseId, data: any = {}) {
    return apiRequest(`/finance/assets/from-expense/${expenseId}`, { method: 'POST', body: JSON.stringify(data) });
  },
  async getBalanceItems(asOf) {
    return financeRead(`/finance/balance-items${asOf ? `?as_of=${asOf}` : ''}`);
  },
  async saveBalanceItem(data, id) {
    return apiRequest(id ? `/finance/balance-items/${id}` : '/finance/balance-items', { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) });
  },
  async deleteBalanceItem(id) {
    return apiRequest(`/finance/balance-items/${id}`, { method: 'DELETE' });
  },
  async getExpenseGroups() {
    return financeRead('/finance/expense-groups');
  },
  // TDS on therapist payouts (fixed 10%): months, quarters, per-therapist totals, deposits.
  async getTds(fy) {
    return financeRead(`/finance/tds${fy ? `?fy=${fy}` : ''}`);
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
  async getIncome(params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/income${queryString ? `?${queryString}` : ''}`);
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
    return financeRead('/finance/settings/categories');
  },

  async createExpenseCategory(data) {
    return apiRequest('/finance/settings/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getIncomeSources() {
    return financeRead('/finance/settings/income-sources');
  },

  /** Whether a couple's single session booked on the website pays the couple's rate (story 5.8). */
  async getCoupleRate(options: FinanceReadOptions = {}) {
    return financeRead('/finance/settings/couple-rate', options);
  },

  async setCoupleRate(on: boolean) {
    return apiRequest('/finance/settings/couple-rate', {
      method: 'PUT',
      body: JSON.stringify({ on }),
    });
  },

  async createIncomeSource(data) {
    return apiRequest('/finance/settings/income-sources', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Payouts
  async getPayouts(params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/payouts${queryString ? `?${queryString}` : ''}`);
  },

  async getPendingPayouts(params: any = {}, options: FinanceReadOptions = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/payouts/pending${queryString ? `?${queryString}` : ''}`, options);
  },

  async getDoctorPayouts(params: any = {}, options: FinanceReadOptions = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/payouts/doctors${queryString ? `?${queryString}` : ''}`, options);
  },

  async getPayoutDetails(payoutId) {
    return financeRead(`/finance/payouts/${payoutId}`);
  },

  async markPayoutAsPaid(data) {
    return apiRequest('/finance/payouts/mark-paid', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Free Assessments
  async getFreeAssessments(params: any = {}) {
    const queryString = new URLSearchParams(params).toString();
    return financeRead(`/finance/free-assessments${queryString ? `?${queryString}` : ''}`);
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

// The single-lead read for a drawer opened by link (part of leadsApi below).
const singleLead = {
  /**
   * GET /leads/:id → { success, data: { lead } }, `lead` shaped like one item
   * of the list's `leads`. Throws with err.status 400 (not a UUID) or 404
   * ("Lead not found."). One request, no retries (shared rate limit).
   */
  async get(id) {
    return apiRequest(`/leads/${encodeURIComponent(id)}`, { retries: 0, silent: true });
  },
};

// ---- the operations, HR and content screens (were lib/staffApi) -------------
// Every call sends the signed-in token and resolves `data`, or throws an
// ApiError whose message is the server's (already worded for people).

/** staffFetch(path, { method, body, query }) — the staff screens' one request. */
export const staffFetch = staffRequest;

/** Multipart POST (the session cookie goes along; no JSON content type): `data`, or ApiError(message, status). */
async function upload(path: string, form: FormData): Promise<any> {
  const res = await request<Response>(path, { profile: 'response', method: 'POST', body: form });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new ApiError(json.message || `Upload failed (${res.status})`, { status: res.status, requestId: requestIdOf(res) });
  }
  return json.data;
}

export const tasksApi = {
  list: (query) => staffFetch('/tasks', { query }),
  get: (id) => staffFetch(`/tasks/${id}`),
  create: (body) => staffFetch('/tasks', { method: 'POST', body }),
  update: (id, body) => staffFetch(`/tasks/${id}`, { method: 'PATCH', body }),
  claim: (id) => staffFetch(`/tasks/${id}/claim`, { method: 'POST' }),
  comment: (id, body, mentions) => staffFetch(`/tasks/${id}/comments`, { method: 'POST', body: { body, mentions } }),
  people: () => staffFetch('/tasks/people'),
  workload: () => staffFetch('/tasks/workload'),
  notifications: () => staffFetch('/tasks/notifications'),
  markRead: (ids) => staffFetch('/tasks/notifications/read', { method: 'POST', body: { ids } }),
  report: (body) => staffFetch('/tasks/report', { method: 'POST', body }),
  runAuto: () => staffFetch('/tasks/auto/run', { method: 'POST' }),
  attachments: (id) => staffFetch(`/tasks/${id}/attachments`),
  openAttachment: (id, file) => staffFetch(`/tasks/${id}/attachments/${encodeURIComponent(file)}`),
  removeAttachment: (id, file) => staffFetch(`/tasks/${id}/attachments/${encodeURIComponent(file)}`, { method: 'DELETE' }),
  /** Multipart upload (no JSON content type). */
  async uploadAttachment(id, file) {
    const body = new FormData();
    body.append('file', file);
    return upload(`/tasks/${id}/attachments`, body);
  },
};

/** Operations' refund requests (header icon): Refund sends the money back through Razorpay. */
export const refundsApi = {
  count: () => staffFetch('/refunds/count'),
  list: (status = 'open') => staffFetch('/refunds', { query: { status } }),
  refund: (id, body) => staffFetch(`/refunds/${id}/refund`, { method: 'POST', body }),
  // Answers of the next three: `client`, { told: true } or { told: false, message } for staff.
  /** `noteForClient`: the window says that the client is emailed the note, so koott-b may send it. */
  reject: (id, note) => staffFetch(`/refunds/${id}/reject`, { method: 'POST', body: { note, noteForClient: true } }),
  cancelOnly: (id, note) => staffFetch(`/refunds/${id}/cancel-only`, { method: 'POST', body: { note } }),
  manual: (id, body) => staffFetch(`/refunds/${id}/manual`, { method: 'POST', body }),
  /** An unclear refund (story 5.8): look at Razorpay again now, or `{ notSent: true, note }`: a person saw that it is not there. */
  check: (id, body = {}) => staffFetch(`/refunds/${id}/check`, { method: 'POST', body }),
};

export const leadsApi = {
  ...singleLead,
  list: (query) => staffFetch('/leads', { query }),
  create: (body) => staffFetch('/leads', { method: 'POST', body }),
  update: (id, body) => staffFetch(`/leads/${id}`, { method: 'PATCH', body }),
  convert: (id, body = {}) => staffFetch(`/leads/${id}/convert`, { method: 'POST', body }),
  sources: (query) => staffFetch('/leads/sources', { query }),
  viewed: (id) => staffFetch(`/leads/${id}/viewed`, { method: 'POST' }),
  contact: (id, channel) => staffFetch(`/leads/${id}/contact`, { method: 'POST', body: { channel } }),
  accessLog: (query) => staffFetch('/leads/access-log', { query }),
};

export const peopleApi = {
  list: () => staffFetch('/people'),
  onboard: (body) => staffFetch('/people/onboard', { method: 'POST', body }),
  update: (type, id, body) => staffFetch(`/people/${type}/${id}`, { method: 'PATCH', body }),
  offboard: (type, id) => staffFetch(`/people/${type}/${id}/offboard`, { method: 'POST' }),
  reactivate: (type, id) => staffFetch(`/people/${type}/${id}/reactivate`, { method: 'POST' }),
};

/**
 * A new random password for somebody (story 5.10) → { tempPassword, email }, to be shown
 * once. Admins and superadmins by the login or the therapist, HR by its own address.
 * The 'staff' profile: nothing is logged, and a 403 refuses and signs nobody out. It has no
 * time limit of its own, so this call brings the one the other calls have.
 */
export const newPasswordApi = {
  make: (myRole, type, id) => {
    const path = myRole === 'hr' ? `/people/${type}/${id}/new-password`
      : `/admin/${type === 'psychologist' ? 'psychologists' : 'users'}/${id}/new-password`;
    const stop = new AbortController();
    setTimeout(() => stop.abort(), timeoutFor(path));
    return request(path, { profile: 'staff', method: 'POST', signal: stop.signal });
  },
};

export const teamsApi = {
  list: () => staffFetch('/teams'),
  create: (body) => staffFetch('/teams', { method: 'POST', body }),
  update: (id, body) => staffFetch(`/teams/${id}`, { method: 'PATCH', body }),
  remove: (id) => staffFetch(`/teams/${id}`, { method: 'DELETE' }),
  addMember: (id, person) => staffFetch(`/teams/${id}/members`, { method: 'POST', body: { person } }),
  removeMember: (id, person) => staffFetch(`/teams/${id}/members/${encodeURIComponent(person)}`, { method: 'DELETE' }),
};

/** Training (HR / Admin manage courses and lessons; GET /training/progress is who finished what). */
export const trainingApi = {
  list: () => staffFetch('/training'),
  progress: () => staffFetch('/training/progress'),
  createCourse: (body) => staffFetch('/training/courses', { method: 'POST', body }),
  updateCourse: (id, body) => staffFetch(`/training/courses/${id}`, { method: 'PATCH', body }),
  removeCourse: (id) => staffFetch(`/training/courses/${id}`, { method: 'DELETE' }),
  addLesson: (courseId, body) => staffFetch(`/training/courses/${courseId}/lessons`, { method: 'POST', body }),
  updateLesson: (id, body) => staffFetch(`/training/lessons/${id}`, { method: 'PATCH', body }),
  removeLesson: (id) => staffFetch(`/training/lessons/${id}`, { method: 'DELETE' }),
};

export const applicationsApi = {
  list: (query) => staffFetch('/careers/admin/applications', { query }),
  update: (id, body) => staffFetch(`/careers/admin/applications/${id}`, { method: 'PATCH', body }),
};

export const documentsApi = {
  list: (query) => staffFetch('/documents', { query }),
  /** fields: { title, kind, expires_on, person } + optional file */
  create: (fields, file) => {
    const f = new FormData();
    Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') f.append(k, v as string); });
    if (file) f.append('file', file);
    return upload('/documents', f);
  },
  open: (id) => staffFetch(`/documents/${id}/file`),
  update: (id, body) => staffFetch(`/documents/${id}`, { method: 'PATCH', body }),
  remove: (id) => staffFetch(`/documents/${id}`, { method: 'DELETE' }),
};

export const safetyApi = {
  lead: () => staffFetch('/safety/lead'),
  setLead: (body) => staffFetch('/safety/lead', { method: 'PUT', body }),
  raise: (body) => staffFetch('/safety/alerts', { method: 'POST', body }),
  list: () => staffFetch('/safety/alerts'),
  update: (id, body) => staffFetch(`/safety/alerts/${id}`, { method: 'PATCH', body }),
};

/**
 * Share one in-flight / recent request between components (e.g. the finance dashboard starts the
 * forecast and Razorpay summary requests at the same time as its own, and the cards reuse them
 * instead of asking again once the page has rendered). Short-lived: answers older than `ttlMs`
 * are fetched again; `force` skips the cache (after a save). (Was lib/requestCache.)
 */
const store = new Map<string, { at: number; promise: Promise<any> }>();

export function cachedRequest<T = any>(key: string, fn: () => T | Promise<T>, { ttlMs = 15000, force = false } = {}): Promise<T> {
  const hit = store.get(key);
  if (!force && hit && Date.now() - hit.at < ttlMs) return hit.promise;
  const promise = Promise.resolve().then(fn);
  store.set(key, { at: Date.now(), promise });
  promise.catch(() => { if (store.get(key)?.promise === promise) store.delete(key); });
  return promise;
}

// ---- the blog editor and other screens that read the answer themselves ------
// These resolve the Response (each screen reads status and body its own way).

const SEND_JSON = { 'Content-Type': 'application/json' };
const answer = (path: string, o: RequestOptions = {}) => request<Response>(path, { profile: 'response', ...o });

export const blogEditorApi = {
  /** GET /blogs/admin/:id. */
  get: (id: string) => answer(`/blogs/admin/${id}`, { headers: SEND_JSON }),
  /** POST /blogs/admin. */
  create: (payload: unknown) => answer('/blogs/admin', { method: 'POST', headers: SEND_JSON, body: JSON.stringify(payload) }),
  /** PUT /blogs/admin/:id. */
  update: (id: string, payload: unknown) => answer(`/blogs/admin/${id}`, { method: 'PUT', headers: SEND_JSON, body: JSON.stringify(payload) }),
  /** POST /blogs/admin/upload-image (FormData image, blogTitle). */
  uploadImage: (form: FormData) => answer('/blogs/admin/upload-image', { method: 'POST', body: form }),
  /** POST /blogs/admin/upload-multiple-images (FormData). */
  uploadImages: (form: FormData) => answer('/blogs/admin/upload-multiple-images', { method: 'POST', body: form }),
};

/** The therapist's Google Calendar link (psychologist settings and its OAuth callback); the session cookie goes along. */
export const googleCalendarApi = {
  /** GET /psychologists/google-calendar/status. */
  status: () => answer('/psychologists/google-calendar/status'),
  /** GET /psychologists/google-calendar/auth-url?redirect_uri. */
  authUrl: (redirectUri: string) =>
    answer('/psychologists/google-calendar/auth-url', { query: { redirect_uri: redirectUri } }),
  /** POST /psychologists/google-calendar/connect { code, state, redirect_uri } (state: koott-b's, from the Google URL). */
  connect: (body: unknown) =>
    answer('/psychologists/google-calendar/connect', { method: 'POST', headers: SEND_JSON, body: JSON.stringify(body) }),
  /** POST /psychologists/google-calendar/disconnect. */
  disconnect: () =>
    answer('/psychologists/google-calendar/disconnect', { method: 'POST', headers: SEND_JSON }),
  /** POST /availability-controller/sync-google-calendar { psychologist_id, start_date, end_date }. */
  sync: (body: unknown) =>
    answer('/availability-controller/sync-google-calendar', { method: 'POST', headers: SEND_JSON, body: JSON.stringify(body) }),
};

/** The CMS page editors' /pages calls (SitePageEditor, marketing's Edit pages): the Response. */
export const cmsPagesApi = {
  /** /pages<path>. `json`: send Content-Type JSON. */
  answer(path: string, { method = 'GET', body, cache, json = true }:
    { method?: string; body?: unknown; cache?: RequestCache; json?: boolean } = {}) {
    return answer(`/pages${path}`, {
      method,
      cache,
      json,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  },
};

/** Marketing's analytics (koott-b routes/marketing.js): /marketing/<path>; the Response. */
export function marketingAnswer(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}) {
  return answer(`/marketing/${path}`, {
    method, json: Boolean(body), ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

/** GET /psychologists/availability?date (the therapist's availability editor). */
export const availabilityEditorApi = {
  day: (date: string) => answer('/psychologists/availability', { query: { date } }),
};

/** POST /counselling/admin/upload-image (the CMS image field): the Response. */
export const cmsImageApi = {
  upload: (form: FormData) => answer('/counselling/admin/upload-image', { method: 'POST', body: form }),
};
