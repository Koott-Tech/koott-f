'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/backendApi';

// Home's numbers, kept briefly per period: /api/admin/* allows 100 requests
// per 15 minutes per person across every admin page, so switching presets
// back and forth (or coming back to Home) within this window reuses the answer.
export const METRICS_CACHE_MS = 60_000;
const cache = new Map(); // "from|to" → { at, promise }

const keyOf = ({ from, to } = {}) => `${from || ''}|${to || ''}`;

/** Forget cached metrics: one period ({ from, to }), or all. */
export function clearMetricsCache(range) {
  if (range == null) cache.clear();
  else cache.delete(keyOf(range));
}

/**
 * GET /admin/metrics for { from, to }, cached 60 s. `force` skips the cache.
 * Resolves the answer's data; a failure (including success: false) rejects
 * and is not cached.
 */
export function loadMetrics(range, { force = false, now = Date.now } = {}) {
  const key = keyOf(range);
  const hit = cache.get(key);
  if (!force && hit && now() - hit.at < METRICS_CACHE_MS) return hit.promise;
  const promise = adminApi.getMetrics(range).then((res) => {
    if (!res || res.success === false || !res.data) throw new Error(res?.message || 'Couldn’t load the numbers.');
    return res.data;
  });
  cache.set(key, { at: now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

/**
 * useMetrics({ from, to }): Home's KPIs, funnel and utilisation.
 * Returns { data, error, isLoading, reload }.
 * - One request per period per 60 s; no polling, no retries.
 * - data belongs to the current period only: while a new period loads it is
 *   null (the cards show skeletons), never the last period's numbers.
 * - reload() asks again past the cache (the error state's Retry).
 */
export default function useMetrics({ from, to } = {}) {
  const key = keyOf({ from, to });
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  // The attempt the last request was made with: only a change (Retry) skips the cache.
  const lastAttempt = useRef(attempt);

  useEffect(() => {
    let alive = true;
    const force = attempt !== lastAttempt.current;
    lastAttempt.current = attempt;
    loadMetrics({ from, to }, { force }).then(
      (data) => alive && setState({ key, data, error: null }),
      (error) => alive && setState({ key, data: null, error }),
    );
    return () => {
      alive = false;
    };
    // from and to are what key is made of.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const reload = useCallback(() => {
    setState({ key: null, data: null, error: null });
    setAttempt((n) => n + 1);
  }, []);

  const current = state.key === key;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    isLoading: !current,
    reload,
  };
}
