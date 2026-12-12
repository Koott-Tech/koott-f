/**
 * The filters applied on Home (story 3.15, requirement 5). Home keeps them in
 * its page state, never in its URL (`/` stays one page for every visitor), and
 * writes them here on each Apply so "View all therapists" can read them through
 * one function: 4.1 (requirement 10) turns the answer into the listing's URL.
 * Kept in memory only: a reload starts with no filters, as Home does.
 */

import { normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';

let applied = {};

/** Home calls this with its applied selection after every Apply or clear. */
export function setHomeFilters(selection) {
  applied = normaliseSelection(selection);
}

/**
 * The filters applied on Home right now: { expertise?, language?,
 * availability?, price? }, each a list of pane values (Expertise slugs,
 * language names, today / tomorrow / thisWeek, PRICE_BANDS values). {} when none.
 */
export function readHomeFilters() {
  return normaliseSelection(applied);
}
