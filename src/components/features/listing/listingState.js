/**
 * The therapist listing's filter state (story 4.1): its panes, its chips, how a
 * URL's values are matched to the panes' options, and what an Apply reports.
 * Plain functions, unit-tested in __tests__/listingState.test.js.
 */

import { LISTING_PARAMS, SEARCH_PARAM, CONCERN_PARAM } from '@/lib/filters/listingUrl';
import { PRICE_BANDS } from '@/lib/filters/priceBands';
import { CHILD_TEEN, CHILD_TEEN_LABEL } from '@/lib/filters/childTeen';
import {
  AVAILABILITY_OPTIONS, approachOptions, conditionOptions, expertiseOptions, languageOptions, modeOptions,
} from '@/lib/filters/therapistFilters';

/** The sheet's rail, in order (F5): pane id (= URL parameter) and label. */
export const PANES = [
  { id: 'condition', label: 'Conditions' },
  { id: 'expertise', label: 'Expertise' },
  { id: 'approach', label: 'Approaches' },
  { id: 'language', label: 'Languages' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
  { id: 'mode', label: 'Mode' },
];

/** The chip row (frame 10213:7186): Expertise · Language · Availability · Price. */
export const CHIPS = [
  { id: 'expertise', label: 'Expertise' },
  { id: 'language', label: 'Language' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
];

/** Cards per batch, and the "Load more" step (Q7). */
export const BATCH = 12;

/**
 * The panes with their options, from the cards (lib/therapistCards
 * toListCard) and the /tags vocabularies ({ condition, expertise, method }).
 * Expertise ends with "Child & teen" (F5).
 */
export function buildPanes(cards, vocab = {}) {
  const options = {
    condition: conditionOptions(vocab.condition, cards),
    expertise: [...expertiseOptions(vocab.expertise, cards), { value: CHILD_TEEN, label: CHILD_TEEN_LABEL }],
    approach: approachOptions(vocab.method, cards),
    language: languageOptions(cards),
    availability: AVAILABILITY_OPTIONS,
    price: PRICE_BANDS.map(({ value, label }) => ({ value, label })),
    mode: modeOptions(cards),
  };
  return PANES.map((p) => ({ ...p, options: options[p.id] }));
}

const key = (v) => String(v || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');

/**
 * A selection (from the URL) kept to what the panes offer: each value is
 * matched to an option by its value or its label, in any case, with spaces,
 * hyphens and underscores alike ("Anxiety", "anxiety"); anything else is
 * dropped (EX-11: an unknown value is Any).
 */
export function knownSelection(selection, panes) {
  const out = {};
  for (const pane of panes || []) {
    const wanted = selection?.[pane.id];
    if (!wanted?.length) continue;
    const byKey = new Map();
    for (const o of pane.options || []) {
      byKey.set(key(o.value), String(o.value));
      if (!byKey.has(key(o.label))) byKey.set(key(o.label), String(o.value));
    }
    const picked = [...new Set(wanted.map((v) => byKey.get(key(v))).filter(Boolean))];
    if (picked.length) out[pane.id] = picked;
  }
  return out;
}

/**
 * The URL's selection kept to the panes, with a condition page's `concern`
 * (story 4.1, requirement 10): under Conditions when it names one (the URL
 * parser already put it there), else under Expertise when it names an
 * Expertise option, else dropped (Any).
 */
export function urlSelection({ selection = {}, concern = '' } = {}, panes) {
  const kept = knownSelection(selection, panes);
  if (!concern) return kept;
  const asCondition = knownSelection({ condition: [concern] }, panes).condition;
  if (asCondition) return kept;
  const asExpertise = knownSelection({ expertise: [concern] }, panes).expertise;
  if (!asExpertise) return kept;
  return { ...kept, expertise: [...new Set([...(kept.expertise || []), ...asExpertise])] };
}

/** The analytics label for one pane's applied values: "Anxiety, OCD", "Any" when none (≤ 60 characters). */
export function eventValue(selection, paneId, panes) {
  const pane = (panes || []).find((p) => p.id === paneId);
  const labels = (selection?.[paneId] || []).map((v) => pane?.options.find((o) => o.value === v)?.label || v);
  const text = labels.join(', ').replace(/[<>{}]/g, '');
  if (!text) return 'Any';
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
}

/** True when a query string carries anything the listing filters on (so the first paint waits for it). */
export function hasListingFilters(search) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  return [...LISTING_PARAMS, SEARCH_PARAM, CONCERN_PARAM].some((k) => params.getAll(k).some((v) => String(v).trim()));
}

/** The <html> attribute the page's inline script sets while a filtered URL waits for the browser. */
export const PENDING_ATTR = 'data-listing-pending';

/**
 * The inline script (src/app/book-malayali-psychologists/page.js) that marks
 * <html> before the first paint when the URL carries filters: the server
 * HTML is the unfiltered list (AD-5), so until the browser has applied the
 * URL the grid shows skeletons, never the wrong list.
 */
export function pendingScript() {
  const names = JSON.stringify([...LISTING_PARAMS, SEARCH_PARAM, CONCERN_PARAM]);
  return `(function(){try{var p=new URLSearchParams(location.search),n=${names};for(var i=0;i<n.length;i++){var v=p.getAll(n[i]);for(var j=0;j<v.length;j++){if(String(v[j]).trim()){document.documentElement.setAttribute(${JSON.stringify(PENDING_ATTR)},'');return;}}}}catch(e){}})();`;
}
