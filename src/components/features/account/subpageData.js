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

/**
 * The session's summary: all of a completion that a client reads. The report is written for
 * other therapists and Koott's team, and the notes are the therapist's own (story 5.2, the
 * user's decision of 23 December 2026), so nothing here reads either.
 */
export const summaryOf = (s) => s?.summary || s?.session_summary || '';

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

/** The form from a profile: the name in one piece, and the number split into its code and the rest. */
export function profileFormOf(profile) {
  const p = profile || {};
  return {
    name: [p.first_name, p.last_name].filter(Boolean).join(' ').trim(),
    first_name: p.first_name || '',
    ...splitPhone(p.phone_number),
    email: p.email || '',
    verified: Boolean(p.phone_number && p.phone_verified_at),
  };
}

/** Whether the profile already carries a name (then the form fills from it, with no read). */
export const hasName = (profile) => Boolean(profile?.first_name || profile?.last_name);

/**
 * The one Name field as koott-b stores it. Unchanged, or with the same first name in front,
 * the stored split stays ("Mary Ann" + "Jose"); a new name's first word is the first name.
 */
export function nameParts(name, stored = {}) {
  const typed = String(name || '').trim().replace(/\s+/g, ' ');
  const first = String(stored.first_name || '').trim().replace(/\s+/g, ' ');
  if (first && (typed === first || typed.startsWith(`${first} `))) {
    return { first_name: first, last_name: typed.slice(first.length).trim() };
  }
  const [head = '', ...rest] = typed.split(' ');
  return { first_name: head, last_name: rest.join(' ') };
}

/**
 * The PUT /clients/profile body: only what the screen shows. The child's name and age, the
 * time zone and the rest are left out, so koott-b keeps them. The number goes along only
 * while it is not verified (a verified one is locked).
 */
export function profilePayload(form, { withPhone = false } = {}) {
  const payload = nameParts(form.name, form);
  if (withPhone) payload.phone_number = form.country_code + form.phone_number;
  return payload;
}
