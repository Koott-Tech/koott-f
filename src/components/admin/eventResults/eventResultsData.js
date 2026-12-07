// Event results (admin redesign S7.3): per event, how many registered,
// attended, became clients and paid.
//
// GET /api/leads/event-results → { events: [{ slug, title, registrations,
// attended, converted, paying, first, last }] }, newest last registration
// first (koott-b leadsController.eventResults). Every event in one answer;
// slug 'unknown' collects registrations without one. Operations, Marketing,
// admins and superadmins (allowRoles('operations', 'marketing')).
//
// URL keys: q (search, event title or slug).
import { formatDay, matchesText } from '../cms/cmsFormat';

export { formatDay };

/** useCachedLoad name + key (cached 30 s). */
export const EVENT_RESULTS_CACHE = ['event-results', 'all'];
export const EVENT_RESULTS_ENDPOINT = '/leads/event-results';

/** The useUrlFilters schema. */
export const EVENT_RESULTS_SCHEMA = { q: { type: 'text' } };

/** "40%" (rounded), or "—" with nothing to divide by. */
export const pct = (a, b) => (b ? `${Math.round((Number(a) / Number(b)) * 100)}%` : '—');

/** "3 Dec 2026 – 5 Dec 2026", or the one day when both are the same. */
export function dayRange(first, last) {
  const a = formatDay(first);
  const b = formatDay(last);
  if (!a || !b) return a || b || '';
  return a === b ? a : `${a} – ${b}`;
}

export function filterEventResults(events, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  return (events || []).filter((e) => matchesText(q, e.title, e.slug));
}

/** Totals over the given events. */
export function eventResultTotals(events) {
  const out = { events: 0, registrations: 0, attended: 0, converted: 0, paying: 0 };
  (events || []).forEach((e) => {
    out.events += 1;
    out.registrations += Number(e.registrations) || 0;
    out.attended += Number(e.attended) || 0;
    out.converted += Number(e.converted) || 0;
    out.paying += Number(e.paying) || 0;
  });
  return out;
}

/** The event's registrations on Marketing's Event registrations page, or null for "unknown". */
export const registrationsPath = (e) =>
  e?.slug && e.slug !== 'unknown' ? `/marketing/event-registrations?event=${encodeURIComponent(e.slug)}` : null;
