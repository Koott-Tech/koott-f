// The one "now" every fixture is written against. The gate fixes the browser's
// clock here (page.clock.setFixedTime) and runs in this time zone, so "Next
// available", "Upcoming" and every date on a card come out the same on every run.
// Fixture dates are literals near this instant, never computed from Date.now().

export const TIME_ZONE = 'Asia/Kolkata';

/** Tuesday 8 December 2026, 10:00 IST. */
export const FIXED_NOW = '2026-12-08T10:00:00+05:30';
export const FIXED_NOW_MS = Date.parse(FIXED_NOW);

/** 'YYYY-MM-DD' (IST calendar date) for an instant. */
export function istDate(ms) {
  return new Date(ms + 330 * 60_000).toISOString().slice(0, 10);
}

/** The instant of an IST wall-clock date and time ('2026-12-08', '18:00:00'). */
export function istInstant(date, time) {
  return new Date(`${date}T${time.length === 5 ? `${time}:00` : time}+05:30`).toISOString();
}

/** 'YYYY-MM-DD' + n days. */
export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
