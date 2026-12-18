/**
 * The therapist listing's data (/book-malayali-psychologists, story 4.1,
 * requirement 2), read on the server so the cards are in the HTML, the same
 * for every visitor (AD-5: nothing here is about the visitor).
 *
 * Three public reads, each tagged `therapists` (lib/api/tags) so a listing
 * change in koott-b drops them at once:
 *   the list               /public/psychologists, an hour
 *   the booking order      /public/psychologists/order?list=booking: the admin's
 *                          "Booking-page order" (Therapist Groups), each card's
 *                          next free start and its availability windows (3.13),
 *                          a minute, as on Home
 *   the vocabularies       /tags: expertise (Concerns pane, with each row's
 *                          `conditions` for old ?condition= links), condition,
 *                          method (Approaches), an hour
 * Any read failing gives null / [] for that part; the browser then reads the
 * list itself (Listing, through lib/api useApi).
 */

import { publicApi } from '@/lib/api/public';
import { LIST_TTL_S, ORDER_TTL_S, TAGS_TTL_S } from '@/lib/homeTherapists';

export const LISTING_ORDER = 'booking';

const quiet = (promise) => promise.catch(() => null);

/** A /tags vocabulary kind as the pane builders read it. */
const vocab = (rows) => (Array.isArray(rows)
  ? rows.filter((r) => r && r.value).map((r) => ({
    value: r.value,
    label: r.label,
    sortOrder: r.sortOrder ?? 0,
    isActive: r.isActive !== false,
    // Expertise rows only: the conditions each stands for (koott-b 0048); D5.1 maps old ?condition= links with it.
    ...(Array.isArray(r.conditions) ? { conditions: r.conditions } : {}),
  }))
  : []);

/** → { list, order, at, vocab: { condition, expertise, method } } */
export async function getListingTherapists() {
  const [listJson, orderJson, tagsJson] = await Promise.all([
    quiet(publicApi.therapists.list({ revalidate: LIST_TTL_S, timeout: 5000 })),
    quiet(publicApi.therapists.order({ list: LISTING_ORDER, revalidate: ORDER_TTL_S, timeout: 5000 })),
    quiet(publicApi.tags.options({ revalidate: TAGS_TTL_S, timeout: 5000 })),
  ]);
  const d = listJson?.data;
  const list = d?.psychologists || listJson?.psychologists || (Array.isArray(d) ? d : null);
  const tags = tagsJson?.data?.tags || {};
  return {
    list: Array.isArray(list) ? list : null,
    order: Array.isArray(orderJson?.data?.order) ? orderJson.data.order : null,
    at: Date.now(),
    vocab: { condition: vocab(tags.condition), expertise: vocab(tags.expertise), method: vocab(tags.method) },
  };
}
