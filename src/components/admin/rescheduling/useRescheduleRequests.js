'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi } from '@/lib/backendApi';
import { toRow } from './rescheduleFormat';

// GET /admin/reschedule-requests shares the admin rate limit (100 requests /
// 15 min / person) with every admin page: answers are kept 30 s per status,
// so switching the filter back and forth costs nothing. No polling (the old
// page asked again every 30 s). Failures aren't kept.
const CACHE_MS = 30_000;
const cache = new Map(); // status ('' = all) → { at, promise }

/** Forget every cached list (after approving or declining). */
export function clearRescheduleCache() {
  cache.clear();
}

/** The requests for a status ('' for all), cached 30 s. Resolves to raw requests. */
export function loadRequests(status = '', { force = false } = {}) {
  const key = status || '';
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = adminApi.getRescheduleRequests(key || undefined).then((res) => {
    if (!res?.success) throw new Error(res?.message || 'Failed to fetch reschedule requests');
    return Array.isArray(res.data) ? res.data : [];
  });
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

/**
 * One request by notification id, for a drawer opened by link (?request= /
 * ?open=) when the filtered list doesn't hold it: looked up in the full list
 * (cached). Resolves to a row or null.
 */
export async function findRequest(id) {
  const all = await loadRequests('');
  const hit = all.find((r) => String(r.id) === String(id));
  return hit ? toRow(hit) : null;
}

/**
 * useRescheduleRequests(status): the list for the status filter ('' = all).
 * Returns { rows, isLoading, error, reload() }; rows are toRow() rows,
 * newest first as the server sends them. reload() asks again past the cache.
 */
export default function useRescheduleRequests(status = '') {
  const [state, setState] = useState({ key: null, raw: null, error: null, loading: true });
  const [tick, setTick] = useState({ n: 0, force: false });

  useEffect(() => {
    let live = true;
    loadRequests(status, { force: tick.force })
      .then((raw) => live && setState({ key: status, raw, error: null, loading: false }))
      .catch((error) => live && setState((s) => ({ ...s, error, errorKey: status, loading: false })));
    return () => {
      live = false;
    };
  }, [status, tick]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setTick((t) => ({ n: t.n + 1, force: true }));
  }, []);
  // A status whose answer hasn't come yet shows as loading (no stale rows).
  const current = state.key === status ? state.raw : null;
  const rows = useMemo(() => (current ? current.map((r) => toRow(r)) : []), [current]);
  const error = state.error && state.errorKey === status ? state.error : null;
  const isLoading = state.loading || (current == null && !error);

  return { rows, isLoading, error, reload, hasLoaded: current != null };
}
