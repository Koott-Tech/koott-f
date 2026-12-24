/**
 * Money, date and time-zone formatting (story 1.2, CM-20): every page formats
 * rupees and dates through these, so the same amount or moment reads the same
 * everywhere. Dates take an IANA zone; text that depends on the visitor's own
 * clock renders after hydration (the caller's job, see lib/useHydrated).
 */

/** "₹1,200" — whole rupees as stored, Indian grouping; null and undefined read as ₹0. */
export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/** "₹1,200" — rounded to the rupee first. */
export const inrRounded = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** "1 payment", "1,200 payments". */
export const countOf = (n, one) => `${Number(n || 0).toLocaleString('en-IN')} ${one}${Number(n) === 1 ? '' : 's'}`;

/** "₹1,200" in the given currency, no decimals; '' when not a number. */
export const money = (n, currency = 'INR') => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(v);
};

/** "Mon 16 Nov · 7:00 PM" in the given zone. */
export function whenOf(date, tz, withYear = false) {
  if (!date) return '';
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, weekday: 'short', day: '2-digit', month: 'short', ...(withYear ? { year: 'numeric' } : {}),
  }).format(date);
  const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
  return `${day} · ${time}`;
}

/** How far a zone is from UTC right now, in minutes (IST = 330). */
export function offsetOf(tz, at = new Date()) {
  try {
    const p = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(at).reduce<Record<string, string>>((o, x) => (x.type === 'literal' ? o : { ...o, [x.type]: x.value }), {});
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    // The clock's own milliseconds are not part of the offset; without dropping them
    // India comes out 329 minutes and every time is drawn twice.
    return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
  } catch { return 0; }
}

/** The badge on a time. Intl calls India "GMT+5:30"; the design (and everyone) says IST. */
export function zoneLabel(tz, at = new Date()) {
  if (offsetOf(tz, at) === 330) return 'IST';
  const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' })
    .formatToParts(at).find((p) => p.type === 'timeZoneName')?.value || '';
  // Some ICU builds call London in winter "GMT+0": that is plain GMT (story 3.6).
  if (name === 'GMT+0') return 'GMT';
  return name.replace('GMT', 'GMT ').trim();
}

/** "7:00 PM" in the given zone. */
export const timeIn = (date, tz) => (date
  ? new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(date)
  : '');

/** "Today, 7:00 PM" / "Tomorrow, 7:00 PM" / "Fri 27 Nov, 7:00 PM" */
export function nearWhen(date, tz) {
  if (!date) return '';
  const key = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
  const now = new Date();
  if (key(date) === key(now)) return `Today, ${timeIn(date, tz)}`;
  if (key(date) === key(new Date(now.getTime() + 864e5))) return `Tomorrow, ${timeIn(date, tz)}`;
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: '2-digit', month: 'short' }).format(date);
  return `${day}, ${timeIn(date, tz)}`;
}

/** "16 Nov 2026" */
export const dayOf = (iso, tz) => (iso
  ? new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso))
  : '');

/** "16 Nov 2026, 6:12 PM" */
export const stampOf = (iso, tz) => (iso
  ? `${dayOf(iso, tz)}, ${new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso))}`
  : '');

/**
 * When a payment was made. One that staff entered has a day and no time: koott-b stores that as
 * midnight UTC, which would read "5:30 AM" in India. Then the day stands alone.
 */
export const paidStampOf = (iso, tz) => (iso && new Date(iso).getTime() % 86_400_000 === 0 ? dayOf(iso, 'UTC') : stampOf(iso, tz));

/** Working days, so "expected by" skips weekends the way a bank transfer does. */
export function addWorkingDays(iso, days) {
  if (!iso) return null;
  const d = new Date(iso);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
  }
  return d;
}

/**
 * addWorkingDays on India's calendar (story 3.9): the weekdays are IST's, whatever the
 * machine's zone, so a refund's "Expected by" is the same day for every visitor and on
 * every test runner. For a visitor in India it is exactly addWorkingDays. IST has no
 * summer time, so the day steps are a fixed +5:30 shift.
 */
const IST_SHIFT_MS = 330 * 60_000;
export function addWorkingDaysIST(iso, days) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const d = new Date(t + IST_SHIFT_MS); // read with UTC getters: IST wall-clock
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) left -= 1;
  }
  return new Date(d.getTime() - IST_SHIFT_MS);
}

/** "INR 200", "$200": the currency code or symbol, then the whole amount; '' when not a number. */
export const formatCurrency = (amount, currencyCode = 'INR') => {
  if (amount === null || amount === undefined || isNaN(Number(amount))) return '';
  
  const amountNum = Number(amount);
  
  // Format based on currency code
  switch (currencyCode.toUpperCase()) {
    case 'INR':
      return `INR ${amountNum.toFixed(0)}`;
    case 'USD':
      return `$${amountNum.toFixed(0)}`;
    case 'EUR':
      return `€${amountNum.toFixed(0)}`;
    case 'GBP':
      return `£${amountNum.toFixed(0)}`;
    default:
      // For other currencies, show currency code followed by amount
      return `${currencyCode.toUpperCase()} ${amountNum.toFixed(0)}`;
  }
};
