/**
 * Who sees what at /book/<slug> and /service-page/<slug> (story 2.4), used by src/proxy.js.
 *
 *   therapistPagePath(pathname, session) → null                             the public page
 *                                        | '/own-therapist/book/<slug>'     their own client's page
 *                                        | NOBODY                           the site's 404
 *
 * The pages at those addresses are public, kept copies. A therapist hidden from the site is
 * nobody there, but for that therapist's own signed-in client, who is shown the private page
 * (app/own-therapist) under the same address. Someone on the public list is never asked
 * about: the public page is everybody's. For any other name koott-b is asked with the
 * visitor's own cookie, and answers the same (404) for a hidden person and for no one at all.
 *
 * The 404 is the one page built with the site, not a page drawn for the name: Next would keep
 * that with the first visitor's query in it and say in a header that it was asked for before,
 * and `?package=…` left in a stranger's 404 says that somebody books with that person.
 *
 * The list is public data, kept here for a minute (a fetch in the proxy is never cached).
 * When it can't be read the public page answers, as it did before.
 */

import { publicApi } from '@/lib/api/public';
import { ownTherapist } from '@/lib/api/ownTherapist';
import { profileSlug, therapistSlug } from '@/lib/therapistSlug';

const PAGE = /^\/(book|service-page)\/([^/]+)\/?$/;
export const LIST_FOR_MS = 60 * 1000;

let kept = null; // { at, slugs: Promise<Set | null> }

function publicSlugs() {
  if (!kept || Date.now() - kept.at >= LIST_FOR_MS) {
    const slugs = publicApi.therapists.list({ timeout: 5000 })
      .then((json) => {
        const rows = json?.data?.psychologists;
        return Array.isArray(rows) ? new Set(rows.flatMap((t) => [therapistSlug(t), profileSlug(t)])) : null;
      })
      .catch(() => null);
    const entry = { at: Date.now(), slugs };
    slugs.then((s) => { if (!s && kept === entry) kept = null; });
    kept = entry;
  }
  return kept.slugs;
}

/** For tests: forget the kept list. */
export const forgetPublicSlugs = () => { kept = null; };

export const isTherapistPage = (pathname) => PAGE.test(pathname);

/** No page has this address, so it is the site's own 404. */
export const NOBODY = '/own-therapist';

export async function therapistPagePath(pathname, session) {
  const [, page, raw] = PAGE.exec(pathname) || [];
  if (!page) return null;
  const slug = decodeURIComponent(raw).toLowerCase();
  const listed = await publicSlugs();
  if (!listed || listed.has(slug)) return null;
  if (await ownTherapist(session, slug)) return `/own-therapist/${page}/${encodeURIComponent(slug)}`;
  // A profile can be found by its stored address too (lib/therapistLookup): null is nobody, undefined not told.
  if (page === 'service-page' && (await publicApi.therapists.bySlug(slug, { timeout: 5000 })) !== null) return null;
  return NOBODY;
}
