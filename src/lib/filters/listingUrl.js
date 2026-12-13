/**
 * The therapist listing's URL for a filter selection (story 3.10, Q4).
 *
 * A page that shows the shared FilterChipRow but no list of its own (the ad
 * landing at /ad-malayalipsychologist) sends the visitor to the listing with the
 * chosen filters in its query string: one multi-value parameter per pane, in the
 * panes' order, each value repeated (`?expertise=anxiety&expertise=ocd`), as
 * story 4.1 (requirement 5) asks the listing to read. An empty selection is the
 * bare listing URL.
 */

import { normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';

export const LISTING_PATH = '/book-malayali-psychologists';

/** The panes, in the order their parameters are written. */
export const LISTING_PARAMS = ['expertise', 'language', 'availability', 'price'];

/** { expertise: ['anxiety'], price: ['under-1000'] } → '/book-malayali-psychologists?expertise=anxiety&price=under-1000' */
export function listingHref(selection) {
  const picked = normaliseSelection(selection);
  const params = new URLSearchParams();
  for (const key of LISTING_PARAMS) {
    for (const value of picked[key] || []) params.append(key, value);
  }
  const query = params.toString();
  return query ? `${LISTING_PATH}?${query}` : LISTING_PATH;
}
