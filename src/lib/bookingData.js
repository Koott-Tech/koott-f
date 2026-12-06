/**
 * What the booking page loads before it can draw anything: the therapist (found by slug
 * in the public list) and their plans. Kept as promises in this module, which lives for
 * the whole tab, so the booking gate can start the requests while the number is being
 * verified and /book/<slug> picks the answers up instead of asking again.
 *
 * A failed or stale (over 5 min) entry is dropped and fetched afresh.
 */

import { therapistSlug } from '@/lib/therapistSlug';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
const FRESH_MS = 5 * 60 * 1000;

let listEntry = null;            // { at, promise }
const packageEntries = new Map(); // therapist id -> { at, promise }

const unwrap = (json) => json?.data ?? json?.message ?? json;
const fresh = (e) => e && Date.now() - e.at < FRESH_MS;

function therapistList() {
  if (!fresh(listEntry)) {
    const promise = fetch(`${API}/public/psychologists`)
      .then((res) => {
        if (!res.ok) throw new Error(`psychologists ${res.status}`);
        return res.json();
      })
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

/** The therapist for this slug, or null when no one has it. */
export function loadBookingTherapist(slug) {
  return therapistList().then((list) => list.find((t) => therapistSlug(t) === slug) || null);
}

/** This therapist's active plans. */
export function loadBookingPackages(id) {
  const key = String(id);
  if (!fresh(packageEntries.get(key))) {
    const promise = fetch(`${API}/public/psychologists/${id}/packages`)
      .then((res) => {
        if (!res.ok) throw new Error(`packages ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const d = unwrap(json);
        const rows = d?.packages || (Array.isArray(d) ? d : []);
        return rows.filter((p) => p.is_active !== false);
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
