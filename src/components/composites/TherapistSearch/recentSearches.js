/**
 * "Recent" (C3): the last five things someone opened from the search, in this browser
 * only (searchSuggest RECENT_KEY). Nothing that names a crisis is ever kept.
 *
 *   { kind: 'pick', id, label, pick }      a topic, a type or filters
 *   { kind: 'therapist', id, label, photo, href }
 *   { kind: 'query', id, label }           typed words
 *
 * Entries an earlier version kept ({ kind: 'concern' | 'expert' }) are read as picks.
 */

import { listingSearch } from '@/lib/filters/listingUrl';
import { EXPERTISE_LOOK, FALLBACK_ICON, TYPE_LOOK } from '@/lib/filters/filterLook';
import { appliesCrisis, isCrisis, norm } from './searchSuggest';

const iconIn = (look, value) => look.find((o) => o.value === value)?.icon || FALLBACK_ICON;

const asPick = (applied, name, icon, title) => ({
  kind: 'pick', id: listingSearch(applied), label: name, pick: { applied, name, icon, label: { text: name, title } },
});

/** One stored entry as it is read today, or null (broken, or about a crisis). */
export function readEntry(r) {
  let out = r;
  if (r.kind === 'concern') out = asPick({ expertise: [String(r.id)] }, r.label, iconIn(EXPERTISE_LOOK, r.id), `Therapists for ${String(r.label).toLowerCase()}`);
  if (r.kind === 'expert') out = asPick({ type: [String(r.id)] }, r.label, iconIn(TYPE_LOOK, r.id), r.label);
  if (out.kind === 'pick' && (!out.pick?.applied || !String(out.pick.icon || '').startsWith('/design/'))) return null;
  if (isCrisis(out.label) || appliesCrisis(out.pick?.applied)) return null;
  return out;
}

export const entryOfPick = (pick) => ({ kind: 'pick', id: listingSearch(pick.applied), label: pick.name, pick });
export const entryOfQuery = (text) => ({ kind: 'query', id: norm(text) || text, label: text });
