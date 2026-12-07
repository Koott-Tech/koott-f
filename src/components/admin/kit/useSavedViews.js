'use client';

import { useCallback, useEffect, useInsertionEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/backendApi';

const CACHE_MS = 60_000;
// page → { data, at, promise }. Shared by every useSavedViews on the page
// (the panel and its phone drawer), so one GET serves both.
const cache = new Map();

/** Forget cached views (tests, sign-out). */
export function clearSavedViewsCache(page) {
  if (page) cache.delete(page);
  else cache.clear();
}

function load(page, force) {
  const hit = cache.get(page);
  if (!force && hit?.data && Date.now() - hit.at < CACHE_MS) return Promise.resolve(hit.data);
  if (!force && hit?.promise) return hit.promise;
  const promise = adminApi
    .listViews(page)
    .then((res) => {
      if (res && res.success === false) throw new Error(res.message || 'Couldn’t load saved views.');
      const d = res?.data ?? {};
      const data = { shared: d.shared ?? [], mine: d.mine ?? [], setupNeeded: !!d.setupNeeded };
      cache.set(page, { data, at: Date.now() });
      return data;
    })
    .catch((err) => {
      cache.delete(page);
      throw err;
    });
  cache.set(page, { ...hit, promise });
  return promise;
}

function remember(page, patch) {
  const hit = cache.get(page);
  if (hit?.data) cache.set(page, { data: { ...hit.data, ...patch }, at: hit.at });
}

function unwrap(res, fallback) {
  if (res && res.success === false) {
    const err = new Error(res.message || fallback);
    throw err;
  }
  return res?.data;
}

/** A 409 from create or rename: the name is taken on this page. */
export function isDuplicateNameError(err) {
  return err?.status === 409;
}

/**
 * useSavedViews(page, { enabled = true }): one admin page's saved views
 * (admin redesign S2.3). Loads once (cached 60s and shared across hooks for
 * the same page, no retries, no polling); every change updates local state
 * from the server's answer.
 *
 * Returns {
 *   shared,        // [{ id: 'shared:<page>:<key>', name, filters, shared: true }]
 *   mine,          // [{ id, page, name, filters, position, created_at }] in order
 *   setupNeeded,   // migration 0039 not applied: show shared only, no saving
 *   isLoading, error, reload(),
 *   create(name, filters) → View,
 *   rename(id, name) → View,
 *   updateFilters(id, filters) → View,
 *   move(id, position) → mine   (position counts from 0; one PATCH),
 *   remove(id),
 * }
 * Mutations throw on failure with err.status kept: 409 → the name is taken
 * (isDuplicateNameError); a 503 also flips setupNeeded on.
 */
export default function useSavedViews(page, { enabled = true } = {}) {
  const [state, setState] = useState(() => {
    const hit = cache.get(page)?.data;
    return {
      shared: hit?.shared ?? [],
      mine: hit?.mine ?? [],
      setupNeeded: hit?.setupNeeded ?? false,
      isLoading: enabled && !hit,
      error: null,
    };
  });
  const mounted = useRef(true);
  // The latest list, for mutations that land back to back.
  const current = useRef(state.mine);
  useInsertionEffect(() => {
    current.current = state.mine;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // State changes only when the answer lands (reload() flags loading first).
  const fetchViews = useCallback(
    (force) =>
      load(page, force).then(
        (data) => {
          if (mounted.current) setState({ ...data, isLoading: false, error: null });
        },
        (error) => {
          if (mounted.current) setState((s) => ({ ...s, isLoading: false, error }));
        },
      ),
    [page],
  );

  useEffect(() => {
    if (enabled && page) fetchViews(false);
  }, [enabled, page, fetchViews]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    return fetchViews(true);
  }, [fetchViews]);

  const setMine = useCallback(
    (mine) => {
      current.current = mine;
      remember(page, { mine });
      if (mounted.current) setState((s) => ({ ...s, mine }));
    },
    [page],
  );

  const guard = useCallback(
    async (run) => {
      try {
        return await run();
      } catch (err) {
        if (err?.status === 503) {
          remember(page, { setupNeeded: true });
          if (mounted.current) setState((s) => ({ ...s, setupNeeded: true }));
        }
        throw err;
      }
    },
    [page],
  );


  const create = useCallback(
    (name, filters) =>
      guard(async () => {
        const view = unwrap(await adminApi.createView({ page, name, filters: filters ?? {} }), 'Couldn’t save the view.');
        const mine = [...current.current.filter((v) => v.id !== view.id), view].sort(byPosition);
        setMine(mine);
        return view;
      }),
    [guard, page, setMine],
  );

  const patch = useCallback(
    (id, body, fallback) =>
      guard(async () => {
        const data = unwrap(await adminApi.updateView(id, body), fallback);
        const mine = Array.isArray(data?.mine)
          ? data.mine
          : current.current.map((v) => (v.id === id ? { ...v, ...data?.view } : v));
        setMine(mine);
        return data;
      }),
    [guard, setMine],
  );

  const rename = useCallback(
    async (id, name) => (await patch(id, { name }, 'Couldn’t rename the view.'))?.view,
    [patch],
  );
  const updateFilters = useCallback(
    async (id, filters) => (await patch(id, { filters }, 'Couldn’t update the view.'))?.view,
    [patch],
  );
  const move = useCallback(
    async (id, position) => (await patch(id, { position }, 'Couldn’t move the view.'))?.mine,
    [patch],
  );

  const remove = useCallback(
    (id) =>
      guard(async () => {
        unwrap(await adminApi.deleteView(id), 'Couldn’t delete the view.');
        setMine(current.current.filter((v) => v.id !== id));
      }),
    [guard, setMine],
  );

  return { ...state, reload, create, rename, updateFilters, move, remove };
}

function byPosition(a, b) {
  return (a.position ?? 0) - (b.position ?? 0) || String(a.created_at).localeCompare(String(b.created_at));
}
