'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  DEFAULT_RANGE,
  mergeRangeIntoSearch,
  normalizeRange,
  parseRange,
  rangeKey,
  readStoredRange,
  storeRange,
} from './analyticsRange';

/**
 * useAnalyticsRange() → { sel, ready, setSel(patch | prev => patch), query }
 *
 * The analytics pages' date range, comparison and data environment, kept in
 * the URL (see analyticsRange.js for the parameters):
 * - On load the URL wins; with none, the session's last choice (sessionStorage),
 *   else the default (last 30 days vs the previous period, production). The
 *   choice is then written into the URL, so the address can be shared.
 * - setSel writes the URL with history.replaceState (no navigation, no server
 *   request) and remembers the choice for the session.
 * - Back / forward or a link that changes the query is followed.
 * - ready: false until the remembered choice has been read (after mount), so
 *   no request goes out for a range that is about to change.
 * - query: the range as a query string, for links to other analytics pages.
 *
 * useSearchParams: the page needs a <Suspense> boundary above it.
 */
export default function useAnalyticsRange() {
  const searchParams = useSearchParams();
  // The first render matches the server's (URL or default); storage is read
  // after mount.
  const [sel, setState] = useState(() => parseRange(searchParams) || { ...DEFAULT_RANGE });
  const [ready, setReady] = useState(false);
  const selRef = useRef(sel);

  const commit = useCallback((next) => {
    const s = normalizeRange(next);
    selRef.current = s;
    setState(s);
    storeRange(s);
    if (typeof window !== 'undefined') {
      const search = mergeRangeIntoSearch(window.location.search, s);
      const url = `${window.location.pathname}?${search}${window.location.hash}`;
      if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
        // null state, as Next's docs show: Next keeps its own router state.
        window.history.replaceState(null, '', url);
      }
    }
  }, []);

  // Mount, then every URL change: the live URL is the truth (useSearchParams
  // can lag our own writes by a transition). With no range in it, use the
  // session's last choice.
  useEffect(() => {
    const live = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : searchParams;
    const fromUrl = parseRange(live);
    const next = fromUrl || readStoredRange() || selRef.current;
    if (!fromUrl || rangeKey(next) !== rangeKey(selRef.current)) commit(next);
    else storeRange(next);
    setReady(true);
  }, [searchParams, commit]);

  const setSel = useCallback(
    (patch) => {
      const prev = selRef.current;
      const p = typeof patch === 'function' ? patch(prev) : patch;
      commit({ ...prev, ...p });
    },
    [commit],
  );

  return { sel, ready, setSel, query: mergeRangeIntoSearch('', sel) };
}
