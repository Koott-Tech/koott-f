/**
 * What a service page (app/[conditionSlug], story 7.1) reads from the backend
 * on the server: the therapists it shows, in the listing's booking order, and
 * the three newest blog posts. Each read fails on its own: a list that does
 * not load is null, and the page drops that section (no heading above
 * nothing, no empty frames). Through src/lib/api only.
 *
 *   const { therapists, posts } = await getServicePageData();
 *   therapists  [{ row, nextAt, slotsOnDay }] | null   raw API rows (the card is built in the
 *                                                     client grid: lib/therapistCards reads a
 *                                                     client module), first THERAPIST_COUNT
 *   posts       [{ title, href, image }] | null
 *
 * The page revalidates every 60 s; the therapist list and order keep the
 * listing's own lifetimes (lib/homeTherapists), the posts BLOG_TTL_S.
 */

import { publicApi } from '@/lib/api/public';
import { getListingTherapists } from '@/lib/listingTherapists';
import { applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';

/** As many as the condition pages showed before (the design's three). */
export const THERAPIST_COUNT = 3;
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

/** GET /blogs's body → the teaser rows; null when there are none. */
export function postsOf(json, count = BLOG_COUNT) {
  const rows = json?.data?.blogs || json?.blogs || (Array.isArray(json?.data) ? json.data : null) || (Array.isArray(json) ? json : null);
  if (!Array.isArray(rows)) return null;
  const posts = rows
    .filter((b) => b && b.slug && b.title)
    .slice(0, count)
    .map((b) => ({ title: b.title, href: `/blog/${b.slug}`, image: b.featured_image_url || null }));
  return posts.length ? posts : null;
}

/** `posts: false` skips the blog read (the city pages show no posts). */
export async function getServicePageData({ posts = true } = {}) {
  const [listing, blogJson] = await Promise.all([
    getListingTherapists().catch(() => null),
    posts ? publicApi.blogs.list({ limit: BLOG_COUNT, revalidate: BLOG_TTL_S, timeout: 5000 }).catch(() => null) : null,
  ]);
  return {
    therapists: listing ? therapistsOf(listing) : null,
    posts: postsOf(blogJson),
  };
}

/* ── The CMS service pages (story 7.2) ─────────────────────────────────── */

/** The free-assessment psychologist better-parenting pages never list (as before). */
export const ASSESSMENT_SPECIALIST_EMAIL = (process.env.NEXT_PUBLIC_FREE_ASSESSMENT_PSYCHOLOGIST_EMAIL || 'assessment.koott@gmail.com').toLowerCase();

/** The list less the assessment specialist; the whole list when that would leave none (as before). */
export function withoutAssessmentSpecialist(rows = []) {
  const kept = rows.filter((r) => String(r?.email || '').toLowerCase() !== ASSESSMENT_SPECIALIST_EMAIL);
  return kept.length ? kept : rows;
}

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
