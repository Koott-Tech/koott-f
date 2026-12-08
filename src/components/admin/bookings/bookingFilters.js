// The Bookings page's filters (admin redesign S3.1). Every key is a query
// parameter of GET /admin/sessions/all, kept in the page URL by useUrlFilters,
// so a link, a saved view and the CSV export all name the same list.
//
// URL keys: status, session_type, source, psychologist_id, client_id,
// dateFrom/dateTo, search, sort, order, view.

/**
 * Status: one at a time, as the server reads some values specially. No
 * status in the URL means Upcoming (the default, as on the old page), which
 * the server gets as status=booked and reads as booked + rescheduled.
 * `all` sends no status.
 */
export const UPCOMING = 'booked';
export const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'no_show', label: 'No-show' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'pending', label: 'Pending (overdue)' }, // open sessions whose slot has passed
  { value: 'rescheduled', label: 'Rescheduled' },
];

/** "Platform" in the old page: the session type. */
export const PLATFORM_OPTIONS = [
  { value: 'individual', label: 'Individual' },
  { value: 'couple', label: 'Couple' },
  { value: 'package', label: 'Package' },
];

export const SOURCE_OPTIONS = [
  { value: 'website', label: 'Website' },
  { value: 'admin_manual', label: 'Admin-created' },
];

/** Special views of the page; '' is the bookings list. */
export const VIEW_OPTIONS = [{ value: 'packages', label: 'Packages with sessions left' }];

export const SORTS = [
  { id: 'created_at:desc', label: 'Newest bookings first', sort: 'created_at', order: 'desc' },
  { id: 'created_at:asc', label: 'Oldest bookings first', sort: 'created_at', order: 'asc' },
  { id: 'scheduled_date:asc', label: 'Session date, earliest', sort: 'scheduled_date', order: 'asc' },
  { id: 'scheduled_date:desc', label: 'Session date, latest', sort: 'scheduled_date', order: 'desc' },
];

const values = (list) => list.map((o) => o.value);

/** useUrlFilters schema. */
export const SCHEMA = {
  status: { type: 'single', values: values(STATUS_OPTIONS) },
  session_type: { type: 'single', values: values(PLATFORM_OPTIONS) },
  source: { type: 'single', values: values(SOURCE_OPTIONS) },
  psychologist_id: { type: 'single' },
  client_id: { type: 'single' },
  date: { type: 'dateRange' },
  search: { type: 'text' },
  view: { type: 'single', values: values(VIEW_OPTIONS) },
  sort: { type: 'single', default: 'created_at', values: ['created_at', 'scheduled_date'], count: false },
  order: { type: 'single', default: 'desc', values: ['asc', 'desc'], count: false },
};

/** FilterPanel config; therapist options arrive from the API. */
export function filterConfig({ therapists = [], view = '' } = {}) {
  const viewGroup = { key: 'view', label: 'View', type: 'select', options: VIEW_OPTIONS, placeholder: 'All bookings' };
  // The packages view lists packages, not sessions: the session filters don't apply to it.
  if (view === 'packages') return [viewGroup];
  return [
    { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS, placeholder: 'Upcoming' },
    { key: 'session_type', label: 'Platform', type: 'select', options: PLATFORM_OPTIONS, placeholder: 'All platforms' },
    { key: 'source', label: 'Source', type: 'select', options: SOURCE_OPTIONS, placeholder: 'All sources' },
    { key: 'psychologist_id', label: 'Therapist', type: 'select', options: therapists, placeholder: 'Any therapist' },
    { key: 'date', label: 'Date', type: 'dateRange' },
    viewGroup,
  ];
}

/**
 * The URL filters (useUrlFilters' params) → /admin/sessions/all params.
 * No status → Upcoming; `all` → no status. `view` is the page's own key and
 * never goes to the server.
 */
export function toApiParams(params) {
  const { view, status, ...rest } = params || {};
  if (!status) return { ...rest, status: UPCOMING };
  if (status === 'all') return rest;
  return { ...rest, status };
}

/**
 * The quick status tabs above the table: the statuses people switch between
 * most, in the same `status` URL key as the filter panel's Status. 'upcoming'
 * stands for no status in the URL, the default. On hold and Rescheduled stay in the panel only.
 */
export const STATUS_TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
  { id: 'no_show', label: 'No-show' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All' },
];

/** The status label shown for the current filter. */
export function statusFilterLabel(status) {
  if (!status) return 'Upcoming';
  return STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status;
}

export function sortId(filters) {
  return `${filters.sort || 'created_at'}:${filters.order || 'desc'}`;
}
