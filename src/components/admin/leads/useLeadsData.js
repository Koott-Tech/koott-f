'use client';

import { useCallback, useEffect, useInsertionEffect, useRef, useState } from 'react';
import { stableKey } from '@/components/admin/kit';
import { leadsApi as leadApi } from '@/lib/backendApi';
import { leadsApi } from '@/lib/staffApi';

// GET /api/leads shares the admin rate limit (100 requests / 15 min /
// person) with every admin page, so answers are kept briefly: switching
// views or filters back and forth within this window costs nothing. No
// polling (the old page polled every minute).
const CACHE_MS = 30_000;
const cache = new Map(); // stableKey(query) → { at, promise }
const byId = new Map(); // lead id → { at, promise } (findLeadById)

/** Forget cached lead lists and single leads (after any change to a lead). */
export function clearLeadsCache() {
  cache.clear();
  byId.clear();
}

/** leadsApi.list(query), cached for 30 s per query. Failures aren't cached. */
export function loadLeads(query = {}, { force = false } = {}) {
  const key = stableKey(query);
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = leadsApi.list(query);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

/** { leads, counts } from a list answer, safely. */
export function readLeads(res) {
  return {
    leads: Array.isArray(res?.leads) ? res.leads : [],
    counts: res?.counts && typeof res.counts === 'object' ? res.counts : null,
  };
}

/**
 * The table's fetchPage for useInfiniteList: one page of GET /api/leads
 * (?page=&limit=). The server sends no filtered total, so `total` is null
 * and the table keeps loading while pages come back full. onCounts(counts)
 * gets the all-leads totals by stage and source.
 */
export function makeFetchLeadPage(onCounts) {
  return async ({ page, limit, params }) => {
    const res = await loadLeads({ ...params, page, limit });
    const { leads, counts } = readLeads(res);
    if (counts) onCounts?.(counts);
    return { rows: leads, total: null };
  };
}

/**
 * useLeadBoard({ query, enabled }): the board's leads, one request per
 * query (the server's newest 1,000 that match; no paging, as the old
 * pipeline). Returns { leads, counts, isLoading, error, reload, setLeads }.
 * A response for a query that has since changed is dropped.
 */
export function useLeadBoard({ query, enabled = true, onCounts }) {
  const key = stableKey(query);
  const latest = useRef({ query, onCounts });
  useInsertionEffect(() => {
    latest.current = { query, onCounts };
  });
  const [state, setState] = useState({ leads: [], isLoading: false, error: null, key: null });
  const [tick, setTick] = useState(0);
  const forced = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    const force = forced.current;
    forced.current = false;
    setState((s) => ({ ...s, leads: s.key === key ? s.leads : [], isLoading: true, error: null }));
    loadLeads(latest.current.query, { force })
      .then((res) => {
        if (!live) return;
        const { leads, counts } = readLeads(res);
        if (counts) latest.current.onCounts?.(counts);
        setState({ leads, isLoading: false, error: null, key, loadedAt: Date.now() });
      })
      .catch((error) => {
        if (!live) return;
        setState((s) => ({ ...s, isLoading: false, error }));
      });
    return () => {
      live = false;
    };
  }, [key, enabled, tick]);

  const reload = useCallback(() => {
    forced.current = true;
    setTick((n) => n + 1);
  }, []);
  const setLeads = useCallback((updater) => {
    setState((s) => ({ ...s, leads: typeof updater === 'function' ? updater(s.leads) : updater }));
  }, []);

  return { leads: state.leads, isLoading: state.isLoading, error: state.error, loadedAt: state.loadedAt ?? null, reload, setLeads };
}

/**
 * One lead by id, for a drawer opened by link (?lead= / ?open=) when the
 * lead isn't in the list on screen: GET /api/leads/:id (no retries; the
 * answer is kept 30 s, so the list loading meanwhile doesn't ask twice).
 * Resolves to the lead, or null when there is no such lead (404, or 400 for
 * an id that isn't a UUID). Other failures throw and aren't kept (the
 * drawer offers Retry).
 */
export function findLeadById(id) {
  const key = String(id);
  const hit = byId.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = leadApi.get(key).then(
    (res) => res?.data?.lead ?? null,
    (err) => {
      if (err?.status === 404 || err?.status === 400) return null;
      throw err;
    },
  );
  byId.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (byId.get(key)?.promise === promise) byId.delete(key);
  });
  return promise;
}
