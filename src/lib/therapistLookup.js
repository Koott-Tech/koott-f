/**
 * Therapist lookup by URL slug, so /service-page/<slug> and /book/<slug> can
 * answer a real 404 for an unknown therapist. Public data only (AD-5): no
 * session, nothing that depends on who is asking. Called on the server
 * (app/service-page/[slug]/page.js, app/book/[slug]/page.js).
 */

import { findBySlug, profileSlug, redirectSlug, therapistSlug } from '@/lib/therapistSlug';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
const CACHE = { next: { revalidate: 60 } };

export const slugForTherapist = profileSlug;

async function therapistList() {
  try {
    const res = await fetch(`${API}/public/psychologists`, CACHE);
    if (!res.ok) return null;
    const json = await res.json();
    const d = json?.data ?? json?.message ?? json;
    return d?.psychologists || (Array.isArray(d) ? d : []);
  } catch {
    return null;
  }
}

/**
 * GET /public/psychologists/by-slug/:slug (koott-b 0041): the record, also for
 * a therapist who is not listed. null on a 404 (no such slug, or a backend
 * without 0041); undefined when it could not be asked (network, 5xx).
 */
async function therapistBySlug(slug) {
  try {
    const res = await fetch(`${API}/public/psychologists/by-slug/${encodeURIComponent(slug)}`, CACHE);
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    const json = await res.json();
    return json?.data?.psychologist || null;
  } catch {
    return undefined;
  }
}

/**
 * The public record /service-page/<slug> shows, in this order:
 *   1. the by-slug endpoint (includes not-listed, `bookable: false` people);
 *   2. the list, by profile slug (lib/therapistSlug findBySlug: stored slug, the
 *      TEMPORARY live slug for backends without 0041, else the name's slug).
 * null only when the backend answered and no one matches (by-slug said 404 and
 * the list has no match): the page 404s, or 308s an old name slug.
 * undefined when it could not be told: the list could not be read, or by-slug
 * failed (network, 5xx) and the list has no match (a not-listed person is only
 * in by-slug). The page throws then, so ISR keeps serving the last good copy
 * instead of caching a 404 or an empty page.
 */
export async function findTherapistBySlug(slug) {
  const want = String(slug || '').toLowerCase();
  if (!want) return null;
  const [direct, list] = await Promise.all([therapistBySlug(want), therapistList()]);
  if (direct) return direct;
  if (list === null) return undefined;
  const found = findBySlug(list, want);
  if (found) return found;
  return direct === undefined ? undefined : null;
}

/**
 * The profile slug an old name-slug URL moves to (lib/therapistSlug
 * redirectSlug), or null (no such person, or the list could not be read).
 * Call only after findTherapistBySlug found no one (null or undefined).
 */
export async function therapistRedirectSlug(slug) {
  const list = await therapistList();
  return list ? redirectSlug(list, slug) : null;
}

/**
 * /book/<slug>: true / false when the list could be read; null when it could
 * not (API down) — callers render normally then rather than 404 a real page.
 * Exact name slug on the public list only, as BookingFlow matches, so a
 * not-listed therapist (absent from the list) cannot be booked.
 */
export async function therapistSlugExists(slug) {
  const list = await therapistList();
  if (list === null) return null;
  const want = String(slug || '').toLowerCase();
  return list.some((t) => therapistSlug(t) === want);
}
