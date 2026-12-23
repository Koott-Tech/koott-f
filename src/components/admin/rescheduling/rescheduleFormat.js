import { childNameOf } from '@/lib/childName';

/**
 * Reschedule requests (admin redesign S3.6): the old page's parsing and
 * labels, as plain functions. A request is a `notifications` row from
 * GET /admin/reschedule-requests, with `session`, `client` and
 * `psychologist` attached by the server.
 */

/** The list endpoint's ?status= values (the server filters). */
export const STATUS_FILTERS = [
  { value: 'pending', label: 'Pending' },
  // The server's 'approved' also returns every request someone has handled (is_read).
  { value: 'approved', label: 'Processed' },
  { value: 'rejected', label: 'Rejected' },
];

/** How a request shows in the table and the drawer. */
export const STATUSES = {
  pending: { label: 'Pending', color: 'orange' },
  approved: { label: 'Approved', color: 'lime' },
  rejected: { label: 'Declined', color: 'rose' },
  processed: { label: 'Processed', color: 'neutral' },
};

/** The request types the old page worked out from the session (browser-side filter). */
export const REQUEST_TYPES = [
  { value: 'within24_repeat', label: 'Within 24 hours & 2nd+ reschedule' },
  { value: 'within24', label: 'Within 24 hours' },
  { value: 'repeat', label: '2nd or more reschedule' },
  { value: 'standard', label: 'Standard request' },
];

/**
 * pending | approved | rejected | processed. As before, a request is
 * pending (and can be approved or declined) until it is read.
 */
export function statusOf(request) {
  const s = request?.status;
  if (!request?.is_read && s !== 'approved' && s !== 'rejected') return 'pending';
  if (s === 'approved' || request?.is_approved === true) return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'processed';
}

export const isPending = (request) => statusOf(request) === 'pending';

const fullName = (p) => `${p?.first_name || ''} ${p?.last_name || ''}`.trim();

/** The request's client (attached, or on the session). */
export const clientOf = (request) => request?.client || request?.session?.client || null;
/** The request's therapist (attached, or on the session). */
export const therapistOf = (request) => request?.psychologist || request?.session?.psychologist || null;

/** Child name first, then the parent's name, as the old page. */
export function clientName(request) {
  const c = clientOf(request);
  return childNameOf(c) || fullName(c) || 'N/A';
}

export function therapistName(request) {
  const p = therapistOf(request);
  return p ? fullName(p) || 'N/A' : 'N/A';
}

/** HH:MM(:SS) → HH:MM with a two-digit hour. */
export function normalizeTime(time) {
  if (!time) return null;
  const parts = String(time).split(':');
  if (parts.length >= 2) return `${parts[0].padStart(2, '0')}:${parts[1]}`;
  return String(time);
}

const FROM = [
  /from\s+(\d{4}-\d{2}-\d{2})\s+at\s+(\d{1,2}:\d{2}(?::\d{2})?)/i,
  /from\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/i,
];
const TO = [
  /to\s+(\d{4}-\d{2}-\d{2})\s+at\s+(\d{1,2}:\d{2}(?::\d{2})?)/i,
  /to\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/i,
];
const firstMatch = (message, patterns) => {
  for (const re of patterns) {
    const m = message.match(re);
    if (m) return m;
  }
  return null;
};

/**
 * The dates in the notification's message ("… from YYYY-MM-DD at HH:MM to
 * YYYY-MM-DD at HH:MM …") and the client's reason ("Reason provided by
 * client: …"). The current date falls back to the session's.
 * → { originalDate, originalTime, newDate, newTime, reason }
 */
export function parseRescheduleInfo(message, session) {
  if (!message) {
    return {
      originalDate: session?.scheduled_date || null,
      originalTime: normalizeTime(session?.scheduled_time),
      newDate: null,
      newTime: null,
      reason: null,
    };
  }
  const reasonMatch = message.match(/Reason provided by client:\s*(.+?)(?:\n\n|$)/is);
  const from = firstMatch(message, FROM);
  const to = firstMatch(message, TO);
  let originalDate = from ? from[1] : null;
  let originalTime = from ? from[2] : null;
  if (!originalDate && session) {
    originalDate = session.scheduled_date || null;
    originalTime = session.scheduled_time || null;
  }
  return {
    originalDate,
    originalTime: normalizeTime(originalTime),
    newDate: to ? to[1] : null,
    newTime: to ? normalizeTime(to[2]) : null,
    reason: reasonMatch ? reasonMatch[1].trim() : null,
  };
}

/** The old page's request type, from the session's time and reschedule count. */
export function requestTypeOf(session, now = Date.now()) {
  if (!session) return { value: 'unknown', label: 'Unknown' };
  const count = session.reschedule_count || 0;
  if (session.scheduled_date && session.scheduled_time) {
    const at = new Date(`${session.scheduled_date}T${session.scheduled_time}`).getTime();
    const hours = (at - now) / 3_600_000;
    if (hours <= 24 && count >= 1) return REQUEST_TYPES[0];
    if (hours <= 24) return REQUEST_TYPES[1];
    if (count >= 1) return REQUEST_TYPES[2];
  }
  return REQUEST_TYPES[3];
}

/** Free Assessment, Package Session or Individual Session. */
export function sessionTypeLabel(session) {
  if (session?.session_type === 'free_assessment') return 'Free Assessment';
  return session?.package_id ? 'Package Session' : 'Individual Session';
}

/** "Mon, 7 Dec 2026" (a YYYY-MM-DD read as a local date). */
export function formatDate(value) {
  if (!value) return 'N/A';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}

/** "14:30" → "2:30 PM". */
export function formatTime(value) {
  if (!value) return 'N/A';
  const [h, m] = String(value).split(':');
  const hour = parseInt(h, 10);
  if (Number.isNaN(hour)) return String(value);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const display = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${display}:${m} ${ampm}`;
}

export function formatStamp(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-IN');
}

/**
 * One row for the table and drawer: the request plus what the old page
 * worked out on every render.
 */
export function toRow(request, now = Date.now()) {
  const info = parseRescheduleInfo(request?.message || '', request?.session);
  const client = clientOf(request);
  const therapist = therapistOf(request);
  return {
    ...request,
    info,
    state: statusOf(request),
    requestType: requestTypeOf(request?.session, now),
    clientId: client?.id || request?.session?.client_id || null,
    clientLabel: clientName(request),
    therapistLabel: therapistName(request),
    sessionId: request?.session?.id || request?.related_id || null,
    searchText: [
      clientName(request),
      fullName(client),
      client?.phone_number,
      client?.user?.email || client?.email,
      fullName(therapist),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  };
}

/** The browser-side filters: ?q= (client, phone, email, therapist) and ?type=. */
export function filterRows(rows, { q = '', type = [] } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  const types = Array.isArray(type) ? type : type ? [type] : [];
  return rows.filter(
    (r) => (!needle || r.searchText.includes(needle)) && (!types.length || types.includes(r.requestType.value)),
  );
}
