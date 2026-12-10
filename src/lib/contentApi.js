/**
 * Server-side reads of koott-b's public content (blog posts, categories,
 * authors, events, jobs) for the pages' HTML and metadata (story 15.2).
 *
 * One rule for every content page, as for therapist pages (story 15.1,
 * Follow-up 3):
 *   - 200          the record (`data` of `{ success, message, data }`)
 *   - 404          null: no such record (or, on a koott-b without migration
 *                  0042, no such endpoint); the page answers a real 404 or
 *                  uses its fallback
 *   - anything else (5xx, unreachable, not JSON)  throws ContentUnavailable,
 *                  so the page is not rendered and ISR keeps serving its last
 *                  good copy; a page never rendered before answers 500
 *
 * Public data only (AD-5): nothing here depends on who is asking.
 */

export const CONTENT_API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace(/\/+$/, '');

export class ContentUnavailable extends Error {
  /** @param {number|null} status  the HTTP status, or null when there was no answer */
  constructor(path, why, status = null) {
    super(`Content unavailable for ${path}: ${why}`);
    this.name = 'ContentUnavailable';
    this.status = status;
  }
}

/**
 * @param {string} path      e.g. `/blogs/slug/${encodeURIComponent(slug)}`
 * @param {{ revalidate?: number, base?: string }} [o]
 * @returns {Promise<object|null>}
 */
export async function getContent(path, { revalidate = 300, base = CONTENT_API } = {}) {
  let res;
  try {
    res = await fetch(`${base.replace(/\/+$/, '')}${path}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate },
    });
  } catch (err) {
    throw new ContentUnavailable(path, err?.message || String(err));
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new ContentUnavailable(path, `HTTP ${res.status}`, res.status);
  const json = await res.json().catch(() => undefined);
  if (json === undefined) throw new ContentUnavailable(path, 'not JSON', res.status);
  if (json?.success === false) return null;
  return json?.data ?? null;
}

/** A dynamic segment as the visitor typed it, decoded once ("psychiatrist-%E2%80%94-part-time" → "psychiatrist-—-part-time"). */
export function decodeSlug(slug) {
  const s = String(slug ?? '');
  try { return decodeURIComponent(s); } catch { return s; }
}
