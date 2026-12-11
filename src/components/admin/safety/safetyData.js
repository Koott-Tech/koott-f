// Safety alerts (admin redesign Phase 5): urgent safety concerns raised by
// therapists and staff, and who the clinical lead is (alerts are emailed to
// them at once).
//
// GET /api/safety/alerts?status= pages when ?page= is given (limit 50 by
// default, at most 500) and then answers
// { alerts, canAct, pagination: { page, limit, total } }, newest first.
// Admins and the clinical lead see every alert and may act (canAct); anyone
// else sees only the alerts they raised, read-only. The table pages through
// it with useInfiniteList; the status filter goes to the server, so the CSV
// matches the table.
//
// Status only moves forward: open → acknowledged → closed (PATCH
// /safety/alerts/:id { status, note? }; the server refuses anything else),
// so neither change can be undone.
//
// URL keys:
//   filters  status (open | acknowledged | closed)
//   drawer   alert=<id>; open=<id> (⌘K, inbox) becomes alert=
import { safetyApi, staffFetch } from '@/lib/api/staff';

/** The drawer's URL key: ?alert=<id>. */
export const ALERT_DRAWER_KEY = 'alert';
/** Saved views page key. */
export const SAFETY_VIEWS_PAGE = 'safety';
/** The list endpoint (lib/api/staff's staffFetch base), for paging and CSV. */
export const SAFETY_ENDPOINT = '/safety/alerts';
export const PAGE_SIZE = 50;

export const STATUSES = [
  { value: 'open', label: 'Open', color: 'rose' },
  { value: 'acknowledged', label: 'Acknowledged', color: 'yellow' },
  { value: 'closed', label: 'Closed', color: 'neutral' },
];
export const statusOf = (value) => STATUSES.find((s) => s.value === value) || { value, label: value || 'Unknown', color: 'neutral' };

/** The useUrlFilters schema: the endpoint's own key. */
export const SAFETY_SCHEMA = {
  status: { type: 'single', values: STATUSES.map((s) => s.value) },
};

/** The URL filters → the endpoint's query (empty ones and unknown statuses left out). */
export function apiParams(params = {}) {
  const out = {};
  if (STATUSES.some((s) => s.value === params.status)) out.status = params.status;
  return out;
}

/** The list endpoint with the current filters, for exportUrl. */
export function exportUrlFor(params) {
  const qs = new URLSearchParams(apiParams(params)).toString();
  return `${SAFETY_ENDPOINT}${qs ? `?${qs}` : ''}`;
}

/** FilterPanel config. */
export const SAFETY_FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'select', options: STATUSES.map(({ value, label }) => ({ value, label })), placeholder: 'Any status' },
];

/** What someone may do to an alert: canAct is the list's (admins and the clinical lead). */
export function alertActions(alert, canAct) {
  const status = alert?.status;
  return {
    canAcknowledge: Boolean(canAct && status === 'open'),
    canClose: Boolean(canAct && alert && status !== 'closed'),
  };
}

/** PATCH body for Close: the closing note, as the old prompt sent it (none when blank). */
export function closeBody(v = {}) {
  const note = String(v.note || '').trim();
  return note ? { status: 'closed', note } : { status: 'closed' };
}

export const validateClose = (v) => ({ note: String(v.note || '').length > 1000 ? 'Keep the note under 1,000 characters.' : null });

/**
 * An updated alert (PATCH answers the bare row, without raisedBy) merged
 * over the one on screen.
 */
export const mergeAlert = (current, updated) => ({ ...(current || {}), ...(updated || {}) });

export const findAlert = (rows, id) => (id ? (rows || []).find((a) => String(a.id) === String(id)) || null : null);

/* ---------------------------------------------------------- clinical lead */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The clinical lead form's starting values. */
export function leadValues(lead) {
  return { person: lead?.key || '', backup: lead?.backupEmail || '', phone: lead?.phone || '' };
}

export function validateLead(v) {
  const backup = String(v.backup || '').trim();
  return {
    person: v.person ? null : 'Pick the clinical lead.',
    backup: backup && !EMAIL_RE.test(backup) ? 'Enter an email address, or leave it empty.' : null,
  };
}

/** PUT /safety/lead body, as the old Save sent it (blank optional fields left out, which clears them). */
export function leadBody(v) {
  const backup = String(v.backup || '').trim();
  const phone = String(v.phone || '').trim();
  return { person: v.person, backup_email: backup || undefined, phone: phone || undefined };
}

/* ------------------------------------------------------------- formatting */

const IST = 'Asia/Kolkata';
export const formatWhen = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: IST }) : '';

/** "Asha Menon · client K-1A2B3C" / "Asha Menon". */
export const alertTitle = (a) => `${a?.raisedBy || 'Unknown'}${a?.client_ref ? ` · client ${a.client_ref}` : ''}`;

/* ------------------------------------------------------------------- data */

/** useInfiniteList's fetchPage: one page with the filters; canAct rides along. */
export async function fetchAlertsPage({ page, limit, params }) {
  const d = await staffFetch(SAFETY_ENDPOINT, { query: { ...apiParams(params), page, limit } });
  const total = Number(d?.pagination?.total);
  return { rows: d?.alerts || [], total: Number.isFinite(total) ? total : null, canAct: Boolean(d?.canAct) };
}

/** useCachedLoad name + key for the clinical lead, cached 30 s. */
export const LEAD_CACHE = ['safety-lead', 'one'];
export async function fetchLead() {
  const d = await safetyApi.lead();
  return { lead: d?.lead || null };
}

/**
 * For a drawer opened on an alert that isn't on the pages loaded so far
 * (a link, ⌘K): the newest 200, unfiltered, once (cached 30 s).
 */
export const RECENT_CACHE = ['safety-alerts-recent', 'all'];
export async function fetchRecentAlerts() {
  const d = await safetyApi.list();
  return { alerts: d?.alerts || [], canAct: Boolean(d?.canAct) };
}
