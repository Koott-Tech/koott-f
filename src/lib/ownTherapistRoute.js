/**
 * Which page answers at /book/<slug> and /service-page/<slug> (story 2.4), used by src/proxy.js.
 *
 *   therapistPage(pathname, session, { forwardedFor }) → { page, slug, show }
 *     show: 'public'       the public page (its own 404 for a hidden or unknown name)
 *           'asked'        the same page, but koott-b was asked with this visitor's session
 *           'own'          their own, hidden therapist's private page (app/own-therapist)
 *           'unavailable'  koott-b could not say: 503, never a 404 to a paying client
 *
 * Without a session koott-b is asked nothing and nobody waits. With one, a name on the
 * public list goes straight to the public page; for any other name koott-b is asked with the
 * visitor's own cookie, and answers the same for a hidden person and for no one at all.
 *
 * The list is public data, kept in this process and read again behind the request once it is
 * a minute old. An old list is used as it is: nobody waits for a newer one, and while there is
 * none yet every name is asked about.
 */

import { publicApi } from '@/lib/api/public';
import { TIMEOUT_MS, ownTherapist } from '@/lib/api/ownTherapist';
import { profileSlug, therapistSlug } from '@/lib/therapistSlug';

const PAGE = /^\/(book|service-page)\/([^/]+)\/?$/;
export const LIST_FOR_MS = 60 * 1000;

let kept = null; // { at, slugs: Set }
let reading = false;

async function readList() {
  if (reading) return;
  reading = true;
  try {
    const rows = (await publicApi.therapists.list({ timeout: TIMEOUT_MS }))?.data?.psychologists;
    if (Array.isArray(rows)) kept = { at: Date.now(), slugs: new Set(rows.flatMap((t) => [therapistSlug(t), profileSlug(t)])) };
  } catch {
    // The old list stays; the next request reads again.
  } finally {
    reading = false;
  }
}

function publicSlugs() {
  if (!kept || Date.now() - kept.at >= LIST_FOR_MS) readList(); // not awaited
  return kept?.slugs;
}

/** For tests: forget the kept list. */
export const forgetPublicSlugs = () => { kept = null; reading = false; };

export const isTherapistPage = (pathname) => PAGE.test(pathname);

export async function therapistPage(pathname, session, visitor) {
  const [, page, raw] = PAGE.exec(pathname);
  const slug = decodeURIComponent(raw).toLowerCase();
  const answer = (show) => ({ page, slug, show });
  if (!session || publicSlugs()?.has(slug)) return answer('public');
  const own = await ownTherapist(session, slug, visitor);
  if (own === undefined) return answer('unavailable');
  // Someone the site shows has the public page, also for their own clients (no list yet).
  return answer(own && own.shown_on_site !== true ? 'own' : 'asked');
}
