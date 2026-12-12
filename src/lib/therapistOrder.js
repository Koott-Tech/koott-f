/**
 * Order for the public therapist lists, from /api/public/psychologists/order.
 *   'booking'  /book-malayali-psychologists — the admin's group pattern (A, B, B, C …),
 *              each position the soonest-available therapist of that group
 *   'default'  home page and condition / CMS pages — soonest availability first
 * The endpoint returns only ids and the next free time; group data stays on the server.
 */

import { publicApi } from '@/lib/api/public';

/** → { rank: Map(id -> index), nextAt: Map(id -> ISO | null) }, or null if unavailable. */
export async function fetchTherapistOrder(list = 'default', init = {}) {
  try {
    // Server pages pass { cache: 'no-store' } so the order is never a stale build-time copy.
    const json = await publicApi.therapists.order({ list, cache: init.cache });
    return orderFromList(json?.data?.order || []);
  } catch (_) {
    return null;
  }
}

/** The endpoint's raw `order` array → the lookup maps above. The server-rendered home
    passes the raw array (Maps can't cross from a server to a client component). */
export function orderFromList(order) {
  if (!Array.isArray(order)) return null;
  return {
    rank: new Map(order.map((o, i) => [String(o.id), i])),
    nextAt: new Map(order.map((o) => [String(o.id), o.nextAvailableAt || null])),
    // How many free starts are left on that first free day ("+2 slots" on a card).
    slotsOnDay: new Map(order.map((o) => [String(o.id), o.slotsOnDay ?? null])),
    // Free starts today / tomorrow / this week (3.13), for the Availability filter.
    availability: new Map(order.map((o) => [String(o.id), o.availability || null])),
  };
}

/** Sort items by the fetched order; items it does not know keep their place after the rest. */
export function applyTherapistOrder(items, order, getId = (x) => x.id) {
  if (!order) return items;
  const last = Number.MAX_SAFE_INTEGER;
  return items
    .map((item, i) => ({ item, i, r: order.rank.get(String(getId(item))) ?? last }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(({ item }) => item);
}
