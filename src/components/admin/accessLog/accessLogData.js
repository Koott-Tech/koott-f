// Access log (admin redesign Phase 5): who viewed or changed a client, lead,
// session or staff record, and when. Read-only; admins only.
//
// GET /api/leads/access-log?resource=&who=&record=&from= pages when ?page= is
// given (limit 50 by default, at most 500) and then answers
// { entries, pagination: { page, limit, total } }, newest first. Every filter
// goes to the server, so the CSV matches the table.
//
// Entry { id, user_id, user_email, user_role, action, resource, resource_id,
//         timestamp, at, details, actor: { id, email, name, role },
//         labels?: { from, to }, verb, record }
//
// URL keys:
//   filters  resource (client | lead | session | staff), who (email, partial),
//            record (a record id), from (YYYY-MM-DD, India time)
//   drawer   entry=<id>; open=<id> (⌘K, inbox) becomes entry=
import { staffFetch } from '@/lib/api/staff';
import { formatHistoryEntry, humanise } from '@/components/admin/kit/formatHistory';

/** The drawer's URL key: ?entry=<id>. */
export const ENTRY_DRAWER_KEY = 'entry';
/** Saved views page key. */
export const ACCESS_LOG_VIEWS_PAGE = 'access-log';
/** The list endpoint (lib/api/staff's staffFetch base), for paging and CSV. */
export const ACCESS_LOG_ENDPOINT = '/leads/access-log';
export const PAGE_SIZE = 50;

export const RESOURCES = [
  { value: 'client', label: 'Clients', one: 'Client' },
  { value: 'lead', label: 'Leads', one: 'Lead' },
  { value: 'session', label: 'Sessions', one: 'Session' },
  { value: 'staff', label: 'Staff', one: 'Staff member' },
];
export const resourceLabel = (value) => RESOURCES.find((r) => r.value === value)?.one || humanise(value) || 'Record';

export const VERBS = {
  viewed: { label: 'Viewed', color: 'soft' },
  changed: { label: 'Changed', color: 'yellow' },
  converted: { label: 'Converted', color: 'lime' },
  created: { label: 'Created', color: 'blue' },
};
export const verbOf = (verb) => VERBS[verb] || { label: humanise(verb) || 'Other', color: 'neutral' };

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The useUrlFilters schema: every key is the endpoint's own. */
export const ACCESS_LOG_SCHEMA = {
  resource: { type: 'single', values: RESOURCES.map((r) => r.value) },
  who: { type: 'text' },
  record: { type: 'text' },
  from: { type: 'single' },
};

/**
 * The URL filters → the endpoint's query (empty ones left out). `from` is a
 * day in the URL and the start of that day in India time on the wire; a
 * malformed day is dropped (the server would answer 400).
 */
export function apiParams(params = {}) {
  const out = {};
  if (RESOURCES.some((r) => r.value === params.resource)) out.resource = params.resource;
  const who = String(params.who ?? '').trim();
  if (who) out.who = who;
  const record = String(params.record ?? '').trim();
  if (record) out.record = record;
  if (DAY_RE.test(String(params.from ?? ''))) out.from = `${params.from}T00:00:00+05:30`;
  return out;
}

/** The list endpoint with the current filters, for exportUrl. */
export function exportUrlFor(params) {
  const qs = new URLSearchParams(apiParams(params)).toString();
  return `${ACCESS_LOG_ENDPOINT}${qs ? `?${qs}` : ''}`;
}

/** FilterPanel config (who, record and from are fields of their own). */
export const ACCESS_LOG_FILTER_CONFIG = [
  { key: 'resource', label: 'Record type', type: 'select', options: RESOURCES.map(({ value, label }) => ({ value, label })), placeholder: 'All records' },
];

/**
 * Where an entry's record opens:
 * - { kind: 'client', id }: the client drawer (ClientLink, ?client=)
 * - { kind: 'href', href }: the lead or booking drawer on its page
 *   (/admin/leads?lead=<id>, /admin/bookings?booking=<id>)
 * - null: no drawer (staff records, deleted leads, no id).
 */
export function recordTarget(entry) {
  const id = entry?.resource_id;
  if (!id) return null;
  const enc = encodeURIComponent(id);
  switch (entry.resource) {
    case 'client':
      return { kind: 'client', id: String(id) };
    case 'lead':
      return entry.record === 'Lead (deleted)' ? null : { kind: 'href', href: `/admin/leads?lead=${enc}` };
    case 'session':
      return { kind: 'href', href: `/admin/bookings?booking=${enc}` };
    default:
      return null;
  }
}

const SHOWN_DETAIL_KEYS = new Set(['field', 'from', 'to']);

/** details keys other than field / from / to (via, undoable, revert_of, …) as [{ key, label, value }]. */
export function otherDetails(details) {
  if (!details || typeof details !== 'object') return [];
  return Object.entries(details)
    .filter(([k, v]) => !SHOWN_DETAIL_KEYS.has(k) && v !== null && v !== undefined && v !== '')
    .map(([k, v]) => ({
      key: k,
      label: humanise(k),
      value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'object' ? JSON.stringify(v) : String(v),
    }));
}

/**
 * One entry, readable: formatHistoryEntry's line plus a title for the row
 * and the drawer ("Status changed Upcoming → No-show", "Viewed client").
 */
export function describeEntry(entry, now) {
  const h = formatHistoryEntry(entry, { now });
  const what = resourceLabel(entry?.resource).toLowerCase();
  const title = h.kind === 'change' ? h.summary : `${verbOf(entry?.verb).label} ${what}`;
  return { ...h, title };
}

/** Who did it: { name, email, role } with the actor block first, then the bare row. */
export function whoOf(entry) {
  const a = entry?.actor || {};
  const email = a.email || entry?.user_email || '';
  return { name: a.name || email || 'Unknown', email, role: a.role || entry?.user_role || '' };
}

export const findEntry = (rows, id) => (id ? (rows || []).find((e) => String(e.id) === String(id)) || null : null);

/* ------------------------------------------------------------------- data */

// Requests on their way, by query. useInfiniteList starts page 1 again when
// its effect re-runs (React's development double effect, a remount while the
// page is loading); an identical request already on its way is shared, so the
// log is asked once. The entry is dropped as soon as it settles, so Refresh
// and a later visit still ask again.
const inFlight = new Map();

/** useInfiniteList's fetchPage: one page of the log with the filters. */
export function fetchEntriesPage({ page, limit, params }) {
  const query = { ...apiParams(params), page, limit };
  const key = JSON.stringify(query);
  let request = inFlight.get(key);
  if (!request) {
    request = staffFetch(ACCESS_LOG_ENDPOINT, { query })
      .then((d) => {
        const total = Number(d?.pagination?.total);
        return { rows: d?.entries || [], total: Number.isFinite(total) ? total : null };
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, request);
  }
  return request;
}

/**
 * For a drawer opened on an entry that isn't on the pages loaded so far
 * (a link, ⌘K): the newest 300, unfiltered, once (cached 30 s).
 */
export const RECENT_CACHE = ['access-log-recent', 'all'];
export async function fetchRecentEntries() {
  const d = await staffFetch(ACCESS_LOG_ENDPOINT);
  return { entries: d?.entries || [] };
}
