/**
 * The price bands of the filter sheets (story 3.15, Q6; 4.1 reuses them): fixed
 * from the prices of the active therapists in the local and mock data on
 * 2026-12-13 (local: ₹749–₹2,999, most at ₹999, ₹1,299, ₹1,699 and ₹1,999; mock:
 * ₹1,000–₹2,000), so each band holds a fair share. On the copy-review list.
 *
 * A band's value is what a selection (and 4.1's URL) carries; `min` / `max`
 * are whole rupees, both inclusive.
 */

export const PRICE_BANDS = [
  { value: 'under-1000', label: 'Under ₹1,000', min: 0, max: 999 },
  { value: '1000-1499', label: '₹1,000 – ₹1,499', min: 1000, max: 1499 },
  { value: '1500-1999', label: '₹1,500 – ₹1,999', min: 1500, max: 1999 },
  { value: '2000-plus', label: '₹2,000 and above', min: 2000, max: Infinity },
];

/** The band a session price falls in, or null (no price, or not a number). */
export function priceBandOf(price) {
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 0) return null;
  const whole = Math.round(n);
  return PRICE_BANDS.find((b) => whole >= b.min && whole <= b.max)?.value || null;
}

/** True when the price is in any of the bands (no bands: everything passes; no price: never). */
export function inPriceBands(price, bands) {
  if (!bands || !bands.length) return true;
  const band = priceBandOf(price);
  return band !== null && bands.includes(band);
}
