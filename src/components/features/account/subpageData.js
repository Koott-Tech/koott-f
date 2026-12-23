/**
 * What the four account sub-pages read out of koott-b's answers (story 5.1): Personal
 * details, Packages, Receipts and Reports. The rules are today's, moved out of the old
 * page files so they can be tested on their own; only the dates changed, which are now
 * always India's (the IST helpers), whatever the machine's zone.
 */

import { dayOf } from '@/lib/format';
import { IST } from '@/lib/sessionClock';

/* ── dates and times, always in India's zone ─────────────────────────────── */

/** A plain calendar day ('2026-11-26', or an ISO stamp's first ten) as noon in India. */
const istNoon = (ymd) => {
  const day = String(ymd || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const d = new Date(`${day}T12:00:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** A wall-clock time ('18:00:00') on a fixed India day, so it reads the same anywhere. */
const istClock = (hms) => {
  const m = String(hms || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(`2000-01-01T${m[1].padStart(2, '0')}:${m[2]}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Receipts' session date, as today: "26 November 2026". */
export function receiptDay(ymd) {
  const d = istNoon(ymd);
  return d ? d.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: IST }) : '';
}

/** Receipts' session time, as today: "06:00 pm". */
export function receiptTime(hms) {
  const d = istClock(hms);
  return d ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: IST }) : '';
}

/** Reports' date, as today: "November 26, 2026"; "N/A" with none. */
export function reportDay(ymd) {
  if (!ymd) return 'N/A';
  const d = istNoon(ymd);
  return d ? d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: IST }) : String(ymd);
}

/** Reports' time, as today: "6:00 PM"; "N/A" with none. */
export function reportTime(hms) {
  if (!hms) return 'N/A';
  const m = String(hms).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return String(hms);
  const hour = Number(m[1]);
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${m[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
}

/** When a pack was bought, in India: "20 Nov 2026" (it was the browser's own format). */
export const purchasedDay = (iso) => dayOf(iso, IST);

/* ── Packages ────────────────────────────────────────────────────────────── */

/**
 * GET /clients/packages' rows with today's session counts: total from the row, else the
 * catalogue package's count; remaining from the row, else one fewer than the total.
 */
export function packagesOf(answer) {
  const rows = answer?.data?.clientPackages || [];
  return (Array.isArray(rows) ? rows : []).map((pkg) => {
    const total = Number.isFinite(pkg.total_sessions) ? pkg.total_sessions : Number(pkg.package?.session_count) || 0;
    const remaining = Number.isFinite(pkg.remaining_sessions) ? pkg.remaining_sessions : Math.max(total - 1, 0);
    return { ...pkg, total_sessions: total, remaining_sessions: remaining };
  });
}

/** "3 sessions remaining", "1 session remaining", or "No sessions remaining". */
export const remainingLine = (n) => (n > 0 ? `${n} session${n !== 1 ? 's' : ''} remaining` : 'No sessions remaining');

/* ── Receipts ────────────────────────────────────────────────────────────── */

/** GET /clients/receipts answers the list itself as `data`. */
export const receiptsOf = (answer) => (Array.isArray(answer?.data) ? answer.data : []);

/** "Package of 6", or "Individual". */
export const receiptKind = (r) => (r?.session_type === 'package' && r?.package_session_count ? `Package of ${r.package_session_count}` : 'Individual');

/* ── Reports ─────────────────────────────────────────────────────────────── */

export const REPORT_SEPARATOR = '--- Report ---';

/** The session's summary for the client. */
export const summaryOf = (s) => s?.summary || s?.session_summary || '';

/** What a completion adds to the report for Koott's team (both completion forms write these headings). */
const TEAM_PART = /--- (?:Message to Operations|Client Opening Statement|Operation Attachments) ---/;

/**
 * The session's report for the client: the part of the notes after "--- Report ---",
 * else the report field. Never the part before the separator, and never
 * summary_notes as such: those are the therapist's own notes (today's rule; koott-b
 * also leaves them out of every client answer). Nor what follows the report for the
 * team: the message to operations, the opening statement and the attachments (story 5.2).
 */
export function reportOf(s) {
  const notes = s?.summary_notes || s?.session_notes || '';
  const report = notes.includes(REPORT_SEPARATOR)
    ? notes.split(REPORT_SEPARATOR)[1]
    : s?.report || s?.session_report || '';
  const team = report.search(TEAM_PART);
  return (team < 0 ? report : report.slice(0, team)).trim();
}

/** Whether the client has already given feedback (words or stars). */
export const hasFeedback = (s) => Boolean(s?.feedback || s?.rating);

/** Reports' rows and paging from GET /clients/sessions?status=completed: free assessments left out. */
export function reportsOf(answer, perPage = 5) {
  const list = answer?.data?.sessions || [];
  const rows = (Array.isArray(list) ? list : []).filter((s) => s.session_type !== 'free_assessment');
  const free = (Array.isArray(list) ? list : []).length - rows.length;
  const total = Math.max(0, (answer?.data?.pagination?.total || 0) - free);
  return { rows, total, pages: Math.max(1, Math.ceil(total / perPage)) };
}

/* ── Personal details ────────────────────────────────────────────────────── */

/** The country codes Personal details offers, as today (order and flags kept). */
export const PROFILE_CODES = [
  { id: '+91', label: '🇮🇳 +91' },
  { id: '+1', label: '🇺🇸 +1' },
  { id: '+44', label: '🇬🇧 +44' },
  { id: '+33', label: '🇫🇷 +33' },
  { id: '+49', label: '🇩🇪 +49' },
  { id: '+81', label: '🇯🇵 +81' },
  { id: '+86', label: '🇨🇳 +86' },
  { id: '+971', label: '🇦🇪 +971' },
  { id: '+966', label: '🇸🇦 +966' },
  { id: '+65', label: '🇸🇬 +65' },
];

const PLACEHOLDER_NAMES = ['Pending', 'pending', 'Update', 'update'];

/**
 * The stored number split into its code and the rest. "+91…" and a twelve-digit
 * "91…" are India, as today; a "+" number with another of the offered codes keeps
 * that code (the longest that matches), so saving it unchanged sends it back as it was.
 * Anything else stays whole under +91.
 */
export function splitPhone(stored) {
  const phone = String(stored || '');
  if (phone.startsWith('+91')) return { country_code: '+91', phone_number: phone.substring(3) };
  if (phone.startsWith('91') && phone.length > 10) return { country_code: '+91', phone_number: phone.substring(2) };
  const other = PROFILE_CODES.map((c) => c.id).sort((a, b) => b.length - a.length).find((code) => phone.startsWith(code));
  if (other) return { country_code: other, phone_number: phone.substring(other.length) };
  return { country_code: '+91', phone_number: phone };
}

/** The form from a profile, with today's placeholder clean-up (child name "Pending", age 1). */
export function profileFormOf(profile) {
  const p = profile || {};
  const childName = p.child_name && !PLACEHOLDER_NAMES.includes(p.child_name) ? p.child_name : '';
  const childAge = p.child_age && p.child_age !== 1 && p.child_age !== null ? String(p.child_age) : '';
  return {
    first_name: p.first_name || '',
    last_name: p.last_name || '',
    ...splitPhone(p.phone_number),
    child_name: childName,
    child_age: childAge,
  };
}

/** Whether the profile already carries a name (then the form fills from it, with no read). */
export const hasName = (profile) => Boolean(profile?.first_name || profile?.last_name);

/** The PUT /clients/profile body, exactly as today's page built it. */
export function profilePayload(form) {
  const payload = {
    first_name: form.first_name,
    phone_number: form.country_code + form.phone_number,
  };
  if (form.last_name !== undefined && form.last_name !== null) payload.last_name = form.last_name.trim() || '';
  if (form.child_name !== undefined && form.child_name !== null) payload.child_name = form.child_name.trim() || '';
  if (form.child_age !== undefined && form.child_age !== null && form.child_age !== '' && form.child_age !== '0') {
    const age = Number(form.child_age);
    if (!Number.isNaN(age) && age > 0) payload.child_age = age;
  } else if (form.child_age === '' || form.child_age === null || form.child_age === '0') {
    payload.child_age = null;
  }
  return payload;
}
