// The Therapists page's filters (admin redesign S3.5), kept in the URL by
// useUrlFilters. GET /admin/therapists/summary returns every therapist at
// once and takes only dateFrom / dateTo (the range its booking counts
// cover), so the date range goes to the server and the rest is applied in
// the browser.
//
// URL keys:
//   filters  q, status (active,inactive), group (<id> | none),
//            calendar (synced,not_synced), role (therapist,psychiatrist),
//            flags (duplicate,no_bookings), dateFrom / dateTo
//   drawer   therapist=<psychologist id>; open=<id> (⌘K) becomes therapist=<id>
import { istMonth } from './therapistFormat';

export const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];
export const CALENDAR_OPTIONS = [
  { value: 'synced', label: 'Google Calendar synced' },
  { value: 'not_synced', label: 'Not synced' },
];
export const ROLE_OPTIONS = [
  { value: 'therapist', label: 'Therapists' },
  { value: 'psychiatrist', label: 'Psychiatrists' },
];
export const FLAG_OPTIONS = [
  { value: 'duplicate', label: 'Possible duplicates' },
  { value: 'no_bookings', label: 'No bookings in the range' },
];
export const NO_GROUP = 'none';

/**
 * The useUrlFilters schema. The date range defaults to this IST month (the
 * old page's default), so make it once per page mount.
 */
export function makeSchema(now = new Date()) {
  return {
    q: { type: 'text' },
    status: { type: 'multi', values: STATUS_OPTIONS.map((o) => o.value) },
    group: { type: 'single' },
    calendar: { type: 'multi', values: CALENDAR_OPTIONS.map((o) => o.value) },
    role: { type: 'multi', values: ROLE_OPTIONS.map((o) => o.value) },
    flags: { type: 'multi', values: FLAG_OPTIONS.map((o) => o.value) },
    date: { type: 'dateRange', default: istMonth(now) },
  };
}

/**
 * FilterPanel config. Status and Group come from the groups list, which
 * Operations can't read: without it (groupsReady false) they are left out.
 */
export function filterConfig({ groups = [], groupsReady = false } = {}) {
  return [
    { key: 'date', label: 'Bookings between', type: 'dateRange' },
    groupsReady ? { key: 'status', label: 'Status', type: 'checkboxes', options: STATUS_OPTIONS } : null,
    groupsReady
      ? {
          key: 'group',
          label: 'Group',
          type: 'select',
          placeholder: 'Any group',
          options: [...groups.map((g) => ({ value: String(g.id), label: g.name })), { value: NO_GROUP, label: 'No group' }],
        }
      : null,
    { key: 'role', label: 'Role', type: 'checkboxes', options: ROLE_OPTIONS },
    { key: 'calendar', label: 'Calendar', type: 'checkboxes', options: CALENDAR_OPTIONS },
    { key: 'flags', label: 'Needs a look', type: 'checkboxes', options: FLAG_OPTIONS },
  ].filter(Boolean);
}

/** The summary endpoint's params: just the range. */
export function summaryParams(params) {
  const out = {};
  if (params?.dateFrom) out.dateFrom = params.dateFrom;
  if (params?.dateTo) out.dateTo = params.dateTo;
  return out;
}

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

/** The rows that match the flat URL params (everything but the range). */
export function applyFilters(rows, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const status = list(params.status);
  const calendar = list(params.calendar);
  const role = list(params.role);
  const flags = list(params.flags);
  const group = params.group ? String(params.group) : '';
  return (rows || []).filter((r) => {
    if (q) {
      const hay = [r.name, r.email, r.phone, r.summary?.psychologist?.firstName, r.summary?.psychologist?.lastName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (status.length && r.active != null && !status.includes(r.active ? 'active' : 'inactive')) return false;
    if (group) {
      if (group === NO_GROUP ? r.groupId : String(r.groupId ?? '') !== group) return false;
    }
    if (calendar.length && !calendar.includes(r.calendar ? 'synced' : 'not_synced')) return false;
    if (role.length && !role.includes(r.role)) return false;
    if (flags.includes('duplicate') && !r.duplicate) return false;
    if (flags.includes('no_bookings') && r.bookingsCount > 0) return false;
    return true;
  });
}
