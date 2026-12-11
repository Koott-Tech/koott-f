// Events (admin redesign Phase 5): registrations for the workshop / event
// pages, with attendance.
//
// GET /api/admin/event-registrations (Admin, Operations, Marketing):
// - with ?page= (limit 50 by default, at most 500): flat rows, newest first,
//   { registrations: [{ id, event_slug, event_title, full_name, email,
//   country_code, phone, whatsapp_e164, session_join_url, attendance_status,
//   created_at }], pagination: { page, limit, total } }, filtered by
//   ?event=<slug>, ?status=<attendance> and ?q= (name, email or event slug).
//   The table pages through it with useInfiniteList; the filters go to the
//   server, so the CSV (format=csv) matches the table.
// - without ?page=: { events: [{ event_slug, event_title, registrations }] },
//   every event page (even one with no registrations) with every
//   registration. Loaded once (kept 30 s) for the Event filter, the per-event
//   counts, the forms' event lists and a drawer opened on a registration not
//   on the pages loaded.
//   POST /                  { event_slug, event_title, full_name, email } (emails the join details; also a lead)
//   PUT /:id                any of full_name, email, country_code, phone, event_slug, event_title, attendance_status
//                           (attended for the first time emails the certificate)
//   DELETE /:id
//
// URL keys:
//   filters  q, event (<slug>), status (pending | attended)
//   drawer   registration=<id>; open=<id> becomes registration=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';

/** The drawer's URL key: ?registration=<id>. */
export const REGISTRATION_DRAWER_KEY = 'registration';
/** Saved views page key. */
export const EVENTS_VIEWS_PAGE = 'events';
/** The list endpoint (lib/api/staff's staffFetch base), for paging and CSV. */
export const REGISTRATIONS_ENDPOINT = '/admin/event-registrations';
export const PAGE_SIZE = 50;

export const ATTENDANCE = [
  { value: 'pending', label: 'Not marked', color: 'neutral' },
  { value: 'attended', label: 'Attended', color: 'lime' },
];
export const attendanceOf = (value) =>
  ATTENDANCE.find((a) => a.value === value) || { value: value || '', label: value ? String(value).replace(/_/g, ' ') : 'Not marked', color: 'neutral' };
export const isAttended = (r) => r?.attendance_status === 'attended';

/** The useUrlFilters schema: every key is the endpoint's own. */
export const EVENTS_SCHEMA = {
  q: { type: 'text' },
  event: { type: 'single' },
  status: { type: 'single', values: ATTENDANCE.map((a) => a.value) },
};

/** The URL filters → the endpoint's query (empty ones left out). */
export function apiParams(params = {}) {
  const out = {};
  const q = String(params.q ?? '').trim();
  if (q) out.q = q;
  if (params.event) out.event = String(params.event);
  if (params.status) out.status = String(params.status);
  return out;
}

/** The list endpoint with the current filters, for exportUrl. */
export function exportUrlFor(params) {
  const qs = new URLSearchParams(apiParams(params)).toString();
  return `${REGISTRATIONS_ENDPOINT}${qs ? `?${qs}` : ''}`;
}

/** "Mindful parenting" or, without a title, the slug with spaces. */
export const eventTitle = (e) => e?.event_title || String(e?.event_slug || 'Untitled event').replace(/-/g, ' ');

/**
 * Events for the filter and the forms: [{ value: slug, label, count,
 * attended }] from the grouped answer, most registrations first, plus any
 * event seen only on a loaded row.
 */
export function eventOptions(events = [], rows = []) {
  const out = (events || [])
    .filter((e) => e?.event_slug)
    .map((e) => {
      const regs = e.registrations || [];
      return { value: e.event_slug, label: eventTitle(e), count: regs.length, attended: regs.filter(isAttended).length };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  (rows || []).forEach((r) => {
    if (r?.event_slug && !out.some((o) => o.value === r.event_slug)) out.push({ value: r.event_slug, label: eventTitle(r), count: null, attended: null });
  });
  return out;
}

/** FilterPanel config. */
export function eventsFilterConfig(options = []) {
  return [
    { key: 'event', label: 'Event', type: 'select', options: options.map((o) => ({ value: o.value, label: o.count != null ? `${o.label} (${o.count})` : o.label })), placeholder: 'Every event' },
    { key: 'status', label: 'Attendance', type: 'select', options: ATTENDANCE.map(({ value, label }) => ({ value, label })), placeholder: 'Any' },
  ];
}

/** Totals over the grouped answer: { events, registrations, attended }. */
export function totalsOf(events = []) {
  const regs = (events || []).flatMap((e) => e.registrations || []);
  return { events: (events || []).length, registrations: regs.length, attended: regs.filter(isAttended).length };
}

/** Every registration in the grouped answer as a flat row (the paged shape). */
export function flattenEvents(events = []) {
  return (events || []).flatMap((e) =>
    (e.registrations || []).map((r) => ({ ...r, event_slug: e.event_slug, event_title: eventTitle(e) })),
  );
}

export const findRegistration = (rows, id) => (id ? (rows || []).find((r) => String(r.id) === String(id)) || null : null);

/** "+91 98765 43210" or ''. */
export const phoneText = (r) => `${r?.country_code || ''} ${r?.phone || ''}`.trim();

/** A wa.me link from whatsapp_e164, or null. */
export function whatsappLink(r) {
  const digits = String(r?.whatsapp_e164 || '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : null;
}

/** What to type to delete it: the name, or the email without one. */
export const confirmTextOf = (r) => String(r?.full_name || '').trim() || String(r?.email || '').trim() || 'delete';

/* ------------------------------------------------------------- formatting */

const IST = 'Asia/Kolkata';
export const formatWhen = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: IST }) : '';

/* ------------------------------------------------------------------ forms */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The edit form's starting values. */
export const editValues = (r) => ({
  full_name: r?.full_name || '',
  email: r?.email || '',
  country_code: r?.country_code || '',
  phone: r?.phone || '',
  event_slug: r?.event_slug || '',
});

/** The server's checks, next to their fields. */
export const validateEdit = (v) => ({
  full_name: String(v.full_name || '').trim().length >= 2 ? null : 'Enter the full name.',
  email: EMAIL_RE.test(String(v.email || '').trim()) ? null : 'Enter a valid email.',
  phone: String(v.phone || '').trim() && String(v.phone).trim().length < 6 ? 'Enter at least 6 digits, or leave it blank.' : null,
  event_slug: v.event_slug ? null : 'Pick the event.',
});

/**
 * PUT body, as the old Save sent it (with the event's title). The phone is
 * left out when blank: the server refuses an empty one.
 */
export function editBody(v, options = []) {
  const slug = String(v.event_slug || '').trim();
  const body = {
    full_name: String(v.full_name || '').trim(),
    email: String(v.email || '').trim(),
    country_code: String(v.country_code || '').trim(),
    event_slug: slug,
    event_title: options.find((o) => o.value === slug)?.label || slug.replace(/-/g, ' '),
  };
  const phone = String(v.phone || '').trim();
  if (phone) body.phone = phone;
  return body;
}

/** The edit as the list shows it (the answer's row has the server's column names). */
export function withEdit(r, body) {
  return { ...r, ...body };
}

/** Register a therapist: POST body from the event and the therapist picked. */
export function registerBody({ event_slug, therapist_id }, options = [], therapists = []) {
  const ev = options.find((o) => o.value === event_slug);
  const t = therapists.find((p) => String(p.value) === String(therapist_id));
  if (!ev || !t) return null;
  return { event_slug: ev.value, event_title: ev.label, full_name: t.label || 'Therapist', email: t.email };
}

export const validateRegister = (v, therapists = []) => {
  const t = therapists.find((p) => String(p.value) === String(v.therapist_id));
  return {
    event_slug: v.event_slug ? null : 'Pick the event.',
    therapist_id: !v.therapist_id ? 'Pick the therapist.' : t && !t.email ? 'This therapist has no email on file.' : null,
  };
};

/* ------------------------------------------------------------------- data */

/** useInfiniteList's fetchPage: one page of the list with the filters. */
export async function fetchRegistrationsPage({ page, limit, params }) {
  const d = await staffFetch(REGISTRATIONS_ENDPOINT, { query: { ...apiParams(params), page, limit } });
  const total = Number(d?.pagination?.total);
  return { rows: d?.registrations || [], total: Number.isFinite(total) ? total : null };
}

/** useCachedLoad name + key for the grouped answer (cached 30 s). */
export const EVENTS_CACHE = ['event-registrations-grouped', 'all'];

/** GET /admin/event-registrations without paging → { events }. */
export async function fetchEvents() {
  const d = await staffFetch(REGISTRATIONS_ENDPOINT);
  return { events: d?.events || [] };
}

export const clearEventsCache = () => clearCachedLoad(EVENTS_CACHE[0]);

export const registrationsApi = {
  create: (body) => staffFetch(REGISTRATIONS_ENDPOINT, { method: 'POST', body }),
  update: (id, body) => staffFetch(`${REGISTRATIONS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  remove: (id) => staffFetch(`${REGISTRATIONS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
