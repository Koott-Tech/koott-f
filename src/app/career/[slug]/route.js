/**
 * /career/<slug with an en or em dash> (story U1, item 9; user rule 18 Dec): one 308,
 * straight to where the role is, never through a second hop.
 *
 * next.config.mjs sends every other /career/<slug> to /jobs/<slug> (story 6.3) and
 * leaves the dashed ones here, because where they belong depends on the data: the
 * koott.in roles keep their dash (story 15.2) and answer at /jobs/<dashed slug>, but a
 * role written here is stored under the plain-hyphen slug, which the job page would
 * reach only by a second 308. So this asks koott-b once, as the job page does:
 *   - a role at the slug as given → /jobs/<that slug>;
 *   - else a role at the plain slug (cleanJobSlug) → /jobs/<plain slug>;
 *   - else /jobs/<slug as given>, which answers the job page's 404, as before.
 * The query rides along. A backend that cannot be asked answers 503 with
 * Retry-After rather than a permanent redirect to a guess (as /therapist-profile).
 * No page lives under /career: this route only redirects.
 */

import { mainSite } from '@/lib/api/config';
import { cleanJobSlug, loadJob } from '@/lib/careerSeo';
import { decodeSlug } from '@/lib/decodeSlug';

export const dynamic = 'force-dynamic';

const RETRY_AFTER_SECONDS = 60;

/** The slug the role is at: as given, else the plain one, else as given (a 404 there). */
async function jobSlugFor(slug) {
  if (await loadJob(slug)) return slug;
  const clean = cleanJobSlug(slug);
  if (clean && clean !== slug && (await loadJob(clean))) return clean;
  return slug;
}

export async function GET(request, { params }) {
  const slug = decodeSlug((await params).slug);
  let target;
  try {
    target = await jobSlugFor(slug);
  } catch {
    return new Response('Koott is busy for a moment. Please try again shortly.', {
      status: 503,
      headers: {
        'Retry-After': String(RETRY_AFTER_SECONDS),
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
      },
    });
  }
  const { search } = new URL(request.url);
  // A relative Location: the browser resolves it against this host (RFC 9110). When this build
  // serves two addresses, the job page is on the main one: one hop from either (story 8.1).
  return new Response(null, { status: 308, headers: { Location: `${mainSite()?.site ?? ''}/jobs/${encodeURIComponent(target)}${search}` } });
}

export const HEAD = GET;
