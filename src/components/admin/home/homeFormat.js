// Pure helpers for admin Home (redesign S3.3): the period picker, number
// formats and the shapes the KPI cards, funnel and utilisation bars read.
// GET /admin/metrics works in IST calendar days, both ends included.

const IST_OFFSET_MIN = 330;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The URL key of the period picker: `/admin?period=7d`. */
export const PERIOD_KEY = 'period';

/** The picker's presets. `days` is the length of a rolling period ending today. */
export const PERIODS = [
  { id: '7d', label: '7 days', days: 7 },
  { id: '30d', label: '30 days', days: 30 },
  { id: '90d', label: '90 days', days: 90 },
  { id: 'month', label: 'This month' },
];
export const DEFAULT_PERIOD = '30d';

/** A period id from the URL, or the default when it is missing or unknown. */
export const parsePeriod = (value) => (PERIODS.some((p) => p.id === value) ? value : DEFAULT_PERIOD);

/** Today in IST, YYYY-MM-DD. */
export const istYmd = (now = Date.now()) => new Date(Number(now) + IST_OFFSET_MIN * 60000).toISOString().slice(0, 10);

/** YYYY-MM-DD plus `n` calendar days. */
export function addDaysYmd(ymd, n) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * { from, to } (YYYY-MM-DD, IST, both included) for a preset. Rolling
 * presets end today: 7 days is today and the 6 days before it. "This month"
 * runs from the 1st to today.
 */
export function periodRange(id, today = istYmd()) {
  const period = PERIODS.find((p) => p.id === id) ?? PERIODS.find((p) => p.id === DEFAULT_PERIOD);
  if (!period.days) return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: addDaysYmd(today, -(period.days - 1)), to: today };
}

/** "8 Oct" or, across years, "28 Dec 2025". */
function shortDay(ymd, withYear) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
}

/** "8 Oct – 6 Nov" (with years when the range crosses one), "7 Dec" for one day. */
export function formatRange(range) {
  if (!range?.from || !range?.to) return '';
  const crosses = range.from.slice(0, 4) !== range.to.slice(0, 4);
  if (range.from === range.to) return shortDay(range.from, false);
  return `${shortDay(range.from, crosses)} – ${shortDay(range.to, crosses)}`;
}

/**
 * A whole number in the Indian system: 1234567 → "12,34,567". Rounds to a
 * whole number; anything that is not a finite number is "—". Written out
 * (not toLocaleString) so it reads the same on every runtime.
 */
export function formatIndianNumber(value) {
  const n = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return '—';
  const rounded = Math.round(Math.abs(n));
  const digits = String(rounded);
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${n < 0 && rounded !== 0 ? '-' : ''}${grouped}`;
}

/** "₹12,34,567" (whole rupees). */
export function formatInr(value) {
  const text = formatIndianNumber(value);
  if (text === '—') return text;
  return text.startsWith('-') ? `-₹${text.slice(1)}` : `₹${text}`;
}

/**
 * Percent change from `previous` to `current`, to one decimal. Null when it
 * can't be worked out: a missing number, or growth from nothing (0 → 5).
 * 0 → 0 is no change (0).
 */
export function percentChange(current, previous) {
  const c = Number(current);
  const p = Number(previous);
  if (current == null || previous == null || !Number.isFinite(c) || !Number.isFinite(p)) return null;
  if (p === 0) return c === 0 ? 0 : null;
  return Math.round(((c - p) / p) * 1000) / 10;
}

/** A 0..1 rate as "72%"; "—" for null (no open hours). */
export function formatRate(rate) {
  const n = Number(rate);
  if (rate === null || rate === undefined || !Number.isFinite(n)) return '—';
  return `${Math.round(n * 100)}%`;
}

/** "12.5 h", "8 h". */
export function formatHours(hours) {
  const n = Number(hours);
  if (!Number.isFinite(n)) return '—';
  const r = Math.round(n * 10) / 10;
  return `${Number.isInteger(r) ? r : r.toFixed(1)} h`;
}

/**
 * The KPI cards, in order. invert: a drop is good news (no-shows,
 * cancellations), which swaps StatCard's colours.
 */
export const KPIS = [
  { key: 'bookings', label: 'Bookings', hint: 'Sessions booked in the period' },
  { key: 'completed', label: 'Completed', hint: 'Sessions held in the period' },
  { key: 'revenue', label: 'Revenue', money: true, hint: 'Payments received in the period' },
  { key: 'newClients', label: 'New clients' },
  { key: 'newLeads', label: 'New leads' },
  { key: 'noShows', label: 'No-shows', invert: true },
  { key: 'cancelled', label: 'Cancelled', invert: true },
];

/** The KPI cards' props from a metrics answer: { key, label, value, change, invert }. */
export function kpiCards(data) {
  const current = data?.kpis?.current ?? {};
  const previous = data?.kpis?.previous ?? {};
  return KPIS.map((k) => ({
    key: k.key,
    label: k.label,
    hint: k.hint,
    invert: Boolean(k.invert),
    value: k.money ? formatInr(current[k.key]) : formatIndianNumber(current[k.key]),
    change: percentChange(current[k.key], previous[k.key]),
  }));
}

export const FUNNEL_STEPS = [
  { key: 'leads', label: 'New leads' },
  { key: 'booked', label: 'Booked' },
  { key: 'completed', label: 'Completed a session' },
  { key: 'bookedAgain', label: 'Booked again' },
];

/**
 * The funnel's bars: { key, label, value, share, conversion }.
 * - share: the bar's length, 0..1 of the largest step (a period can have
 *   more bookings than new leads: clients book without being a lead).
 * - conversion: this step as a whole percent of the step before, or null
 *   (the first step, or the step before is 0).
 */
export function funnelSteps(funnel) {
  const values = FUNNEL_STEPS.map((s) => {
    const n = Number(funnel?.[s.key]);
    return Number.isFinite(n) && n > 0 ? n : 0;
  });
  const max = Math.max(...values, 0);
  return FUNNEL_STEPS.map((s, i) => ({
    ...s,
    value: values[i],
    share: max > 0 ? values[i] / max : 0,
    conversion: i > 0 && values[i - 1] > 0 ? Math.round((values[i] / values[i - 1]) * 100) : null,
  }));
}

/** Utilisation rows with a 0..100 meter value (null when there are no open hours). */
export function utilisationRows(list) {
  return (Array.isArray(list) ? list : []).map((row) => {
    const rate = row?.rate;
    const n = Number(rate);
    const has = rate !== null && rate !== undefined && Number.isFinite(n);
    return {
      id: String(row?.therapistId ?? row?.name ?? ''),
      name: row?.name || 'Therapist',
      bookedHours: row?.bookedHours,
      openHours: row?.openHours,
      rate: has ? n : null,
      // Over-booked (above open hours) fills the meter; the label still says the real rate.
      meter: has ? Math.min(100, Math.max(0, Math.round(n * 100))) : null,
      label: formatRate(has ? n : null),
    };
  });
}
