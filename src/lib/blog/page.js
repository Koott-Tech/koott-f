/**
 * The blog hub's numbered pages (story 6.2, requirement 7): `/blog` is page 1,
 * `/blog?page=N` the others. Pure, so Jest can test it.
 *
 *   parsePage('3')               3
 *   parsePage('abc') / '0' / []  1
 *   clampPage(99, 14)            14       an out-of-range page shows the last one
 *   pageHref('/blog', 1)         '/blog'
 *   pageHref('/blog', 2, { topic: 'ocd' })  '/blog?topic=ocd&page=2'
 *   pageItems(1, 12)             [1, 2, 3, 'gap', 12]   (Figma 10312:11158)
 */

/** Latest articles per page. */
export const PER_PAGE = 12;

/** `?page=` as the page number: a whole number from 1, else 1 (never an error). */
export function parsePage(raw) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !/^\d{1,6}$/.test(value.trim())) return 1;
  const n = parseInt(value, 10);
  return n >= 1 ? n : 1;
}

/** The page to show: between 1 and the last page (1 when there are no pages). */
export function clampPage(page, totalPages) {
  const last = Math.max(1, Math.floor(Number(totalPages) || 1));
  return Math.min(Math.max(1, Math.floor(Number(page) || 1)), last);
}

/** A page's address: page 1 is the bare base (with `extra` kept), the rest add `page`. */
export function pageHref(base, page, extra = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
  if (page > 1) q.set('page', String(page));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

/**
 * The page numbers to show, with 'gap' where pages are left out: the first and
 * the last, the current one and its neighbours, and the first three while near
 * the start (the last three near the end). A gap of one page shows that page.
 */
export function pageItems(current, total) {
  const last = Math.max(1, Math.floor(Number(total) || 1));
  const cur = clampPage(current, last);
  const want = new Set([1, last, cur - 1, cur, cur + 1]);
  if (cur <= 2) { want.add(2); want.add(3); }
  if (cur >= last - 1) { want.add(last - 1); want.add(last - 2); }
  const pages = [...want].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const out = [];
  pages.forEach((n, i) => {
    const prev = pages[i - 1];
    if (prev !== undefined && n - prev === 2) out.push(prev + 1);
    else if (prev !== undefined && n - prev > 2) out.push('gap');
    out.push(n);
  });
  return out;
}
