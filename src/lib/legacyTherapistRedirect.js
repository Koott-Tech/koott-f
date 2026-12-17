/**
 * Where an old therapist link goes (story 4.2, requirement 1; D2): the one place
 * that answers /therapist-profile?doctor=<id or slug>. Server only, public data
 * only (AD-5): nothing here depends on who asks.
 *
 *   legacyTherapistTarget(doctor) →
 *     { status: 308, location: '/service-page/<profile slug>' }  a therapist it names
 *     { status: 308, location: '/book-malayali-psychologists' }  no doctor, or no one matches
 *     { status: 503 }                                            the backend could not be asked
 *
 * The profile slug is lib/therapistSlug's profileSlug (the stored slug first), the
 * one /service-page/<slug> opens without a second hop. `package_id` is dropped
 * (Assumed in the 4.2 ticket; H26).
 */

import { findTherapistByIdOrSlug, slugForTherapist } from '@/lib/therapistLookup';

export const LISTING_PATH = '/book-malayali-psychologists';

/** How long a 503 asks the visitor (or a crawler) to wait before asking again, in seconds. */
export const RETRY_AFTER_SECONDS = 60;

export async function legacyTherapistTarget(doctor) {
  const want = String(doctor || '').trim();
  if (!want) return { status: 308, location: LISTING_PATH };
  let found;
  try {
    found = await findTherapistByIdOrSlug(want);
  } catch {
    found = undefined;
  }
  if (found === undefined) return { status: 503 };
  if (found === null) return { status: 308, location: LISTING_PATH };
  const slug = found.slug || slugForTherapist(found.therapist);
  if (!slug) return { status: 308, location: LISTING_PATH };
  return { status: 308, location: `/service-page/${encodeURIComponent(slug)}` };
}
