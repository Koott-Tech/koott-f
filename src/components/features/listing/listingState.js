/**
 * The therapist listing's filter state (story 4.1): its panes, its chips, how a
 * URL's values are matched to the panes' options, and what an Apply reports.
 * Plain functions, unit-tested in __tests__/listingState.test.js.
 */

import { LISTING_PARAMS, LEGACY_CONDITION_PARAM, SEARCH_PARAM, CONCERN_PARAM } from '@/lib/filters/listingUrl';
import { PRICE_BANDS } from '@/lib/filters/priceBands';
import { CHILD_TEEN, CHILD_TEEN_LABEL } from '@/lib/filters/childTeen';
import {
  AVAILABILITY_OPTIONS, approachOptions, expertiseOptions, languageOptions, modeOptions,
} from '@/lib/filters/therapistFilters';
import { QUALIFICATION, qualificationOptions } from '@/lib/filters/qualifications';

/**
 * The sheet's rail, in order (F5; D5.1): pane id (= URL parameter) and label.
 * F1: the pane with id `expertise` (today's Expertise list) is labelled
 * Concerns, and the old Conditions pane is gone. F2: `qualification` is the
 * new Expertise pane (Role and Degree).
 */
export const PANES = [
  { id: 'expertise', label: 'Concerns' },
  { id: QUALIFICATION, label: 'Expertise' },
  { id: 'approach', label: 'Approaches' },
  { id: 'language', label: 'Languages' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
  { id: 'mode', label: 'Mode' },
];

/** The chip row (frame 10213:7186): Concerns (the pane once called Expertise, D5.1) · Language · Availability · Price. */
export const CHIPS = [
  { id: 'expertise', label: 'Concerns' },
  { id: 'language', label: 'Language' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
];

/** Cards per batch, and the "Load more" step (Q7). */
export const BATCH = 12;

/**
 * The panes with their options, from the cards (lib/therapistCards
 * toListCard) and the /tags vocabularies ({ expertise, method }).
 * Concerns ends with "Child & teen" (F5). Expertise offers only the roles and
 * degrees some therapist has, each option with its group ("Role" / "Degree").
 */
export function buildPanes(cards, vocab = {}) {
  const options = {
    expertise: [...expertiseOptions(vocab.expertise, cards), { value: CHILD_TEEN, label: CHILD_TEEN_LABEL }],
    [QUALIFICATION]: qualificationOptions(cards),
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
 * Old Conditions values (an old `?condition=` link, or a condition page's
 * `?concern=`) as Concerns values (D5.1, F1): each one becomes every concern
 * whose /tags row lists it under `conditions` (koott-b 0048: "anxiety" →
 * "Anxiety disorders"), or the concern it names itself ("ocd", "Addiction").
 * One that matches no concern is dropped (Any).
 */
export function concernsForConditions(conditions, panes, vocab = {}) {
  const rows = Array.isArray(vocab?.expertise) ? vocab.expertise : [];
  const out = [];
  for (const c of conditions || []) {
    const k = key(c);
    if (!k) continue;
    for (const r of rows) {
      if ((r?.conditions || []).some((x) => key(x) === k)) out.push(String(r.value));
    }
    out.push(c);
  }
  return knownSelection({ expertise: out }, panes).expertise || [];
}

/**
 * The URL's selection kept to the panes (EX-11), with the old Conditions
 * values (`conditions`: `?condition=` and `?concern=`, lib/filters/listingUrl)
 * added under Concerns where they name one (concernsForConditions).
 */
export function urlSelection({ selection = {}, conditions = [] } = {}, panes, vocab = {}) {
  const kept = knownSelection(selection, panes);
  const concerns = concernsForConditions(conditions, panes, vocab);
  if (!concerns.length) return kept;
  return { ...kept, expertise: [...new Set([...(kept.expertise || []), ...concerns])] };
}

/** The analytics label for one pane's applied values: "Anxiety, OCD", "Any" when none (≤ 60 characters). */
export function eventValue(selection, paneId, panes) {
  const pane = (panes || []).find((p) => p.id === paneId);
  const labels = (selection?.[paneId] || []).map((v) => pane?.options.find((o) => o.value === v)?.label || v);
  const text = labels.join(', ').replace(/[<>{}]/g, '');
  if (!text) return 'Any';
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
}

/** Every parameter the listing reads, the old `condition` included. */
const READ_PARAMS = [...LISTING_PARAMS, LEGACY_CONDITION_PARAM, SEARCH_PARAM, CONCERN_PARAM];

/** True when a query string carries anything the listing filters on (so the first paint waits for it). */
export function hasListingFilters(search) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  return READ_PARAMS.some((k) => params.getAll(k).some((v) => String(v).trim()));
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
  const names = JSON.stringify(READ_PARAMS);
  return `(function(){try{var p=new URLSearchParams(location.search),n=${names};for(var i=0;i<n.length;i++){var v=p.getAll(n[i]);for(var j=0;j<v.length;j++){if(String(v[j]).trim()){document.documentElement.setAttribute(${JSON.stringify(PENDING_ATTR)},'');return;}}}}catch(e){}})();`;
}
