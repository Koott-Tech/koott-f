/**
 * What the booking page loads before it can draw anything: the therapist (found by slug
 * in the public list) and their plans. Kept as promises in this module, which lives for
 * the whole tab, so the booking gate can start the requests while the number is being
 * verified and /book/<slug> picks the answers up instead of asking again.
 *
 * A failed or stale (over 5 min) entry is dropped and fetched afresh.
 */

import { publicApi } from '@/lib/api/public';
import { isSold } from '@/lib/soldPlans';
import { findForBooking } from '@/lib/therapistSlug';

const FRESH_MS = 5 * 60 * 1000;

let listEntry = null;            // { at, promise }
const packageEntries = new Map(); // therapist id -> { at, promise }

const unwrap = (json) => json?.data ?? json?.message ?? json;
const fresh = (e) => e && Date.now() - e.at < FRESH_MS;

function therapistList() {
  if (!fresh(listEntry)) {
    const promise = publicApi.therapists.list()
      .then((json) => {
        const d = unwrap(json);
        return d?.psychologists || (Array.isArray(d) ? d : []);
      });
    const entry = { at: Date.now(), promise };
    promise.catch(() => { if (listEntry === entry) listEntry = null; });
    listEntry = entry;
  }
  return listEntry.promise;
}

/** Every therapist of the public list, from the same kept answer (Review's "Change therapist"). */
export const loadBookingTherapists = () => therapistList();

/** The therapist for this slug, or null when no one has it. */
export function loadBookingTherapist(slug) {
  return therapistList().then((list) => findForBooking(list, slug));
}

/** The plans this therapist sells. */
export function loadBookingPackages(id) {
  const key = String(id);
  if (!fresh(packageEntries.get(key))) {
    const promise = publicApi.therapists.packages(id)
      .then((json) => {
        const d = unwrap(json);
        const rows = d?.packages || (Array.isArray(d) ? d : []);
        return rows.filter(isSold);
      });
    const entry = { at: Date.now(), promise };
    promise.catch(() => { if (packageEntries.get(key) === entry) packageEntries.delete(key); });
    packageEntries.set(key, entry);
  }
  return packageEntries.get(key).promise;
}

/** Starts both requests for /book/<slug>; resolves to the therapist (or null). */
export function warmBooking(slug) {
  const p = loadBookingTherapist(slug).then((t) => {
    if (t?.id) loadBookingPackages(t.id).catch(() => {});
    return t;
  });
  p.catch(() => {});
  return p;
}
