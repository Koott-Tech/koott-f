/**
 * What a service page (app/[conditionSlug], story 7.1) reads from the backend
 * on the server: the therapists it shows, in the listing's booking order, and
 * the three newest blog posts. Each read fails on its own: a list that does
 * not load is null, and the page drops that section (no heading above
 * nothing, no empty frames). Through src/lib/api only.
 *
 *   const { therapists, posts } = await getServicePageData({ concern: 'anxiety-treatment' });
 *   therapists  [{ row, nextAt, slotsOnDay }] | null   raw API rows (the card is built in the
 *                                                     client grid: lib/therapistCards reads a
 *                                                     client module), first TEMPLATE_THERAPIST_COUNT;
 *                                                     with `concern` (a condition page's slug, D6.3)
 *                                                     only those whose Concerns match it
 *   posts       [{ title, href, image }] | null
 *
 * The page revalidates every 60 s; the therapist list and order keep the
 * listing's own lifetimes (lib/homeTherapists), the posts BLOG_TTL_S.
 */

import { postHref } from '@/lib/blog/postHref';
import { publicApi } from '@/lib/api/public';
import { withoutAssessmentSpecialist } from '@/lib/servicePage/cmsAdapter';
import { getListingTherapists } from '@/lib/listingTherapists';
import { applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { concernOfSlug } from '@/lib/filters/listingUrl';
import { coverFor } from '@/lib/blog/coverFor';

/** As many as the CMS pages show (the 12 Dec design's three). */
export const THERAPIST_COUNT = 3;
/** The condition and location pages: the 18 Dec frames draw four cards (Concern 10346:7665, Kochi 10348:7507). */
export const TEMPLATE_THERAPIST_COUNT = 4;
export const BLOG_COUNT = 3;
export const BLOG_TTL_S = 300;

/** The listing's rows in booking order, the first `count`, with their next free time. */
export function therapistsOf({ list, order }, count = THERAPIST_COUNT) {
  if (!Array.isArray(list) || !list.length) return null;
  const ord = orderFromList(order);
  return applyTherapistOrder(list, ord).slice(0, count).map((row) => ({
    row,
    nextAt: ord?.nextAt?.get(String(row.id)) || null,
    slotsOnDay: ord?.slotsOnDay?.get(String(row.id)) ?? null,
  }));
}

const key = (v) => String(v || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
const listOf = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []);

/**
 * The Concerns values a condition page's slug stands for (D6.3), as the
 * listing reads its `?concern=` (listingState concernsForConditions, D5.1):
 * every /tags expertise row that lists the concern under `conditions`, and
 * the concern itself. Keys are lower-cased with spaces, so "Anxiety_disorders"
 * and "anxiety disorders" are one. Empty for a slug that names no concern.
 */
export function concernKeys(slug, expertiseVocab = []) {
  const concern = key(concernOfSlug(slug));
  if (!concern) return new Set();
  const out = new Set([concern]);
  for (const r of Array.isArray(expertiseVocab) ? expertiseVocab : []) {
    if ((r?.conditions || []).some((c) => key(c) === concern)) {
      out.add(key(r.value));
      if (r.label) out.add(key(r.label));
    }
  }
  return out;
}

/** True when an API row's Concerns (`expertise`) meet any of `keys`. */
export const rowMatchesConcern = (row, keys) => listOf(row?.expertise).some((v) => keys.has(key(v)));

/**
 * A condition page's therapists (D6.3): the listing's rows in booking order
 * whose Concerns match the page's concern, the first `count`. When none
 * match (or the slug names no concern) the page keeps its earlier list, the
 * booking order unfiltered, so the section is not lost.
 */
export function concernTherapistsOf({ list, order, vocab } = {}, slug, count = TEMPLATE_THERAPIST_COUNT) {
  if (!Array.isArray(list) || !list.length) return null;
  const keys = concernKeys(slug, vocab?.expertise);
  const matched = keys.size ? list.filter((row) => rowMatchesConcern(row, keys)) : [];
  return therapistsOf({ list: matched.length ? matched : list, order }, count);
}

/** GET /blogs's body → the teaser rows; null when there are none. */
export function postsOf(json, count = BLOG_COUNT) {
  const rows = json?.data?.blogs || json?.blogs || (Array.isArray(json?.data) ? json.data : null) || (Array.isArray(json) ? json : null);
  if (!Array.isArray(rows)) return null;
  const posts = rows
    .filter((b) => b && b.slug && b.title)
    .slice(0, count)
    .map((b) => ({ title: b.title, href: postHref(b.slug), image: coverFor(b) }));
  return posts.length ? posts : null;
}

/**
 * `posts: false` skips the blog read (the city pages show no posts);
 * `concern` (a condition page's slug) keeps the therapists whose Concerns match it.
 */
export async function getServicePageData({ posts = true, concern = null } = {}) {
  const [listing, blogJson] = await Promise.all([
    getListingTherapists().catch(() => null),
    posts ? publicApi.blogs.list({ limit: BLOG_COUNT, revalidate: BLOG_TTL_S, timeout: 5000 }).catch(() => null) : null,
  ]);
  return {
    therapists: listing ? concernTherapistsOf(listing, concern) : null,
    posts: postsOf(blogJson),
  };
}

/* ── The CMS service pages (story 7.2) ─────────────────────────────────── */

/**
 * A CMS page's reads: the therapists in the listing's booking order (better
 * parenting leaves the assessment specialist out, as before) and, for better
 * parenting, the blog teasers. Each read fails on its own to null.
 */
export async function getCmsPageData(section) {
  const parenting = section === 'better-parenting';
  const [listing, blogJson] = await Promise.all([
    getListingTherapists().catch(() => null),
    parenting ? publicApi.blogs.list({ limit: BLOG_COUNT, revalidate: BLOG_TTL_S, timeout: 5000 }).catch(() => null) : null,
  ]);
  const list = parenting && Array.isArray(listing?.list) ? withoutAssessmentSpecialist(listing.list) : listing?.list;
  return {
    therapists: listing ? therapistsOf({ list, order: listing.order }) : null,
    posts: parenting ? postsOf(blogJson) : null,
  };
}
