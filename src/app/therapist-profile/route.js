/**
 * /therapist-profile?doctor=<id or slug> (story 4.2, requirement 1; D2): the old
 * MyKoott-era profile is gone. One 308 to the therapist's profile, or to the
 * listing when no one matches, through lib/legacyTherapistRedirect. A route
 * handler, not a page, so a backend that cannot be asked answers 503 with
 * Retry-After instead of a wrong redirect (a page can only redirect or 404). The rest of the
 * query (an ad's) rides along.
 */

import { mainSite } from '@/lib/api/config';
import { RETRY_AFTER_SECONDS, legacyTherapistTarget } from '@/lib/legacyTherapistRedirect';
import { searchOf } from '@/lib/searchOf';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const target = await legacyTherapistTarget(searchParams.get('doctor'));
  if (target.status === 503) {
    return new Response('Koott is busy for a moment. Please try again shortly.', {
      status: 503,
      headers: {
        'Retry-After': String(RETRY_AFTER_SECONDS),
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
      },
    });
  }
  // A relative Location: the browser resolves it against this host (RFC 9110). When this build
  // serves two addresses, the profile is on the main one: one hop from either (story 8.1).
  return new Response(null, { status: 308, headers: { Location: `${mainSite()?.site ?? ''}${target.location}${searchOf(searchParams, ['doctor', 'package_id'])}` } });
}

export const HEAD = GET;
