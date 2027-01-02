/**
 * The one therapist filter's set-up (D2.6; 31 Dec design, Figma section D
 * 11077:16415): Home, the listing and /online-therapy draw TherapistFilters from it.
 *
 * Panes: one per selection key, which is also the listing's URL parameter
 * (lib/filters/listingUrl), so old links keep working. The sheet's tabs
 * (lib/filters/selection FILTER_TABS) each show one pane, Availability two:
 *   type           Therapist type   one choice: the eight role pages
 *   condition      Conditions       "what a doctor might call it" (/tags condition)
 *   expertise      Expertise        "what everyday life calls it" (/tags expertise, + Child & teen)
 *   approach       Approaches
 *   language       Languages
 *   availability   Availability     one choice: today, tomorrow, this week
 *   mode           Availability     How you meet
 *   price          Price            one range
 *   qualification  (no tab)         the older Role / Degree links; cleared by Clear or a new type
 *
 * An option: { value, label, short?, sub?, icon?, letter?, native?, words?, hidden? }.
 * `label` is the vocabulary's own (the search, the cards and the analytics read it);
 * `short` is what the filters show (optionName). `hidden`: no therapist has it, or
 * another tab offers the same; not listed unless it is already chosen.
 *
 * Plain functions, unit-tested in __tests__/filterConfig.test.js.
 */

import { PRICE_LIMITS, priceBounds, priceLabel, priceRangeOf } from '@/lib/filters/priceBands';
import { CHILD_TEEN, CHILD_TEEN_LABEL } from '@/lib/filters/childTeen';
import {
  AVAILABILITY_OPTIONS, MODE_OPTIONS, approachOptions, conditionOptions, expertiseOptions, languageOptions, withConditions,
} from '@/lib/filters/therapistFilters';
import { QUALIFICATION, qualificationOptions } from '@/lib/filters/qualifications';
import { TYPE, typeOptions } from '@/lib/filters/therapistTypes';
import { FILTER_TABS, tabOf } from '@/lib/filters/selection';
import {
  APPROACH_LOOK, CONDITION_LOOK, EVERYDAY, EXPERTISE_LOOK, FALLBACK_ICON, LANGUAGE_LOOK, MODE_LOOK, NOT_CONDITIONS, dress, optionName,
} from '@/lib/filters/filterLook';
import { countIn, normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';

/** The panes, in order: selection key (= URL parameter) and label. */
export const FILTER_PANES = [
  { id: TYPE, label: 'Therapist type' },
  { id: 'condition', label: 'Conditions', searchable: true },
  { id: 'expertise', label: 'Expertise', searchable: true },
  { id: 'approach', label: 'Approaches' },
  { id: 'language', label: 'Languages' },
  { id: 'availability', label: 'Availability' },
  { id: 'mode', label: 'How you meet' },
  { id: 'price', label: 'Price' },
  { id: QUALIFICATION, label: 'Qualification' },
];

/** The chips after "Filters" and the therapist type (Figma "Filter row" 11071:15669): each opens its menu. */
export const FILTER_CHIPS = [
  { id: 'expertise', label: 'Expertise', keys: ['expertise'] },
  { id: 'language', label: 'Language', keys: ['language'] },
  { id: 'availability', label: 'Availability', keys: ['availability', 'mode'] },
  { id: 'price', label: 'Price', keys: ['price'] },
];

const paneOf = (panes, id) => (panes || []).find((p) => p.id === id) || null;

/** One chosen value's name ("Tamil", "Stress", "₹1,000 – ₹1,499"). */
export function valueName(panes, id, value) {
  const pane = paneOf(panes, id);
  const option = pane?.options.find((o) => String(o.value) === String(value));
  if (option) return optionName(option);
  return id === 'price' ? priceLabel(value) : String(value);
}

/** What is chosen under some keys, in a few letters: "Tamil", "Stress +1", '' for nothing. */
export function chosenText(panes, keys, applied) {
  const sel = normaliseSelection(applied);
  const names = [].concat(keys).flatMap((k) => (sel[k] || []).map((v) => valueName(panes, k, v)));
  if (!names.length) return '';
  return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
}

/** The chips as the row draws them: { id, label, text, on }; `text` is the choice, or the label (D7). */
export function chipsFor(applied, panes) {
  return FILTER_CHIPS.map(({ id, label, keys }) => {
    const chosen = chosenText(panes, keys, applied);
    return { id, label, text: chosen || label, on: Boolean(chosen) };
  });
}

/**
 * The first chip an Apply turned on (to bring into view in the row), or null.
 * `changed` is the keys the Apply changed, `next` the new selection.
 */
export function chipToReveal(changed, next) {
  const on = (k) => (changed || []).includes(k) && countIn(next || {}, k) > 0;
  if (on(TYPE)) return { id: TYPE };
  return FILTER_CHIPS.find((c) => c.keys.some(on)) || null;
}

/** The options to list: not the hidden ones, unless chosen. */
export const shownOptions = (pane, chosen = []) => (pane?.options || [])
  .filter((o) => !o.hidden || chosen.includes(String(o.value)));

/** Options marked `hidden` when no card has the value (none marked before the cards are in, or when no card has any). */
function offered(options, cards, valuesOf) {
  const have = new Set((cards || []).flatMap((c) => valuesOf(c) || []).map((v) => String(v).toLowerCase()));
  if (!options.some((o) => have.has(String(o.value).toLowerCase()))) return options;
  return options.map((o) => (have.has(String(o.value).toLowerCase()) ? o : { ...o, hidden: true }));
}

/** The Conditions tab's vocabulary: /tags `condition`; without it, the conditions the Expertise rows stand for. */
function conditionRows(v) {
  if (Array.isArray(v.condition) && v.condition.length) return v.condition;
  const values = new Set((Array.isArray(v.expertise) ? v.expertise : []).flatMap((r) => r?.conditions || []));
  return [...values].map((value, i) => ({ value, sortOrder: i }));
}

/**
 * The panes with their options, from the cards (lib/therapistCards toListCard)
 * and the /tags vocabularies ({ condition, expertise, method }).
 */
export function buildFilterPanes(cards, vocab = {}) {
  const v = vocab || {};
  const list = withConditions(cards, v);
  const rows = Array.isArray(v.expertise) ? v.expertise : [];
  const wordsOf = new Map(rows.map((r) => [String(r?.value), (r?.conditions || []).map((c) => String(c).replace(/[-_]+/g, ' '))]));

  const keywordsOf = new Map(rows.map((r) => [String(r?.value), r?.keywords || []]));

  const conditions = offered(
    dress(conditionOptions(conditionRows(v), []).filter((o) => !NOT_CONDITIONS.has(o.value)), CONDITION_LOOK, { fallbackIcon: FALLBACK_ICON }),
    list,
    (c) => c.conditions,
  );
  // An expertise that is a condition by another name ("Anxiety disorders") is offered once, under Conditions.
  const offeredConditions = new Set(conditions.filter((o) => !o.hidden).map((o) => o.value));
  const inConditions = (value) => {
    if (EVERYDAY.has(value)) return false;
    const own = rows.find((r) => String(r?.value) === value)?.conditions || [value];
    return own.length > 0 && own.every((c) => offeredConditions.has(String(c)));
  };
  const expertise = offered(
    dress([...expertiseOptions(v.expertise, cards), { value: CHILD_TEEN, label: CHILD_TEEN_LABEL }], EXPERTISE_LOOK, { fallbackIcon: FALLBACK_ICON }),
    list,
    (c) => [...(c.expertise || []), ...(c.childTeen ? [CHILD_TEEN] : [])],
  ).map((o) => ({
    ...o,
    ...(wordsOf.get(o.value)?.length ? { words: wordsOf.get(o.value) } : {}),
    ...(keywordsOf.get(o.value)?.length ? { keywords: keywordsOf.get(o.value), covers: rows.find((r) => String(r?.value) === o.value).conditions || [] } : {}),
    ...(inConditions(o.value) ? { hidden: true } : {}),
  }));
  // The sub-concerns of an expertise that is offered as a condition find that condition.
  expertise.filter((o) => o.keywords && inConditions(o.value)).forEach((o) => {
    const main = conditions.find((c) => c.value === String(o.covers[0]));
    if (main) main.keywords = [...(main.keywords || []), ...o.keywords];
  });

  const modes = new Set(list.flatMap((c) => c.modes || []).map(String));
  const options = {
    [TYPE]: typeOptions(cards),
    condition: conditions,
    expertise,
    approach: offered(dress(approachOptions(v.method, cards), APPROACH_LOOK), list, (c) => c.methods),
    language: dress(languageOptions(cards), LANGUAGE_LOOK),
    availability: AVAILABILITY_OPTIONS,
    mode: dress(modes.size ? MODE_OPTIONS.filter((m) => modes.has(m.value)) : MODE_OPTIONS, MODE_LOOK),
    price: PRICE_LIMITS,
    [QUALIFICATION]: qualificationOptions(cards),
  };
  const extra = { price: { bounds: priceBounds(cards), accepts: (value) => Boolean(priceRangeOf(value)) } };
  return FILTER_PANES.map((p) => ({ ...p, ...extra[p.id], options: options[p.id] }));
}

/** The sheet's tabs with their panes: [{ id, label, panes }]. Panes with no tab of their own are left out. */
export function tabsOf(panes) {
  return FILTER_TABS
    .map(({ id, label, keys }) => ({ id, label, keys, panes: keys.filter((k) => k !== QUALIFICATION).map((k) => paneOf(panes, k)).filter(Boolean) }))
    .filter((t) => t.panes.length);
}

export { optionName, tabOf };

/** The analytics label for one pane's applied values: "Anxiety, OCD", "Any" when none (≤ 60 characters). */
export function eventValue(selection, paneId, panes) {
  const pane = paneOf(panes, paneId);
  const nameOf = (val) => pane?.options.find((o) => o.value === val)?.label || (paneId === 'price' ? priceLabel(val) : val);
  const text = (selection?.[paneId] || []).map(nameOf).join(', ').replace(/[<>{}]/g, '');
  if (!text) return 'Any';
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
}
