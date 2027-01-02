/**
 * The home page's therapist list, fetched on the server so it arrives inside the HTML
 * (no wait for the page's JavaScript before the list can even be asked for).
 *
 * Two caches, because the two halves change at different speeds:
 *  - the profiles (/public/psychologists) are kept for an hour, and dropped at once
 *    when a listing changes: the database trigger on `psychologists` calls koott-b,
 *    which calls /api/revalidate here (tag THERAPISTS_TAG);
 *  - the card order and "Next available" (/public/psychologists/order) move with the
 *    clock, so they are kept for a minute, like koott-b's own cache of them.
 * Either failing returns null for that half; the page then fetches it in the browser.
 */

import { publicApi } from '@/lib/api/public';
import { TAG } from '@/lib/api/tags';

export const THERAPISTS_TAG = TAG.therapists;
export const LIST_TTL_S = 3600;
export const ORDER_TTL_S = 60;
/** The Expertise vocabulary (/tags) and the curated reviews change rarely; a save clears them. */
export const TAGS_TTL_S = 3600;
export const REVIEWS_TTL_S = 3600;

/* On the server the client reads API_INTERNAL_URL when it is set (koott-b next door,
   e.g. http://127.0.0.1:5001/api), but not during `next build`: the prerendered page
   must hold the data of the API the browser will call (lib/api/config). Either read
   failing (5 s at most) gives null. */
const quiet = (promise) => promise.catch(() => null);

/** A /tags vocabulary kind as the filter panes read it (composites/TherapistFilters buildFilterPanes). */
export const tagVocab = (rows) => (Array.isArray(rows)
  ? rows.filter((r) => r && r.value).map((r) => ({
    value: r.value,
    label: r.label,
    sortOrder: r.sortOrder ?? 0,
    isActive: r.isActive !== false,
    // Expertise rows only: the conditions each stands for (koott-b 0048); D5.1 maps old ?condition= links with it.
    ...(Array.isArray(r.conditions) ? { conditions: r.conditions } : {}),
    // And their sub-concerns, the words the search finds them by (koott-b 0099).
    ...(r.keywords?.length ? { keywords: r.keywords } : {}),
  }))
  : []);

/** Only the fields Home draws from a curated review (3.13's public shape). */
const reviewOf = (r) => ({
  id: String(r.id),
  quote: typeof r.quote === 'string' ? r.quote : '',
  initials: typeof r.initials === 'string' ? r.initials : '',
  rating: Number.isFinite(Number(r.rating)) ? Number(r.rating) : null,
  concern: r.concern || null,
  sessions: Number.isFinite(Number(r.sessions)) && r.sessions !== null ? Number(r.sessions) : null,
  reviewedOn: typeof r.reviewedOn === 'string' ? r.reviewedOn : null,
});

/**
 * → { list, order, at, expertise, vocab, reviews } — `at` is when this copy was
 * made (ms), so the browser can tell a stale order. `vocab` ({ condition,
 * expertise, method }, D2.6) is what the listing reads too, so Home's filter has
 * the same panes (Approaches included). Story 3.15 adds the Expertise
 * vocabulary (/tags `expertise`, for the filter sheet's Expertise pane) and the
 * curated reviews (/public/reviews, Trust's cards); each is [] when it could
 * not be read, and none of it is about the visitor (AD-5).
 */
export async function getHomeTherapists() {
  const [listJson, orderJson, tagsJson, reviewsJson] = await Promise.all([
    quiet(publicApi.therapists.list({ revalidate: LIST_TTL_S, timeout: 5000 })),
    quiet(publicApi.therapists.order({ list: 'default', revalidate: ORDER_TTL_S, timeout: 5000 })),
    quiet(publicApi.tags.options({ revalidate: TAGS_TTL_S, timeout: 5000 })),
    quiet(publicApi.reviews.list({ revalidate: REVIEWS_TTL_S, timeout: 5000 })),
  ]);
  const d = listJson?.data;
  const list = d?.psychologists || listJson?.psychologists || (Array.isArray(d) ? d : null);
  const tags = tagsJson?.data?.tags || {};
  const { expertise } = tags;
  const reviews = reviewsJson?.data?.reviews;
  return {
    list: Array.isArray(list) ? list : null,
    order: Array.isArray(orderJson?.data?.order) ? orderJson.data.order : null,
    at: Date.now(),
    expertise: Array.isArray(expertise)
      ? expertise.map((r) => ({ value: r.value, label: r.label, sortOrder: r.sortOrder ?? 0, isActive: r.isActive !== false }))
      : [],
    vocab: { condition: tagVocab(tags.condition), expertise: tagVocab(tags.expertise), method: tagVocab(tags.method) },
    reviews: Array.isArray(reviews) ? reviews.filter((r) => r && r.id && r.quote).map(reviewOf) : [],
  };
}
