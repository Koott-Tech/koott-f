/**
 * "2 weeks ago" for a calendar date (story 3.15: a curated review's
 * `reviewedOn`, 'YYYY-MM-DD'). Whole days counted in India's calendar, so the
 * server's and the browser's answers agree for Koott's visitors. Null for a
 * missing or unreadable date, or one in the future.
 *
 *   today · yesterday · N days ago (2–6) · a week ago · N weeks ago (2–4)
 *   · a month ago · N months ago (2–11) · a year ago · N years ago
 */

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;

/** The IST calendar day number of an instant. */
const istDay = (ms) => Math.floor((ms + IST_OFFSET_MS) / DAY_MS);

export function relativeDate(ymd, now = Date.now()) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const then = Date.UTC(y, m - 1, d);
  if (Number.isNaN(then) || new Date(then).getUTCDate() !== d) return null;
  const days = istDay(now) - Math.floor(then / DAY_MS);
  if (days < 0) return null;
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return w === 1 ? 'a week ago' : `${w} weeks ago`;
  }
  if (days < 365) {
    const mo = Math.max(1, Math.floor(days / 30.44));
    return mo === 1 ? 'a month ago' : `${mo} months ago`;
  }
  const yr = Math.floor(days / 365.25);
  return yr <= 1 ? 'a year ago' : `${yr} years ago`;
}
