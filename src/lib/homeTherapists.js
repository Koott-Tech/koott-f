/**
 * The home page's therapist list, fetched on the server so it arrives inside the HTML
 * (no wait for the page's JavaScript before the list can even be asked for).
 *
 * Two caches, because the two halves change at different speeds:
 *  - the profiles (/public/psychologists) are kept for an hour, and dropped at once
 *    when a listing changes: the database trigger on `psychologists` calls koott-b,
 *    which calls /api/revalidate here (tag THERAPISTS_TAG);
 *  - the card order and "Next available" (/public/psychologists/order) move with the
 *    clock, so they are kept for a minute, like koott-b's own cache of them.
 * Either failing returns null for that half; the page then fetches it in the browser.
 */

import { TAG } from '@/lib/api/tags';

export const THERAPISTS_TAG = TAG.therapists;
export const LIST_TTL_S = 3600;
export const ORDER_TTL_S = 60;

const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

/* On the server, koott-b is next door (BACKEND_INTERNAL_URL, e.g. http://127.0.0.1:5001).
   Not during `next build` on the Mac, though: there that address is the Mac's own
   backend, and the prerendered page must hold the demo's data. */
function apiBase() {
  const internal = process.env.BACKEND_INTERNAL_URL;
  if (!internal || process.env.NEXT_PHASE === 'phase-production-build') return PUBLIC_API;
  return `${internal.replace(/\/$/, '')}/api`;
}

async function getJson(url, revalidate) {
  try {
    const res = await fetch(url, {
      next: { revalidate, tags: [THERAPISTS_TAG] },
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? await res.json() : null;
  } catch (_) {
    return null;
  }
}

/** → { list, order, at } — `at` is when this copy was made (ms), so the browser can tell a stale order. */
export async function getHomeTherapists() {
  const base = apiBase();
  const [listJson, orderJson] = await Promise.all([
    getJson(`${base}/public/psychologists`, LIST_TTL_S),
    getJson(`${base}/public/psychologists/order?list=default`, ORDER_TTL_S),
  ]);
  const d = listJson?.data;
  const list = d?.psychologists || listJson?.psychologists || (Array.isArray(d) ? d : null);
  return {
    list: Array.isArray(list) ? list : null,
    order: Array.isArray(orderJson?.data?.order) ? orderJson.data.order : null,
    at: Date.now(),
  };
}
