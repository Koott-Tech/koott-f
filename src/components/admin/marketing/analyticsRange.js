/**
 * The analytics pages' shared choice of dates, comparison and data
 * environment, as URL query parameters (admin redesign S7.2):
 *
 *   ?range=last30&compare=previous&env=production
 *   ?range=custom&from=2026-11-01&to=2026-11-30&compare=year&env=staging
 *
 * - range: a preset key from dateRange.js presets() (today, yesterday, last7,
 *   last30, last90, this_month, prev_month, this_year, last_year, custom).
 * - from / to: YYYY-MM-DD, only with range=custom.
 * - compare: previous | year | none.
 * - env: production | staging | development.
 *
 * The last choice is kept for the browser session (sessionStorage), so an
 * analytics page opened without these parameters (a sidebar link) shows the
 * same dates as the page before it. Pure functions: no React here.
 */
import { COMPARISONS, presets } from '@/components/marketing/dateRange';

export const RANGE_KEYS = ['range', 'from', 'to', 'compare', 'env'];
export const ENVIRONMENTS = ['production', 'staging', 'development'];
export const DEFAULT_RANGE = Object.freeze({ range: 'last30', compare: 'previous', env: 'production', from: null, to: null });

/** Same key as the old dashboard used, so a session keeps its dates. */
export const RANGE_STORE = 'koott_mkt_range';

const PRESET_KEYS = presets('2000-01-01').map((p) => p.k);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (s) => typeof s === 'string' && DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** Coerce anything (a URL's values, an old stored object) into a full selection. */
export function normalizeRange(raw) {
  const r = raw || {};
  // The old dashboard stored { preset, compare, from, to }.
  const rangeKey = r.range ?? r.preset;
  const range = PRESET_KEYS.includes(rangeKey) ? rangeKey : DEFAULT_RANGE.range;
  const compare = COMPARISONS.some((c) => c.k === r.compare) ? r.compare : DEFAULT_RANGE.compare;
  const env = ENVIRONMENTS.includes(r.env) ? r.env : DEFAULT_RANGE.env;
  const custom = range === 'custom' && validDay(r.from) && validDay(r.to);
  // A custom range without both dates falls back to the default preset.
  if (range === 'custom' && !custom) return { ...DEFAULT_RANGE, compare, env };
  return { range, compare, env, from: custom ? r.from : null, to: custom ? r.to : null };
}

/**
 * The selection a query names, or null when it names none (no range, compare
 * or env key), so the caller can fall back to the remembered one.
 * `params` is URLSearchParams or a query string.
 */
export function parseRange(params) {
  const qs = typeof params === 'string' || params == null ? new URLSearchParams(params || '') : params;
  if (!['range', 'compare', 'env'].some((k) => qs.has(k))) return null;
  return normalizeRange({
    range: qs.get('range') || undefined,
    from: qs.get('from'),
    to: qs.get('to'),
    compare: qs.get('compare') || undefined,
    env: qs.get('env') || undefined,
  });
}

/** The selection as query pairs, always explicit: range, [from, to], compare, env. */
export function rangeParams(sel) {
  const s = normalizeRange(sel);
  const out = [['range', s.range]];
  if (s.range === 'custom') out.push(['from', s.from], ['to', s.to]);
  out.push(['compare', s.compare], ['env', s.env]);
  return out;
}

/** "range=last30&compare=previous&env=production". */
export function serializeRange(sel) {
  return new URLSearchParams(rangeParams(sel)).toString();
}

/** A stable key for comparing two selections. */
export const rangeKey = (sel) => serializeRange(sel);

/**
 * `search` (a query string) with the range keys replaced by `sel`'s; other
 * keys (?section=, a drawer) are kept in place.
 */
export function mergeRangeIntoSearch(search, sel) {
  const qs = new URLSearchParams(search || '');
  RANGE_KEYS.forEach((k) => qs.delete(k));
  rangeParams(sel).forEach(([k, v]) => qs.set(k, v));
  return qs.toString();
}

/** An href to another analytics page that carries the selection along. */
export function withRange(href, sel) {
  const [path, query = ''] = String(href).split('?');
  return `${path}?${mergeRangeIntoSearch(query, sel)}`;
}

/** The selection remembered for this browser session, or null. */
export function readStoredRange(storage = typeof window !== 'undefined' ? window.sessionStorage : null) {
  try {
    const raw = storage?.getItem(RANGE_STORE);
    return raw ? normalizeRange(JSON.parse(raw)) : null;
  } catch (_) {
    return null;
  }
}

export function storeRange(sel, storage = typeof window !== 'undefined' ? window.sessionStorage : null) {
  try {
    storage?.setItem(RANGE_STORE, JSON.stringify(normalizeRange(sel)));
  } catch (_) {
    /* private mode */
  }
}

/** dateRange.js resolve() takes { preset, from, to, compare }. */
export const toResolveInput = (sel) => ({ preset: sel.range, from: sel.from, to: sel.to, compare: sel.compare });

/**
 * Each analytics section's own page (S7.2). The old dashboard's ?section=
 * keys map onto them (sectionPath); next.config.mjs redirects bookmarked
 * /marketing/sections?section=… links the same way.
 */
export const SECTION_PATHS = Object.freeze({
  highlights: '/marketing',
  'report:realtime': '/marketing/real-time',
  realtime: '/marketing/real-time',
  live: '/marketing/live',
  traffic: '/marketing/traffic',
  reports: '/marketing/reports',
  ops: '/marketing/bookings',
  pages: '/marketing/pages',
});

/** A report's page: /marketing/reports/<name>; Real-time has its own. */
export const reportPath = (name) => (name === 'realtime' ? SECTION_PATHS.realtime : `/marketing/reports/${encodeURIComponent(name)}`);

/** The page for an old ?section= key (reports, ops, pages, live, report:<k>); unknown → Reports. */
export function sectionPath(section) {
  const s = String(section || '');
  if (SECTION_PATHS[s]) return SECTION_PATHS[s];
  if (s.startsWith('report:') && s.length > 7) return reportPath(s.slice(7));
  return SECTION_PATHS.reports;
}

/** Where a "View report" link goes, carrying the range. */
export const reportHref = (name, sel) => withRange(reportPath(name), sel);

/** A section's page (reports, ops, pages, live, report:<k>), carrying the range. */
export const sectionHref = (section, sel) => withRange(sectionPath(section), sel);
