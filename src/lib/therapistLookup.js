/**
 * Server-safe therapist lookup by URL slug, so /service-page/<slug> and
 * /book/<slug> can answer a real 404 for an unknown therapist. The slug rule is
 * lib/therapistSlug's, which the browser uses too.
 */

import { findBySlug, therapistSlug } from '@/lib/therapistSlug';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export const slugForTherapist = therapistSlug;

async function therapistList() {
  try {
    const res = await fetch(`${API}/public/psychologists`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    const json = await res.json();
    const d = json?.data ?? json?.message ?? json;
    return d?.psychologists || (Array.isArray(d) ? d : []);
  } catch {
    return null;
  }
}

/**
 * The public record /service-page/<slug> shows (the same match the profile made
 * in the browser: exact, then a first-name match for Wix slugs that carry a
 * middle name). null when no therapist matches; undefined when the list could
 * not be read (API down), so the caller renders and lets the browser retry.
 */
export async function findTherapistBySlug(slug) {
  const list = await therapistList();
  if (list === null) return undefined;
  return findBySlug(list, slug);
}

/**
 * true / false when the therapist list could be read; null when it could not
 * (API down) — callers should render normally then rather than 404 a real page.
 * `loose` also accepts a first-name match, like the profile page does for Wix
 * slugs that carry a middle name.
 */
export async function therapistSlugExists(slug, { loose = false } = {}) {
  const list = await therapistList();
  if (list === null) return null;
  return Boolean(findBySlug(list, slug, { loose }));
}
