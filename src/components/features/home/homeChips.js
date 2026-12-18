/**
 * Home's filter chips and the filter sheet's panes (D2.3, F3; D5.1, F1 + F2;
 * Figma 10647:11388).
 *
 * THE MAPPING, in one place: which pane each chip opens.
 *   Filters       the whole sheet (FilterChipRow's own first chip; onOpen(null))
 *   Concerns      Concerns (pane id `expertise`: today's Expertise list, F1)
 *   Expertise     Expertise (pane id `qualification`: Role and Degree, F2)
 *   Language      Languages
 *   Availability  Availability
 * Price has no chip on the new Home; it stays a pane in the sheet.
 *
 * The pane ids are the selection keys and the listing's URL parameters
 * (lib/filters/listingUrl), so "View all therapists" carries them as they are.
 */

import { QUALIFICATION } from '@/lib/filters/qualifications';

/** The sheet's panes, in rail order: id (the filter key in `applied`) and rail label. */
export const SHEET_PANES = [
  { id: 'expertise', label: 'Concerns' },
  { id: QUALIFICATION, label: 'Expertise' },
  { id: 'language', label: 'Languages' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
];

/** The chips after "Filters", in Figma's order; `pane` is the pane each one opens. */
export const HOME_CHIPS = [
  { id: 'concerns', label: 'Concerns', pane: 'expertise' },
  { id: 'expertise', label: 'Expertise', pane: QUALIFICATION },
  { id: 'language', label: 'Language', pane: 'language' },
  { id: 'availability', label: 'Availability', pane: 'availability' },
];

/** The pane a chip opens; null (the whole sheet, as "Filters" opens it) for an unknown chip. */
export function paneForChip(chipId) {
  return HOME_CHIPS.find((c) => c.id === chipId)?.pane ?? null;
}

/** The search pill's hint (F3). */
export const SEARCH_HINT = 'Search for therapists… concerns… conditions…';
