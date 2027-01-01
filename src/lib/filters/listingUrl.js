/**
 * The therapist listing's URL (story 3.10, Q4; story 4.1, requirement 5).
 *
 * Every applied filter lives in the listing's query string: one multi-value
 * parameter per pane, in the panes' order, each value repeated
 * (`?expertise=anxiety-disorders&expertise=ocd`), then `q` for the search.
 * 31 Dec design: `type` is the therapist type (lib/filters/therapistTypes) and
 * `condition` the Conditions tab. `qualification` (Role and Degree) has no tab any
 * more; its links still read. A `?condition=` value, and `concern` (sent by /lp and
 * a profile's "Can help you with" chips), are read into `conditions`: the listing
 * applies each as the condition it names, else as the matching expertise
 * (listingState urlSelection), else ignores it. `concern` is never written back.
 *
 * Reading is forgiving (EX-11): an unknown parameter (the old `?tab=` and
 * `?preset=` included) or an unknown value is ignored, never an error. With no
 * query string every filter is Any.
 */

import { normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';

export const LISTING_PATH = '/book-malayali-psychologists';

/** The Conditions tab's parameter; read into `conditions` (see the top). */
export const CONDITION_PARAM = 'condition';

/** The parameters, in the order they are written (the sheet's rail order). */
export const LISTING_PARAMS = ['type', 'qualification', CONDITION_PARAM, 'expertise', 'approach', 'language', 'availability', 'price', 'mode'];

/** The search parameter, and the condition a landing or a profile chip sends. */
export const SEARCH_PARAM = 'q';
export const CONCERN_PARAM = 'concern';

/** Longest search kept from a URL (a pasted essay is not a search). */
const MAX_QUERY = 80;
/** Most values kept per pane from a URL. */
const MAX_VALUES = 50;

/**
 * The listing's URL for a selection (and an optional search):
 * { expertise: ['anxiety'], price: ['under-1000'] } →
 * '/book-malayali-psychologists?expertise=anxiety&price=under-1000'.
 * An empty selection with no search is the bare listing URL.
 */
export function listingHref(selection, query = '') {
  return `${LISTING_PATH}${listingSearch(selection, query)}`;
}

/** Only the query string part ('' or '?…') of listingHref. */
export function listingSearch(selection, query = '') {
  const picked = normaliseSelection(selection);
  const params = new URLSearchParams();
  for (const key of LISTING_PARAMS) {
    for (const value of picked[key] || []) params.append(key, value);
  }
  const q = String(query || '').trim();
  if (q) params.set(SEARCH_PARAM, q);
  const out = params.toString();
  return out ? `?${out}` : '';
}

/**
 * The listing's state from a query string (a string, URLSearchParams or a
 * plain object of string | string[]):
 *   → { selection: { expertise?, qualification?, … }, query: string,
 *       concern: string, conditions: string[] }
 * `known` (optional) is { [paneId]: Set|string[] } of the values each pane
 * offers; a value outside it is dropped. Without `known`, every non-empty
 * value is kept (the listing checks them once its options are built).
 * `conditions` holds the `?condition=` values, then `concern`, for the listing to
 * settle (listingState urlSelection).
 */
export function parseListingSearch(search, known = null) {
  const params = toParams(search);
  const selection = {};
  for (const key of LISTING_PARAMS) {
    if (key === CONDITION_PARAM) continue;
    const allowed = known && known[key] ? new Set([...known[key]].map(String)) : null;
    const values = params.getAll(key)
      .map((v) => String(v).trim())
      .filter((v) => v && (!allowed || allowed.has(v)))
      .slice(0, MAX_VALUES);
    if (values.length) selection[key] = values;
  }
  const concern = String(params.get(CONCERN_PARAM) || '').trim().slice(0, MAX_QUERY);
  const legacy = params.getAll(CONDITION_PARAM).map((v) => String(v).trim()).filter(Boolean);
  if (concern) legacy.push(concern);
  const conditions = [...new Set(legacy)].slice(0, MAX_VALUES);
  const query = String(params.get(SEARCH_PARAM) || '').trim().slice(0, MAX_QUERY);
  return { selection: normaliseSelection(selection), query, concern, conditions };
}

function toParams(search) {
  if (!search) return new URLSearchParams();
  if (search instanceof URLSearchParams) return search;
  if (typeof search === 'string') {
    try { return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search); } catch (_) { return new URLSearchParams(); }
  }
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) {
    for (const one of [].concat(v)) if (one != null) params.append(k, String(one));
  }
  return params;
}

/** The words a condition page's slug ends with that are not the concern ("anxiety-treatment" → "anxiety"). */
const CONCERN_SUFFIX = /-(treatment|therapy|therapists?|counsel+ing|counsel+ors?|recovery)$/;
const CONCERN_PREFIX = /^(counsel+ing|therapy|treatment)-for-/;

/** A condition page's slug → the concern it names ("counselling-for-trauma" → "trauma"); '' for none. */
export function concernOfSlug(slug) {
  return String(slug || '').trim().toLowerCase().replace(CONCERN_PREFIX, '').replace(CONCERN_SUFFIX, '');
}

/**
 * The listing with a condition page's concern (/lp/<slug>'s Book links, story
 * 4.1 requirement 10): /book-malayali-psychologists?concern=anxiety. The
 * listing applies it as the concern it names (urlSelection), else
 * ignores it.
 */
export function concernHref(slug) {
  const concern = concernOfSlug(slug);
  if (!concern) return LISTING_PATH;
  return `${LISTING_PATH}?${new URLSearchParams({ [CONCERN_PARAM]: concern })}`;
}
