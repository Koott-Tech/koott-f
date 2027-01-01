/**
 * Filtering therapist cards by the filter sheet's panes (story 3.15; 4.1 adds
 * its own panes on the same rules). Values in one pane match any; panes and
 * the search combine as all-must-match.
 *
 * A card here: { expertise: string[] (Expertise values, 3.13), languages:
 * string[], price: number, availability: { today, tomorrow, thisWeek } | null }
 * and, for the listing's panes (4.1), rawTags, methods, modes and childTeen
 * (lib/therapistCards toListCard).
 * A selection: { expertise?: string[], language?: string[], availability?:
 * string[], price?: string[] } (FilterSheet's draft shape).
 */

import { inPriceBands } from './priceBands';
import { CHILD_TEEN } from './childTeen';
import { QUALIFICATION, matchesQualifications } from './qualifications';
import { TYPE, matchesType } from './therapistTypes';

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
 * A vocabulary pane's options: every active row of a /api/tags kind (3.13) in
 * its sort order, then any value a card carries that the vocabulary lacks.
 * `valuesOf(card)` gives a card's values for this pane.
 */
export function vocabOptions(vocabulary, cards, valuesOf) {
  const rows = (Array.isArray(vocabulary) ? vocabulary : [])
    .filter((r) => r && r.value && r.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const out = rows.map((r) => ({ value: String(r.value), label: String(r.label || labelOfSlug(r.value)) }));
  const known = new Set(out.map((o) => o.value));
  for (const c of cards || []) {
    for (const v of valuesOf(c) || []) {
      if (!known.has(String(v))) {
        known.add(String(v));
        out.push({ value: String(v), label: labelOfSlug(v) });
      }
    }
  }
  return out;
}

/** The Expertise pane: /api/tags `expertise` (3.13), then the cards' own values. */
export function expertiseOptions(vocabulary, cards) {
  return vocabOptions(vocabulary, cards, (c) => c.expertise);
}

/** The listing's Conditions pane (4.1): /api/tags `condition`, then the cards' `area_of_expertise` values. */
export function conditionOptions(vocabulary, cards) {
  return vocabOptions(vocabulary, cards, (c) => c.rawTags);
}

/** The listing's Approaches pane (4.1): /api/tags `method`, then the cards' `therapy_methods`. */
export function approachOptions(vocabulary, cards) {
  return vocabOptions(vocabulary, cards, (c) => c.methods);
}

/**
 * The cards with their `conditions` (31 Dec design, D9): the card's own tags, plus
 * every condition its Expertise rows stand for (/tags `expertise` rows' `conditions`,
 * koott-b 0048), so "Anxiety" finds a therapist whose profile says "Anxiety disorders".
 */
export function withConditions(cards, vocab = {}) {
  const rows = new Map((Array.isArray(vocab?.expertise) ? vocab.expertise : []).map((r) => [String(r?.value), r?.conditions || []]));
  return (cards || []).map((c) => (c.conditions ? c : {
    ...c,
    conditions: [...new Set([...(c.rawTags || []), ...(c.expertise || []).flatMap((e) => rows.get(String(e)) || [])].map((x) => String(x).toLowerCase()))],
  }));
}

/** The Mode pane (4.1, F5): how therapists meet, from `session_modes`. */
export const MODE_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'in_person', label: 'In person' },
];

/** The Mode options at least one card offers, in MODE_OPTIONS' order (both when none say). */
export function modeOptions(cards) {
  const seen = new Set((cards || []).flatMap((c) => c.modes || []).map(String));
  const out = MODE_OPTIONS.filter((m) => seen.has(m.value));
  return out.length ? out : MODE_OPTIONS;
}

const anyIn = (have, want) => {
  const set = new Set((have || []).map((x) => String(x).toLowerCase()));
  return want.some((w) => set.has(String(w).toLowerCase()));
};

/**
 * The Expertise values a card matches: its own, plus "Child & teen" when the
 * card is child and teen work (lib/filters/childTeen, 4.1).
 */
const expertiseOf = (card) => (card.childTeen ? [...(card.expertise || []), CHILD_TEEN] : card.expertise);

/**
 * True when the card passes every key of the selection: `type` (lib/filters/
 * therapistTypes), `condition` (the card's `conditions`, withConditions; else its
 * `rawTags`), `expertise`, `approach` (`methods`), `language`, `availability`,
 * `price` (lib/filters/priceBands) and `mode` (`modes`). `qualification` is the older
 * Role / Degree filter, still read from links (any value within Role, any within
 * Degree, both groups when both have one).
 */
export function matchesFilters(card, sel = {}) {
  if (sel[TYPE]?.length && !matchesType(card, sel[TYPE])) return false;
  if (sel.condition?.length && !anyIn(card.conditions || card.rawTags, sel.condition)) return false;
  if (sel.expertise?.length && !anyIn(expertiseOf(card), sel.expertise)) return false;
  // D5.1 (F2): the Expertise pane, Role and Degree (lib/filters/qualifications).
  if (sel[QUALIFICATION]?.length && !matchesQualifications(card, sel[QUALIFICATION])) return false;
  if (sel.approach?.length && !anyIn(card.methods, sel.approach)) return false;
  if (sel.language?.length && !anyIn(card.languages, sel.language)) return false;
  if (sel.availability?.length) {
    const a = card.availability || {};
    if (!sel.availability.some((w) => a[w] === true)) return false;
  }
  if (sel.price?.length && !inPriceBands(card.price, sel.price)) return false;
  if (sel.mode?.length && !anyIn(card.modes, sel.mode)) return false;
  return true;
}
