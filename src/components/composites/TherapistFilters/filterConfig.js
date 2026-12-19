/**
 * The one therapist filter's set-up (D2.6): Home and the listing
 * (/book-malayali-psychologists) both draw TherapistFilters from it, so the chip
 * row, the sheet's panes and what an Apply reports are the same on both.
 *
 * Panes (D5.1; the sheet's rail, in order). The id is the selection key and the
 * listing's URL parameter (lib/filters/listingUrl), so old links keep working:
 *   expertise      Concerns    (today's Expertise list + "Child & teen", F1, F5)
 *   qualification  Expertise   (Role and Degree from `qualifications`, F2)
 *   approach       Approaches
 *   language       Languages
 *   availability   Availability
 *   price          Price
 *   mode           Mode
 *
 * Chips (F3, Figma 10647:11388), after FilterChipRow's own "Filters" (which
 * opens the whole sheet): Concerns · Expertise · Language · Availability. A
 * chip's id is the pane it opens, so its count is that pane's.
 *
 * Plain functions, unit-tested in __tests__/filterConfig.test.js.
 */

import { PRICE_BANDS } from '@/lib/filters/priceBands';
import { CHILD_TEEN, CHILD_TEEN_LABEL } from '@/lib/filters/childTeen';
import {
  AVAILABILITY_OPTIONS, approachOptions, expertiseOptions, languageOptions, modeOptions,
} from '@/lib/filters/therapistFilters';
import { QUALIFICATION, qualificationOptions } from '@/lib/filters/qualifications';
import { countIn } from '@/components/composites/FilterSheet/filterDraft';

/** The sheet's rail, in order: pane id (= URL parameter) and label. */
export const FILTER_PANES = [
  { id: 'expertise', label: 'Concerns' },
  { id: QUALIFICATION, label: 'Expertise' },
  { id: 'approach', label: 'Approaches' },
  { id: 'language', label: 'Languages' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
  { id: 'mode', label: 'Mode' },
];

/** The chips after "Filters" (F3), in Figma's order. Each id is the pane it opens. */
export const FILTER_CHIPS = [
  { id: 'expertise', label: 'Concerns' },
  { id: QUALIFICATION, label: 'Expertise' },
  { id: 'language', label: 'Language' },
  { id: 'availability', label: 'Availability' },
];

/** The sheet's in-pane search hint (story 4.1). */
export const SHEET_SEARCH_HINT = 'Search'; // just "Search" inside the filter popups (user, 19 Dec)

/** The pane a chip opens; null (the whole sheet, as "Filters" opens it) for null or an unknown chip. */
export function paneForChip(chipId) {
  if (chipId == null) return null;
  return FILTER_CHIPS.some((c) => c.id === chipId) ? chipId : null;
}

/** The chips with their counts for FilterChipRow: each counts what is applied in its pane. */
export function chipsFor(applied) {
  return FILTER_CHIPS.map((c) => ({ ...c, count: countIn(applied || {}, c.id) }));
}

/**
 * The first chip an Apply turned on (to bring into view in the row), or null.
 * `changed` is the panes the Apply changed, `next` the new selection.
 */
export function chipToReveal(changed, next) {
  return FILTER_CHIPS.find((c) => (changed || []).includes(c.id) && countIn(next || {}, c.id) > 0) || null;
}

/**
 * The panes with their options, from the cards (lib/therapistCards toListCard)
 * and the /tags vocabularies ({ expertise, method }). Concerns ends with
 * "Child & teen" (F5). Expertise offers only the roles and degrees some
 * therapist has, each with its group ("Role" / "Degree").
 */
export function buildFilterPanes(cards, vocab = {}) {
  const v = vocab || {};
  const options = {
    expertise: [...expertiseOptions(v.expertise, cards), { value: CHILD_TEEN, label: CHILD_TEEN_LABEL }],
    [QUALIFICATION]: qualificationOptions(cards),
    approach: approachOptions(v.method, cards),
    language: languageOptions(cards),
    availability: AVAILABILITY_OPTIONS,
    price: PRICE_BANDS.map(({ value, label }) => ({ value, label })),
    mode: modeOptions(cards),
  };
  return FILTER_PANES.map((p) => ({ ...p, options: options[p.id] }));
}

/** The analytics label for one pane's applied values: "Anxiety, OCD", "Any" when none (≤ 60 characters). */
export function eventValue(selection, paneId, panes) {
  const pane = (panes || []).find((p) => p.id === paneId);
  const labels = (selection?.[paneId] || []).map((val) => pane?.options.find((o) => o.value === val)?.label || val);
  const text = labels.join(', ').replace(/[<>{}]/g, '');
  if (!text) return 'Any';
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
}
