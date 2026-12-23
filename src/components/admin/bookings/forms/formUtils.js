/**
 * Plain helpers shared by the Bookings forms (admin redesign S3.1 part B).
 * Dates are 'YYYY-MM-DD' strings in the browser's calendar; times are
 * 'HH:MM' (24 h, IST, as the server and the free-times list use them).
 */

import { staffLength } from '@/lib/sessionLengths';

const pad = (n) => String(n).padStart(2, '0');

/** A Date (local calendar day) → 'YYYY-MM-DD'. */
export function ymd(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today's 'YYYY-MM-DD'. */
export function todayYmd(now = new Date()) {
  return ymd(now);
}

/**
 * Has this start (India time) passed? A day before today has, whatever its time. koott-b sends
 * nothing for such a session (story 5.3); the forms say so before it is saved.
 */
export function isPastStart(date, time, now = Date.now()) {
  if (!date) return false;
  const start = Date.parse(`${date}T${hhmm(time) || '23:59'}:00+05:30`);
  return Number.isFinite(start) && start < now;
}

/** A stored date (ISO string or 'YYYY-MM-DD') → 'YYYY-MM-DD' in the local calendar, or ''. */
export function toYmd(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : ymd(d);
}

/**
 * The completion form's default date: the session's scheduled date as the
 * old form took it (new Date(date).toISOString(), the UTC day).
 */
export function isoDay(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
}

/** 'HH:MM[:SS]' → 'HH:MM', or ''. */
export function hhmm(time) {
  const parts = String(time || '').split(':');
  if (parts.length < 2 || parts[0] === '') return '';
  return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
}

/** 'HH:MM' → 'HH:MM:00' (what the reschedule and book-next endpoints take). */
export function withSeconds(time) {
  const t = hhmm(time);
  return t ? `${t}:00` : '';
}

/** 'HH:MM' → { hour '01'–'12', minute 'MM', ampm }. Empty time → hour ''. */
export function splitTime(time) {
  const t = hhmm(time);
  if (!t) return { hour: '', minute: '00', ampm: 'AM' };
  const [h, m] = t.split(':').map(Number);
  return { hour: pad(h % 12 || 12), minute: pad(m), ampm: h >= 12 ? 'PM' : 'AM' };
}

/** hour '1'–'12' (or ''), minute, AM/PM → 'HH:MM' (or '' without an hour). */
export function joinTime(hour, minute, ampm) {
  if (!hour) return '';
  let h = parseInt(hour, 10) % 12;
  if (ampm === 'PM') h += 12;
  return `${pad(h)}:${minute || '00'}`;
}

/** 'HH:MM' → '9:30 AM'. */
export function time12(time) {
  const t = hhmm(time);
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** 'HH:MM' plus minutes → the end time, '10:20 AM'. */
export function endTime12(time, minutes) {
  const t = hhmm(time);
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const total = h * 60 + m + Number(minutes || 0);
  return time12(`${pad(Math.floor((total % 1440) / 60))}:${pad(total % 60)}`);
}

/** 50 → '50 min', 60 → '1 hr', 80 → '1 hr 20 min', 120 → '2 hrs'. */
export function durationLabel(m) {
  if (m % 60 === 0) return `${m / 60} hr${m / 60 > 1 ? 's' : ''}`;
  if (m >= 60) return `${Math.floor(m / 60)} hr ${m % 60} min`;
  return `${m} min`;
}

/** 'YYYY-MM-DD' → 'Thu, 10 Dec 2026'. */
export function longDate(value) {
  if (!value) return '';
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

/** The length koott-b sends with a session, or null (it could not read it, or is from before story 5.8). */
const minutesSent = (session) => (Number(session?.session_minutes) > 0 ? Number(session.session_minutes) : null);
/** koott-b from story 5.8 on: the field is there, null too. That one keeps a length by itself. */
const carriesLength = (session) => session?.session_minutes !== undefined;

/** The minutes between a session's own start and end, where it has them and no length is sent. */
function windowOf(session) {
  if (minutesSent(session) || !session?.start_time || !session?.end_time) return null;
  const d = Math.round((new Date(session.end_time).getTime() - new Date(session.start_time).getTime()) / 60000);
  return Number.isFinite(d) && d > 0 && d <= 600 ? d : null;
}

/** A session's length in the staff's forms: the one sent, its own start/end window, else lib/sessionLengths. */
export const rescheduleDuration = (session) => windowOf(session) ?? staffLength(session).minutes;

/**
 * The book-next form's starting length: what koott-b books when it is told none. For a row
 * of the packages view (`ofPackage`) that is the row's `session_minutes`, its next session's.
 * For a session it is koott-b's `next_session_minutes` where it is known, else the length its
 * package sells, never the session's own `session_minutes`: a length typed for that one
 * session is not the next one's. 30 minutes after an assessment
 * or a discovery call, for a koott-b that has to be told.
 */
export function bookNextDuration(row, ofPackage = false) {
  if (ofPackage && minutesSent(row)) return minutesSent(row);
  if (!ofPackage && Number(row?.next_session_minutes) > 0) return Number(row.next_session_minutes);
  const { minutes } = staffLength({ ...row, session_minutes: undefined });
  const short = ['assessment', 'discovery'].includes(String(row?.session_type || '').toLowerCase());
  return short && minutes === 50 && !carriesLength(row) ? 30 : minutes;
}

/**
 * The transfer form's starting length: the session's own, as koott-b puts it in the calendar.
 * '' (keep it) when koott-b could not read it just then (`session_minutes: null`).
 */
export function transferDuration(session) {
  if (carriesLength(session)) return minutesSent(session) ?? '';
  return windowOf(session) ?? bookNextDuration(session);
}

/**
 * The length to send, or undefined to send none. koott-b that has `session_minutes`, null
 * too, keeps a session's own length by itself and takes a length sent as one staff typed, so
 * it gets only one they changed; one without the field books 50 minutes unless it is told.
 */
export function lengthToSend(session, value, starting) {
  const minutes = parseInt(value, 10);
  if (!carriesLength(session)) return minutes;
  return Number.isNaN(minutes) || minutes === starting ? undefined : minutes;
}

/** A relation that may come as an array (Supabase joins) → the row. */
export const one = (r) => (Array.isArray(r) ? r[0] : r) ?? null;

export const personName = (p) => `${(p?.first_name || '').trim()} ${(p?.last_name || '').trim()}`.trim();

/** A file's size limit check: 15 MB, as the old forms. */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/** A number field's text → a number, or null when empty / not a number. */
export function num(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

export const HOURS_12 = Array.from({ length: 12 }, (_, i) => pad(i + 1));
export const MINUTES_15 = ['00', '15', '30', '45'];
export const MINUTES_5 = Array.from({ length: 12 }, (_, i) => pad(i * 5));
