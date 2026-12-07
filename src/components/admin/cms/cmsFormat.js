// Formatting shared by the CMS lists (admin redesign Phase 5): Blogs,
// Careers and Event pages.

const IST = 'Asia/Kolkata';

/** "3 Dec 2026" in IST, or '' when unset / not a date. */
export function formatDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST });
}

/** A list (tags, categories) as text ("a, b"), or '' when empty. */
export const joinList = (v) => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v ? String(v) : '');

/** A useUrlFilters multi value (array or comma list) as an array. */
export const listParam = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

/** Whether `q` (already lower-cased) is in any of the texts. Empty q matches. */
export const matchesText = (q, ...texts) => !q || texts.map((t) => (t == null ? '' : String(t))).join(' ').toLowerCase().includes(q);
