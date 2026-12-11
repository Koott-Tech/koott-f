// Lead sources (admin redesign Phase 5): a report of leads, contacted,
// converted and paying clients per source over a date range, plus paid
// bookings and leads per channel and why leads were lost.
//
// GET /api/leads/sources?from=&to= (YYYY-MM-DD, IST, both included; without
// them the server takes the last 90 days) → { from, to, sources: [{ source,
// leads, contacted, converted, lost, paying }], lostReasons: [{ reason,
// count }], channels: [{ label, channel, leads, contacted, converted,
// paying }], bookingChannels: [{ label, channel, bookings, clients, revenue }] }.
// Admins, Operations and Marketing may call it. ?format=csv gives the
// per-source table only.
//
// URL keys:
//   period  '' (last 90 days, the default) | 30 | 365 | custom
//   from, to  the custom dates (only read while period=custom)
import { addDaysYmd, formatIndianNumber, formatRange, istYmd, percentChange } from '@/components/admin/home/homeFormat';
import { sourceLabel } from '@/components/admin/leads/leadFormat';
import { staffFetch } from '@/lib/api/staff';

/** The report endpoint (lib/api/staff's staffFetch base), for the data and the CSV. */
export const LEAD_SOURCES_ENDPOINT = '/leads/sources';
/** Saved views page key (Admin and Marketing may both use /admin/views). */
export const LEAD_SOURCES_VIEWS_PAGE = 'lead-sources';
/** useCachedLoad name; the key is the from–to range (cached 30 s). */
export const LEAD_SOURCES_CACHE = 'lead-sources';

export const PERIOD_OPTIONS = [
  { value: '30', label: 'Last 30 days', days: 30 },
  { value: '365', label: 'Last 12 months', days: 365 },
  { value: 'custom', label: 'Custom dates' },
];
export const DEFAULT_DAYS = 90;

/** The useUrlFilters schema: a preset, or custom dates in ?from=&to=. */
export const LEAD_SOURCES_SCHEMA = {
  period: { type: 'single', values: PERIOD_OPTIONS.map((p) => p.value) },
  range: { type: 'dateRange', from: 'from', to: 'to' },
};

/** FilterPanel config: the dates show only for Custom dates. */
export function leadSourcesFilterConfig(params = {}) {
  return [
    { key: 'period', label: 'Period', type: 'select', options: PERIOD_OPTIONS.map(({ value, label }) => ({ value, label })), placeholder: 'Last 90 days' },
    params.period === 'custom' ? { key: 'range', label: 'Dates', type: 'dateRange', placeholder: 'Pick the dates' } : null,
  ].filter(Boolean);
}

/**
 * The URL filters → { from, to } (YYYY-MM-DD, IST, both included). Presets
 * end today and count today in their days. Custom dates need both ends (one
 * alone is a single day); without them it is the default 90 days.
 */
export function effectiveRange(params = {}, today = istYmd()) {
  if (params.period === 'custom' && (params.from || params.to)) {
    const from = params.from || params.to;
    const to = params.to || params.from;
    return from <= to ? { from, to } : { from: to, to: from };
  }
  const preset = PERIOD_OPTIONS.find((p) => p.value === params.period && p.days);
  const days = preset?.days ?? DEFAULT_DAYS;
  return { from: addDaysYmd(today, -(days - 1)), to: today };
}

/** Days in a range, both ends included. */
export function daysIn(range) {
  const a = Date.parse(`${range.from}T00:00:00Z`);
  const b = Date.parse(`${range.to}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 864e5) + 1 : 0;
}

/** The same number of days just before `range`, for the change on the stat cards. */
export function previousRange(range) {
  const n = daysIn(range);
  return { from: addDaysYmd(range.from, -n), to: addDaysYmd(range.from, -1) };
}

/** The range as a query string ("from=…&to=…"). */
export const rangeQuery = (range) => new URLSearchParams({ from: range.from, to: range.to }).toString();

/** The report endpoint with the range, for exportUrl (the CSV is the per-source table). */
export const exportUrlFor = (range) => `${LEAD_SOURCES_ENDPOINT}?${rangeQuery(range)}`;

/** A description of the range for the header: "Last 90 days · 9 Sep – 7 Dec". */
export function rangeLabel(params = {}, range) {
  const preset = PERIOD_OPTIONS.find((p) => p.value === params.period && p.days);
  const name = params.period === 'custom' && (params.from || params.to) ? 'Custom dates' : preset?.label || `Last ${DEFAULT_DAYS} days`;
  return `${name} · ${formatRange(range)}`;
}

/* ---------------------------------------------------------------- numbers */

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** "42%" of a over b; "—" without b. */
export const pct = (a, b) => (n(b) ? `${Math.round((n(a) / n(b)) * 100)}%` : '—');

/** The per-source rows summed: { leads, contacted, converted, lost, paying }. */
export function totalsOf(sources) {
  return (sources || []).reduce(
    (t, s) => ({
      leads: t.leads + n(s.leads),
      contacted: t.contacted + n(s.contacted),
      converted: t.converted + n(s.converted),
      lost: t.lost + n(s.lost),
      paying: t.paying + n(s.paying),
    }),
    { leads: 0, contacted: 0, converted: 0, lost: 0, paying: 0 },
  );
}

/**
 * The stat cards: leads, contacted, converted and paying clients, each with
 * the change against the period before (null when there is none to compare,
 * e.g. 0 → 5), and lead → paying as a rate.
 */
export function statCards(current, previous) {
  const cur = totalsOf(current?.sources);
  const prev = previous ? totalsOf(previous.sources) : null;
  const change = (key) => (prev ? percentChange(cur[key], prev[key]) : null);
  const rate = (t) => (t.leads ? Math.round((t.paying / t.leads) * 1000) / 10 : null);
  const curRate = rate(cur);
  const prevRate = prev ? rate(prev) : null;
  return [
    { key: 'leads', label: 'Leads', value: formatIndianNumber(cur.leads), change: change('leads') },
    { key: 'contacted', label: 'Contacted', value: formatIndianNumber(cur.contacted), change: change('contacted') },
    { key: 'converted', label: 'Converted', value: formatIndianNumber(cur.converted), change: change('converted') },
    { key: 'paying', label: 'Paying clients', value: formatIndianNumber(cur.paying), change: change('paying') },
    {
      key: 'rate',
      label: 'Lead → paying',
      value: curRate == null ? '—' : `${curRate}%`,
      change: curRate != null && prevRate != null ? percentChange(curRate, prevRate) : null,
    },
  ];
}

/** The per-source rows for the table and the chart: the label and lead → paying added; most leads first. */
export function sourceRows(sources) {
  return (sources || [])
    .map((s) => ({ ...s, id: s.source || 'unknown', label: sourceLabel(s.source), rate: pct(s.paying, s.leads) }))
    .sort((a, b) => n(b.leads) - n(a.leads));
}

/** Chart data: one bar group per source (leads and paying), at most `max`, the rest summed as "Other". */
export function chartData(sources, max = 8) {
  const rows = sourceRows(sources);
  const top = rows.slice(0, max).map((r) => ({ label: r.label, leads: n(r.leads), paying: n(r.paying) }));
  const rest = rows.slice(max);
  if (rest.length) {
    top.push({
      label: `Other (${rest.length})`,
      leads: rest.reduce((a, r) => a + n(r.leads), 0),
      paying: rest.reduce((a, r) => a + n(r.paying), 0),
    });
  }
  return top;
}

/** Paid bookings by channel: the rows with their share of revenue, and the totals. */
export function bookingChannelRows(list) {
  const rows = list || [];
  const totals = rows.reduce((a, b) => ({ bookings: a.bookings + n(b.bookings), revenue: a.revenue + n(b.revenue) }), { bookings: 0, revenue: 0 });
  const max = Math.max(1, ...rows.map((b) => n(b.revenue)));
  return {
    rows: rows.map((b) => ({ ...b, share: pct(b.revenue, totals.revenue), bar: n(b.revenue) / max })),
    totals,
  };
}

/* ------------------------------------------------------------------- data */

/** GET /leads/sources for a range → the report, with every list present. */
export async function fetchLeadSources(range) {
  const d = await staffFetch(LEAD_SOURCES_ENDPOINT, { query: { from: range.from, to: range.to } });
  return {
    from: d?.from ?? null,
    to: d?.to ?? null,
    sources: d?.sources || [],
    lostReasons: d?.lostReasons || [],
    channels: d?.channels || [],
    bookingChannels: d?.bookingChannels || [],
  };
}
