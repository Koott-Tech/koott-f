/**
 * Working with a filter selection ({ [key]: string[] }), for the row, the sheet, the
 * pages and the search (31 Dec design, section D). Plain functions; the panes and
 * their options come from composites/TherapistFilters buildFilterPanes.
 *
 *   applySelection(current, { type: ['psychiatrists'], language: ['Tamil'] })
 *       adds a part of a selection to what is applied: one-choice keys are replaced,
 *       the others gain the new values
 *   groupsInUse(selection)      how many filters are on ("Filters (3)")
 *   countMatches(cards, selection, …)   "Show N therapists"
 *   hardestToMatch(selection, count)    the filter to drop when nobody fits (D17)
 */

import { normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';
import { QUALIFICATION } from './qualifications';
import { TYPE, typeOfQualification } from './therapistTypes';
import { settlePrices } from './priceBands';
import { matchesFilters } from './therapistFilters';

/** The sheet's tabs, in rail order, and the selection keys each one holds. */
export const FILTER_TABS = [
  { id: TYPE, label: 'Therapist type', keys: [TYPE, QUALIFICATION] },
  { id: 'condition', label: 'Conditions', keys: ['condition'] },
  { id: 'expertise', label: 'Expertise', keys: ['expertise'] },
  { id: 'approach', label: 'Approaches', keys: ['approach'] },
  { id: 'language', label: 'Languages', keys: ['language'] },
  { id: 'availability', label: 'Availability', keys: ['availability', 'mode'] },
  { id: 'price', label: 'Price', keys: ['price'] },
];

/** Keys that hold one choice at a time. */
export const SINGLE_KEYS = new Set([TYPE, 'availability', 'price']);

/** The tab a selection key is set in. */
export const tabOf = (key) => FILTER_TABS.find((t) => t.keys.includes(key))?.id || null;

/** How many filters are on: tabs in use, however many choices each has. */
export function groupsInUse(selection) {
  return new Set(Object.keys(normaliseSelection(selection)).map((k) => tabOf(k) || k)).size;
}

/**
 * A selection as the filters hold it: an older role (?qualification=role-psychiatrist,
 * one alone) is the therapist type, and price bands that meet are one range.
 */
export function settleSelection(selection) {
  const next = normaliseSelection(selection);
  const old = next[QUALIFICATION];
  if (old?.length === 1 && !next[TYPE]) {
    const type = typeOfQualification(old[0]);
    if (type) {
      next[TYPE] = [type];
      delete next[QUALIFICATION];
    }
  }
  if (next.price) next.price = settlePrices(next.price);
  return normaliseSelection(next);
}

/** The selection with one key's values replaced ([] clears it). A new type replaces an older role link's. */
export function withValues(selection, key, values) {
  const next = { ...normaliseSelection(selection), [key]: values };
  if (key === TYPE) delete next[QUALIFICATION];
  return normaliseSelection(next);
}

/** `current` with `partial` added to it (see the top). Values are not checked: pass ones the panes offer. */
export function applySelection(current, partial) {
  let next = normaliseSelection(current);
  for (const [key, values] of Object.entries(settleSelection(partial))) {
    const picked = SINGLE_KEYS.has(key) ? values.slice(-1) : [...(next[key] || []), ...values];
    next = withValues(next, key, picked);
  }
  return next;
}

/**
 * How many cards a selection finds. `availabilityOf(card)` gives the card's
 * { today, tomorrow, thisWeek }; `also(card)` is the page's own search.
 */
export function countMatches(cards, selection, { availabilityOf = null, also = null } = {}) {
  return (cards || []).filter((c) => matchesFilters(availabilityOf ? { ...c, availability: availabilityOf(c) } : c, selection)
    && (!also || also(c))).length;
}

/**
 * The key to drop when nobody fits: the one whose removal finds the most therapists;
 * equal, the one that finds the fewest on its own. `count(selection)` → number.
 * null for an empty selection.
 */
export function hardestToMatch(selection, count) {
  const sel = normaliseSelection(selection);
  let best = null;
  for (const key of Object.keys(sel)) {
    const { [key]: values, ...rest } = sel;
    const without = count(rest);
    const alone = count({ [key]: values });
    if (!best || without > best.without || (without === best.without && alone < best.alone)) best = { key, without, alone };
  }
  return best?.key || null;
}
