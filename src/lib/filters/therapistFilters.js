/**
 * Filtering therapist cards by the filter sheet's panes (story 3.15; 4.1 adds
 * its own panes on the same rules). Values in one pane match any; panes and
 * the search combine as all-must-match.
 *
 * A card here: { expertise: string[] (Expertise values, 3.13), languages:
 * string[], price: number, availability: { today, tomorrow, thisWeek } | null }.
 * A selection: { expertise?: string[], language?: string[], availability?:
 * string[], price?: string[] } (FilterSheet's draft shape).
 */

import { inPriceBands } from './priceBands';

/** Availability pane (F2): from /public/psychologists/order's `availability` (3.13). */
export const AVAILABILITY_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'thisWeek', label: 'This week' },
];

/** Languages in the order Koott lists them; any other comes after, A to Z. */
const LANGUAGE_ORDER = ['Malayalam', 'English', 'Hindi', 'Tamil', 'Kannada', 'Telugu', 'Arabic'];

/** The languages at least one card has, as pane options. */
export function languageOptions(cards) {
  const seen = new Map();
  for (const c of cards || []) {
    for (const l of c.languages || []) {
      const label = String(l).trim();
      if (label && !seen.has(label.toLowerCase())) seen.set(label.toLowerCase(), label);
    }
  }
  const rank = (l) => {
    const i = LANGUAGE_ORDER.findIndex((x) => x.toLowerCase() === l.toLowerCase());
    return i === -1 ? LANGUAGE_ORDER.length : i;
  };
  return [...seen.values()]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((l) => ({ value: l, label: l }));
}

/** "anxiety-disorders" → "Anxiety disorders" (a value with no vocabulary row). */
const labelOfSlug = (v) => {
  const s = String(v).replace(/[-_]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * The Expertise pane: every active row of /api/tags `expertise` (3.13) in its
 * sort order, then any value a card carries that the vocabulary lacks.
 */
export function expertiseOptions(vocabulary, cards) {
  const rows = (Array.isArray(vocabulary) ? vocabulary : [])
    .filter((r) => r && r.value && r.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const out = rows.map((r) => ({ value: String(r.value), label: String(r.label || labelOfSlug(r.value)) }));
  const known = new Set(out.map((o) => o.value));
  for (const c of cards || []) {
    for (const v of c.expertise || []) {
      if (!known.has(String(v))) {
        known.add(String(v));
        out.push({ value: String(v), label: labelOfSlug(v) });
      }
    }
  }
  return out;
}

const anyIn = (have, want) => {
  const set = new Set((have || []).map((x) => String(x).toLowerCase()));
  return want.some((w) => set.has(String(w).toLowerCase()));
};

/** True when the card passes every pane of the selection. */
export function matchesFilters(card, sel = {}) {
  if (sel.expertise?.length && !anyIn(card.expertise, sel.expertise)) return false;
  if (sel.language?.length && !anyIn(card.languages, sel.language)) return false;
  if (sel.availability?.length) {
    const a = card.availability || {};
    if (!sel.availability.some((w) => a[w] === true)) return false;
  }
  if (sel.price?.length && !inPriceBands(card.price, sel.price)) return false;
  return true;
}
