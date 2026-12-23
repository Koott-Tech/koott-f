/**
 * /booking-calendar/<slug>, koott.in's booking page of one therapist (story 8.2; Wix gives
 * it the slug of their /service-page). Booking starts on the profile here, so this answers
 * one 308 to that person's /service-page/<slug>, and nothing else.
 *
 * Not a rule in next.config.mjs, because where it goes depends on who koott-b has:
 *   - someone at the slug as given → their profile;
 *   - an old name slug (shuhaima-hanna-katti) → straight to the profile's own slug, not
 *     through /service-page/<old slug>, which would be a second hop;
 *   - no one → a real 404. (koott.in's two peer-listener plans, koottukaari and koottukaari-1,
 *     are not people: next.config.mjs sends their booking pages to the plans.)
 * The query rides along (an ad's utm_*, fbclid). When koott-b cannot be asked it throws, as
 * the profile does: no wrong permanent redirect. Public data only (AD-5).
 */

import { notFound, permanentRedirect } from 'next/navigation';
import { decodeSlug } from '@/lib/decodeSlug';
import { findTherapistBySlug, therapistRedirectSlug } from '@/lib/therapistLookup';

export const dynamic = 'force-dynamic';

async function toProfile(props) {
  const slug = decodeSlug((await props.params).slug).toLowerCase();
  const therapist = await findTherapistBySlug(slug);
  const to = therapist ? slug : await therapistRedirectSlug(slug);
  if (to) {
    const query = new URLSearchParams(Object.entries((await props.searchParams) || {})
      .flatMap(([k, v]) => [v].flat().map((one) => [k, one]))).toString();
    permanentRedirect(`/service-page/${encodeURIComponent(to)}${query ? `?${query}` : ''}`);
  }
  if (therapist === null) notFound();
  throw new Error(`Therapist data unavailable for /booking-calendar/${slug}`);
}

// Here too, so the answer is settled before any HTML streams.
export const generateMetadata = toProfile;

export default toProfile;
