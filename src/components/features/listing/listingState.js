/**
 * The therapist listing's filter state (story 4.1): how a URL's values are
 * matched to the panes' options (the panes and chips themselves are the shared
 * TherapistFilters', D2.6).
 * Plain functions, unit-tested in __tests__/listingState.test.js.
 */

import { LISTING_PARAMS, SEARCH_PARAM, CONCERN_PARAM } from '@/lib/filters/listingUrl';
import { settleSelection } from '@/lib/filters/selection';

/* The panes, the chips, the pane builder and the analytics label are the one
   therapist filter's (D2.6), shared with Home: composites/TherapistFilters. */
export {
  FILTER_PANES as PANES, FILTER_CHIPS as CHIPS, buildFilterPanes as buildPanes, eventValue,
} from '@/components/composites/TherapistFilters/filterConfig';

/** Cards per batch, and the "Load more" step (Q7). */
export const BATCH = 12;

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
    // A pane may also take values it does not list (a price range from the slider).
    const picked = [...new Set(wanted.map((v) => byKey.get(key(v)) || (pane.accepts?.(v) ? String(v) : null)).filter(Boolean))];
    if (picked.length) out[pane.id] = picked;
  }
  return out;
}

/**
 * Conditions a link names (`?condition=`, a condition page's `?concern=`) as Expertise
 * values: each one becomes every expertise whose /tags row lists it under `conditions`
 * (koott-b 0048: "stress" → "Stress management"), or the expertise it names itself.
 * One that matches none is dropped (Any).
 */
export function expertiseForConditions(conditions, panes, vocab = {}) {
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
 * The URL's selection kept to the panes (EX-11). Each of its `conditions` is the
 * condition it names when the Conditions tab has it, else the matching expertise.
 * An older role link becomes the therapist type (lib/filters/selection settleSelection).
 */
export function urlSelection({ selection = {}, conditions = [] } = {}, panes, vocab = {}) {
  const kept = knownSelection(selection, panes);
  const own = knownSelection({ condition: conditions }, panes).condition || [];
  const others = conditions.filter((c) => !knownSelection({ condition: [c] }, panes).condition);
  const expertise = expertiseForConditions(others, panes, vocab);
  // Several at once find anyone with any of them, so they stay under one filter.
  if (expertise.length) {
    return settleSelection({ ...kept, expertise: [...(kept.expertise || []), ...expertiseForConditions(conditions, panes, vocab)] });
  }
  return settleSelection({ ...kept, condition: [...(kept.condition || []), ...own] });
}

/** Every parameter the listing reads. */
const READ_PARAMS = [...LISTING_PARAMS, SEARCH_PARAM, CONCERN_PARAM];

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
