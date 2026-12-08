'use client';

import { useCallback, useEffect, useInsertionEffect, useRef, useState } from 'react';

/**
 * useInfiniteList({ fetchPage, pageSize = 50, params, getRowId, enabled = true })
 *
 * Loads page 1 of a paged list, appends the next page on loadMore(), and
 * starts again from page 1 whenever `params` changes (compared by value, so a
 * new object with the same filters does nothing). Debounce typed filters
 * before they reach `params` (see useDebouncedValue). No polling.
 *
 *   fetchPage({ page, limit, params, signal }) → { rows, total? }
 *
 * `page` counts from 1. readPage() turns the admin API's usual
 * `{ data: { users, pagination: { total } } }` into { rows, total }.
 * Without `total`, hasMore stays true while a page comes back full.
 *
 * Returns { rows, total, isLoading, isLoadingMore, error, hasMore, loadMore,
 * reload, setRows, setTotal, loadedAt }.
 * - loadedAt: when page 1 last arrived (ms), for "Updated 5 min ago" (UpdatedAgo).
 * - isLoading: page 1 is on its way (rows are [] after a params change;
 *   reload() keeps the current rows on screen until page 1 replaces them).
 * - A response for params that have since changed, or from before a reload,
 *   is dropped, and the earlier request's `signal` is aborted.
 * - setRows(updater) edits rows in place (optimistic inline edits).
 * - Rows that arrive again on a later page (the list shifted while paging)
 *   are dropped by getRowId (default row.id).
 *
 *   const filters = useMemo(() => ({ status, q: debouncedQ }), [status, debouncedQ]);
 *   const list = useInfiniteList({
 *     params: filters,
 *     fetchPage: ({ page, limit, params }) =>
 *       adminApi.getUsers({ ...params, page, limit }).then((res) => readPage(res, 'users')),
 *   });
 */
export default function useInfiniteList({
  fetchPage,
  pageSize = 50,
  params,
  getRowId = defaultRowId,
  enabled = true,
} = {}) {
  const paramsKey = stableKey(params);
  const latest = useRef({ fetchPage, params, getRowId });
  useInsertionEffect(() => {
    latest.current = { fetchPage, params, getRowId };
  });

  const [state, setState] = useState(INITIAL);
  const [reloadTick, setReloadTick] = useState(0);
  // Bumped for every fresh start; a response whose generation is old is dropped.
  const gen = useRef(0);
  const meta = useRef({ page: 0, busy: false, hasMore: false, controller: null });
  const lastKey = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const myGen = ++gen.current;
    const keepRows = lastKey.current === paramsKey;
    lastKey.current = paramsKey;
    meta.current.controller?.abort();
    const controller = new AbortController();
    meta.current = { page: 0, busy: true, hasMore: false, controller };
    setState((s) => ({
      ...(keepRows ? s : INITIAL),
      isLoading: true,
      isLoadingMore: false,
      error: null,
    }));

    (async () => {
      try {
        const { rows, total } = await callFetch(latest.current, 1, pageSize, controller.signal);
        if (myGen !== gen.current) return;
        const hasMore = computeHasMore(rows.length, rows.length, total, pageSize);
        meta.current = { page: 1, busy: false, hasMore, controller: null };
        setState({ rows, total, isLoading: false, isLoadingMore: false, error: null, hasMore, loadedAt: Date.now() });
      } catch (error) {
        if (myGen !== gen.current) return;
        meta.current = { ...meta.current, busy: false, hasMore: false, controller: null };
        setState((s) => ({ ...s, isLoading: false, error, hasMore: false }));
      }
    })();

    return () => {
      controller.abort();
    };
  }, [paramsKey, pageSize, enabled, reloadTick]);

  const loadMore = useCallback(async () => {
    const m = meta.current;
    if (m.busy || !m.hasMore) return;
    const myGen = gen.current;
    const page = m.page + 1;
    const controller = new AbortController();
    meta.current = { ...m, busy: true, controller };
    setState((s) => ({ ...s, isLoadingMore: true, error: null }));
    try {
      const { rows: more, total } = await callFetch(latest.current, page, pageSize, controller.signal);
      if (myGen !== gen.current) return;
      setState((s) => {
        const idOf = latest.current.getRowId;
        const seen = new Set(s.rows.map(idOf));
        const rows = s.rows.concat(more.filter((r) => !seen.has(idOf(r))));
        const nextTotal = total ?? s.total;
        const hasMore = computeHasMore(rows.length, more.length, nextTotal, pageSize);
        meta.current = { page, busy: false, hasMore, controller: null };
        return { ...s, rows, total: nextTotal, isLoadingMore: false, hasMore };
      });
    } catch (error) {
      if (myGen !== gen.current) return;
      // hasMore stays true, so loadMore() can try the same page again.
      meta.current = { ...meta.current, busy: false, controller: null };
      setState((s) => ({ ...s, isLoadingMore: false, error }));
    }
  }, [pageSize]);

  const reload = useCallback(() => setReloadTick((n) => n + 1), []);

  const setRows = useCallback((updater) => {
    setState((s) => ({ ...s, rows: typeof updater === 'function' ? updater(s.rows) : updater }));
  }, []);

  const setTotal = useCallback((updater) => {
    setState((s) => ({ ...s, total: typeof updater === 'function' ? updater(s.total) : updater }));
  }, []);

  return { ...state, loadMore, reload, setRows, setTotal };
}

const INITIAL = Object.freeze({
  rows: [],
  total: null,
  isLoading: false,
  isLoadingMore: false,
  error: null,
  hasMore: false,
  loadedAt: null,
});

function defaultRowId(row) {
  return row?.id;
}

async function callFetch({ fetchPage, params }, page, limit, signal) {
  const res = await fetchPage({ page, limit, params, signal });
  const rows = Array.isArray(res?.rows) ? res.rows : [];
  const total = Number.isFinite(res?.total) ? res.total : null;
  return { rows, total };
}

function computeHasMore(loaded, lastPageSize, total, pageSize) {
  if (total != null) return loaded < total && lastPageSize > 0;
  return lastPageSize >= pageSize;
}

/** Same value → same key, whatever the key order. */
export function stableKey(value) {
  return JSON.stringify(value ?? null, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v,
  );
}

/**
 * An admin list response → { rows, total }. Reads `data[rowsKey]` (or
 * `data.rows` / `data.items` / an array `data`) and the total from
 * `data.pagination.total` or `data.total`.
 */
export function readPage(res, rowsKey) {
  const data = res?.data ?? res;
  const rows =
    (rowsKey && data?.[rowsKey]) || data?.rows || data?.items || (Array.isArray(data) ? data : []);
  const total = Number(data?.pagination?.total ?? data?.total);
  return { rows: Array.isArray(rows) ? rows : [], total: Number.isFinite(total) ? total : null };
}

/** `value`, updated only once it has held still for `ms`. For typed filters. */
export function useDebouncedValue(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}
