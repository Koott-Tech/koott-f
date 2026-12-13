/**
 * Which of a therapist's stories this browser has watched (story 3.2,
 * requirement 5). Kept in localStorage only: nothing goes to the server, and
 * another browser starts fresh. Once every story in the set has been seen, the
 * profile ring turns warm grey and stops.
 *
 * Read after hydration (useStoriesSeen, through useSyncExternalStore with a
 * null server snapshot), so the server HTML never depends on it.
 */

import { useCallback, useSyncExternalStore } from 'react';

export const STORAGE_KEY = 'koott_stories_seen';
const EVENT = 'koott:stories-seen';

function readAll() {
  try {
    const v = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** Marks one story (by its url, or index when it has none) seen for `slug`. */
export function markSeen(slug, id) {
  if (!slug || id == null || typeof window === 'undefined') return;
  const all = readAll();
  const list = Array.isArray(all[slug]) ? all[slug] : [];
  const key = String(id);
  if (list.includes(key)) return;
  all[slug] = [...list, key].slice(-50);
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all)); } catch { /* private mode: the ring keeps turning */ }
  window.dispatchEvent(new Event(EVENT));
}

/** True when every id in `ids` is in the slug's seen list. */
export function allSeen(slug, ids) {
  if (!slug || !ids?.length || typeof window === 'undefined') return false;
  const list = readAll()[slug];
  return Array.isArray(list) && ids.every((id) => list.includes(String(id)));
}

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};
const server = () => null;

/** null in the server HTML and while hydrating; then whether all `ids` are seen. */
export function useStoriesSeen(slug, ids) {
  const key = (ids || []).join('\n');
  const read = useCallback(() => allSeen(slug, key ? key.split('\n') : []), [slug, key]);
  return useSyncExternalStore(subscribe, read, server);
}

/** A story's id in the seen list: its url plus its place, so two plays of one file count apart. */
export const storyId = (clip, i) => `${i}:${clip?.url || ''}`;
