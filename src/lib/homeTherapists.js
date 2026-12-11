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

import { publicApi } from '@/lib/api/public';
import { TAG } from '@/lib/api/tags';

export const THERAPISTS_TAG = TAG.therapists;
export const LIST_TTL_S = 3600;
export const ORDER_TTL_S = 60;

/* On the server the client reads API_INTERNAL_URL when it is set (koott-b next door,
   e.g. http://127.0.0.1:5001/api), but not during `next build`: the prerendered page
   must hold the data of the API the browser will call (lib/api/config). Either read
   failing (5 s at most) gives null. */
const quiet = (promise) => promise.catch(() => null);

/** → { list, order, at } — `at` is when this copy was made (ms), so the browser can tell a stale order. */
export async function getHomeTherapists() {
  const [listJson, orderJson] = await Promise.all([
    quiet(publicApi.therapists.list({ revalidate: LIST_TTL_S, timeout: 5000 })),
    quiet(publicApi.therapists.order({ list: 'default', revalidate: ORDER_TTL_S, timeout: 5000 })),
  ]);
  const d = listJson?.data;
  const list = d?.psychologists || listJson?.psychologists || (Array.isArray(d) ? d : null);
  return {
    list: Array.isArray(list) ? list : null,
    order: Array.isArray(orderJson?.data?.order) ? orderJson.data.order : null,
    at: Date.now(),
  };
}
