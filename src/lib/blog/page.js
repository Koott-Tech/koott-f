/**
 * The blog's numbered pages. Pure, so Jest can test it.
 *
 * koott.in's own addresses (decision U2, story D6.2): `/blog` is page 1 and
 * `/blog/page/N` the others; a category's or a tag's list is `<base>` then
 * `<base>/page/N`. Sizes and order are koott.in's: the hub 20 posts a page
 * (170 posts → 9 pages), a category or tag list 3, newest first. A page past
 * the end is a 404 (pageOf → null), never the last page; page 1 written as
 * /page/1 moves to the bare base.
 *
 *   pagedHref('/blog', 1)                  '/blog'
 *   pagedHref('/blog', 2)                  '/blog/page/2'
 *   parsePathPage('3')                     3          ('1' → 1; '0', '03', 'x' → null)
 *   pageCount(170, 20)                     9
 *   pageOf(posts, 2, 3)                    { items: posts[3..5], page: 2, totalPages }  or null past the end
 *   prevNext('/blog', 2, 9)                { prev: '/blog', next: '/blog/page/3' }
 *
 * The koott-f-only topic lists (`/blog?topic=<slug>`) keep a query page:
 *   parsePage('3')               3
 *   parsePage('abc') / '0' / []  1
 *   clampPage(99, 14)            14
 *   pageHref('/blog', 2, { topic: 'ocd' })  '/blog?topic=ocd&page=2'
 *   pageItems(1, 12)             [1, 2, 3, 'gap', 12]   (Figma 10312:11158)
 */

/** Posts per hub page, as koott.in's /blog and /blog/page/N show them. */
export const HUB_PER_PAGE = 20;
/** Posts per page of a category's or a tag's list, as koott.in shows them. */
export const LIST_PER_PAGE = 3;
/** The hub's page size (the name earlier stories import). */
export const PER_PAGE = HUB_PER_PAGE;

/** A page's address on koott.in's scheme: page 1 is the bare base, page N `<base>/page/N`. */
export function pagedHref(base, page) {
  const n = Math.floor(Number(page) || 1);
  return n > 1 ? `${base}/page/${n}` : base;
}

/**
 * The N of a `/page/N` segment: a whole number from 1 written without a leading
 * zero, else null (the route answers 404).
 */
export function parsePathPage(raw) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !/^[1-9]\d{0,5}$/.test(value)) return null;
  return parseInt(value, 10);
}

/** How many pages `total` items fill at `perPage` a page (1 when there are none). */
export function pageCount(total, perPage) {
  const n = Math.max(0, Math.floor(Number(total) || 0));
  const size = Math.max(1, Math.floor(Number(perPage) || 1));
  return Math.max(1, Math.ceil(n / size));
}

/** Is `page` one of the list's pages? */
export const inRange = (page, totalPages) => Number.isInteger(page) && page >= 1 && page <= pageCount(totalPages, 1);

/** One page of a list: { items, page, totalPages }, or null for a page past the end. */
export function pageOf(items, page, perPage) {
  const all = Array.isArray(items) ? items : [];
  const totalPages = pageCount(all.length, perPage);
  if (!inRange(page, totalPages)) return null;
  return { items: all.slice((page - 1) * perPage, page * perPage), page, totalPages };
}

/** The neighbours' addresses for <link rel="prev|next">: null at either end. */
export function prevNext(base, page, totalPages) {
  return {
    prev: page > 1 ? pagedHref(base, page - 1) : null,
    next: page < totalPages ? pagedHref(base, page + 1) : null,
  };
}

/** Newest first, as koott.in lists posts (published date, else created). */
export const newestFirst = (a, b) => String(b?.published_at || b?.created_at || '').localeCompare(String(a?.published_at || a?.created_at || ''));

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
