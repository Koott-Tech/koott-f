'use client';

import { useEffect, useSyncExternalStore } from 'react';

// How often a person lands on the same filters of a list page, kept in this
// browser only (localStorage), so the filter panel can suggest saving them as
// a view. One "use" is the filters staying put for USE_SETTLE_MS; the same
// filters count again only after USE_GAP_MS, so clicking around doesn't add up.

/** Uses of the same filters before the panel suggests saving them. */
export const NUDGE_AFTER = 5;
export const USE_SETTLE_MS = 3000;
export const USE_GAP_MS = 30 * 60 * 1000;
const KEY = (page) => `koott.admin.viewUse.${page}`;
// Keys that are not "which list": typing, sorting and the open drawer.
const IGNORED = new Set(['search', 'q', 'sort', 'order']);

const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function read(page) {
  if (typeof window === 'undefined') return { uses: {}, dismissed: [] };
  try {
    const data = JSON.parse(window.localStorage.getItem(KEY(page)) || '{}');
    return { uses: data.uses || {}, dismissed: data.dismissed || [] };
  } catch {
    return { uses: {}, dismissed: [] };
  }
}

function write(page, data) {
  try {
    window.localStorage.setItem(KEY(page), JSON.stringify(data));
  } catch {
    // Private mode or full storage: no nudges, nothing breaks.
  }
  emit();
}

/** The filters that name a list, as a stable string; '' for the page's default list. */
export function usageSignature(params) {
  const entries = Object.entries(params || {})
    .filter(([k, v]) => !IGNORED.has(k) && v !== '' && v != null && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => [k, Array.isArray(v) ? [...v].sort().join(',') : String(v)])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return entries.length ? JSON.stringify(entries) : '';
}

/** Count one use of `signature` on `page` (at most once per USE_GAP_MS). */
export function recordUse(page, signature, now = Date.now()) {
  if (!page || !signature) return;
  const data = read(page);
  const hit = data.uses[signature];
  if (hit && now - hit.last < USE_GAP_MS) return;
  data.uses[signature] = { n: (hit?.n || 0) + 1, last: now };
  write(page, data);
}

/** "Not now": don't suggest these filters again. */
export function dismissNudge(page, signature) {
  const data = read(page);
  if (!data.dismissed.includes(signature)) data.dismissed.push(signature);
  write(page, data);
}

/** Uses of `signature` so far, and whether it was dismissed. */
export function usageOf(page, signature) {
  const data = read(page);
  return { uses: data.uses[signature]?.n || 0, dismissed: data.dismissed.includes(signature) };
}

/** Forget everything (tests). */
export function clearViewUsage(page) {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEY(page));
  emit();
}

/**
 * useTrackViewUse(page, params): counts a use once the filters have stayed
 * the same for USE_SETTLE_MS. Mount it once per page (FilterPanel does).
 */
export function useTrackViewUse(page, params) {
  const signature = usageSignature(params);
  useEffect(() => {
    if (!page || !signature) return undefined;
    const t = setTimeout(() => recordUse(page, signature), USE_SETTLE_MS);
    return () => clearTimeout(t);
  }, [page, signature]);
}

/**
 * useViewNudge(page, params, isSaved): true when these filters were used
 * NUDGE_AFTER times or more, aren't saved as a view and weren't dismissed.
 * Returns { show, uses, dismiss }.
 */
export function useViewNudge(page, params, isSaved) {
  const signature = usageSignature(params);
  const snapshot = useSyncExternalStore(
    subscribe,
    () => (page && signature ? JSON.stringify(usageOf(page, signature)) : ''),
    () => '',
  );
  const { uses = 0, dismissed = false } = snapshot ? JSON.parse(snapshot) : {};
  return {
    show: !!signature && !isSaved && !dismissed && uses >= NUDGE_AFTER,
    uses,
    dismiss: () => dismissNudge(page, signature),
  };
}
