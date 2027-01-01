/**
 * What a search was for, kept for the visit (1 Jan 2027 design, C14-C16): the filters
 * a search applied live in the listing's URL as they always did; the words it was
 * asked in ("Anxiety") and the heading ("Therapists for anxiety") do not, so they are
 * kept here in memory, by the URL's own query string. A profile and Back finds them
 * again; a reload or a shared link shows the same therapists as the plain list.
 *
 *   rememberSearch(selection, query, { text, title, applied, fits, home })
 *   searchFor(selection, query) → the same, or null
 *     applied   the filters the search itself set
 *     fits      several filters from one sentence: `text` is their names
 *     home      it was asked on Home: ← goes back there
 */

import { listingSearch } from './listingUrl';
import { normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';

const MAX = 30;
const kept = new Map();

export function rememberSearch(selection, query, found) {
  const key = listingSearch(selection, query);
  kept.delete(key);
  if (!found || !key) return;
  kept.set(key, found);
  if (kept.size > MAX) kept.delete(kept.keys().next().value);
}

/** Typed words always read as a search, a shared link's too. */
export function searchFor(selection, query) {
  const found = kept.get(listingSearch(selection, query)) || null;
  const q = String(query || '').trim();
  if (!q) return found;
  return { ...found, text: q, title: `Therapists for “${q}”`, applied: {} };
}

/** The part of `applied` still in `selection`: { same, applied }; `same` when all of it is. */
export function stillApplied(applied, selection) {
  const now = normaliseSelection(selection);
  const out = {};
  let same = true;
  for (const [key, values] of Object.entries(applied || {})) {
    const left = values.filter((v) => (now[key] || []).includes(v));
    if (left.length !== values.length) same = false;
    if (left.length) out[key] = left;
  }
  return { same, applied: out };
}

/** `selection` without what the search set. */
export function withoutSearch(selection, applied) {
  const out = {};
  for (const [key, values] of Object.entries(normaliseSelection(selection))) {
    const left = values.filter((v) => !(applied?.[key] || []).includes(v));
    if (left.length) out[key] = left;
  }
  return out;
}

/** Tests only. */
export const forgetSearches = () => kept.clear();
