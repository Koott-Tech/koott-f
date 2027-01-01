/**
 * The price filter. A value is a range of whole rupees, both ends inclusive:
 *   under-1500   below ₹1,500        2000-plus   ₹2,000 and above
 *   1000-1499    from ₹1,000 to ₹1,499 (any two numbers: the slider, 31 Dec design D6/D14)
 *
 * PRICE_BANDS are the four bands of story 3.15 (from the prices of the active
 * therapists on 2026-12-13). Their links keep working and mean the same; the sheet
 * now offers PRICE_LIMITS, one at a time, and the slider.
 */

export const PRICE_BANDS = [
  { value: 'under-1000', label: 'Under ₹1,000', min: 0, max: 999 },
  { value: '1000-1499', label: '₹1,000 – ₹1,499', min: 1000, max: 1499 },
  { value: '1500-1999', label: '₹1,500 – ₹1,999', min: 1500, max: 1999 },
  { value: '2000-plus', label: '₹2,000 and above', min: 2000, max: Infinity },
];

/** The quick limits of the sheet (D14), after "Any price". */
export const PRICE_LIMITS = [
  { value: 'under-1000', label: 'Under ₹1,000' },
  { value: 'under-1500', label: 'Under ₹1,500' },
  { value: 'under-2000', label: 'Under ₹2,000' },
  { value: '2000-plus', label: '₹2,000 and above' },
];
/** The menu's quick limits (D6), before "Any". */
export const PRICE_MENU = ['under-1000', 'under-1500'];

export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

/** A price value as { min, max } (max Infinity when open), or null for anything else. */
export function priceRangeOf(value) {
  const v = String(value ?? '');
  let m = /^under-(\d{1,6})$/.exec(v);
  if (m) return Number(m[1]) > 0 ? { min: 0, max: Number(m[1]) - 1 } : null;
  m = /^(\d{1,6})-plus$/.exec(v);
  if (m) return { min: Number(m[1]), max: Infinity };
  m = /^(\d{1,6})-(\d{1,6})$/.exec(v);
  if (m && Number(m[1]) <= Number(m[2])) return { min: Number(m[1]), max: Number(m[2]) };
  return null;
}

/** The value for a range, or null when it is every price. */
export function priceValueOf({ min = 0, max = Infinity } = {}) {
  const open = max === Infinity;
  if (min <= 0) return open ? null : `under-${max + 1}`;
  return open ? `${min}-plus` : `${min}-${max}`;
}

/** What a price value reads as: "Under ₹1,500", "₹2,000 and above", "₹1,000 – ₹1,499". */
export function priceLabel(value) {
  const r = priceRangeOf(value);
  if (!r) return String(value ?? '');
  if (r.min <= 0) return `Under ${rupees(r.max + 1)}`;
  if (r.max === Infinity) return `${rupees(r.min)} and above`;
  return `${rupees(r.min)} – ${rupees(r.max)}`;
}

/** Several values as one where they meet: under-1000 + 1000-1499 → under-1500. Apart, they stay. */
export function settlePrices(values) {
  const ranges = (values || []).map(priceRangeOf);
  const good = ranges.filter(Boolean).sort((a, b) => a.min - b.min);
  if (!good.length) return [];
  const joined = [{ ...good[0] }];
  for (const r of good.slice(1)) {
    const last = joined[joined.length - 1];
    if (r.min <= last.max + 1) last.max = Math.max(last.max, r.max);
    else joined.push({ ...r });
  }
  return joined.map(priceValueOf).filter(Boolean);
}

/** The band a session price falls in, or null (no price, or not a number). */
export function priceBandOf(price) {
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 0) return null;
  const whole = Math.round(n);
  return PRICE_BANDS.find((b) => whole >= b.min && whole <= b.max)?.value || null;
}

/** True when the price is in any of the values' ranges (none: everything passes; no price: never). */
export function inPriceBands(price, values) {
  if (!values || !values.length) return true;
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 0) return false;
  const whole = Math.round(n);
  return values.some((v) => {
    const r = priceRangeOf(v);
    return Boolean(r) && whole >= r.min && whole <= r.max;
  });
}

/* ── the slider ────────────────────────────────────────────────────────── */

/** The lowest and highest session price of the cards, or null when there is nothing to slide between. */
export function priceBounds(cards) {
  const prices = (cards || []).map((c) => Math.round(Number(c.price))).filter((n) => Number.isFinite(n) && n > 0);
  if (!prices.length) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min < max ? { min, max } : null;
}

/** Where the slider can rest: the lowest price, every ₹100 between, the highest. */
export function priceStops({ min, max }) {
  const out = [min];
  for (let n = (Math.floor(min / 100) + 1) * 100; n < max; n += 100) out.push(n);
  out.push(max);
  return out;
}

/** The two ends a selection shows on the slider and in From / To. */
export function priceEnds(values, { min, max }) {
  const ranges = (values || []).map(priceRangeOf).filter(Boolean);
  if (!ranges.length) return { from: min, to: max };
  const low = Math.min(...ranges.map((r) => r.min));
  const high = Math.max(...ranges.map((r) => r.max));
  // "Under ₹1,500" shows 1,500, the limit it names.
  const top = low <= 0 && high !== Infinity ? high + 1 : high;
  const clamp = (n) => Math.min(max, Math.max(min, n));
  return { from: clamp(low), to: clamp(top) };
}

/**
 * The value two ends stand for, or null for every price. From the lowest price up to
 * one of PRICE_LIMITS is that limit, so the slider and the quick limits agree (D14).
 */
export function priceFromEnds({ from, to }, { min, max }) {
  const all = from <= min;
  if (to >= max) return all ? null : `${from}-plus`;
  const limit = `under-${to}`;
  if (all && PRICE_LIMITS.some((l) => l.value === limit)) return limit;
  return `${from}-${to}`;
}
