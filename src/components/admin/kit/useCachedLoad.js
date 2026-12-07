'use client';

import { useCallback, useEffect, useState } from 'react';

// Every admin page shares one rate limit (100 requests / 15 min / person),
// so a whole-list answer is kept briefly: going back to a page, or a second
// page that reads the same list, costs nothing within the window. No
// polling. Failures aren't kept, so Retry asks again.
export const CACHE_MS = 30_000;
const store = new Map(); // `${name}\u0000${key}` → { at, promise }

const slot = (name, key) => `${name}\u0000${key ?? ''}`;

/**
 * cachedLoad(name, key, load, { force, ttl }) → load()'s promise, shared by
 * every caller for `ttl` ms (default 30 s). `force` asks again.
 */
export function cachedLoad(name, key, load, { force = false, ttl = CACHE_MS } = {}) {
  const id = slot(name, key);
  const hit = store.get(id);
  if (!force && hit && Date.now() - hit.at < ttl) return hit.promise;
  const promise = Promise.resolve().then(load);
  store.set(id, { at: Date.now(), promise });
  promise.catch(() => {
    if (store.get(id)?.promise === promise) store.delete(id);
  });
  return promise;
}

/** Forget one cached answer (name + key), every key of a name, or everything. */
export function clearCachedLoad(name, key) {
  if (name == null) {
    store.clear();
    return;
  }
  if (key !== undefined) {
    store.delete(slot(name, key));
    return;
  }
  const prefix = `${name}\u0000`;
  [...store.keys()].forEach((k) => {
    if (k.startsWith(prefix)) store.delete(k);
  });
}

/**
 * useCachedLoad(name, key, load, { enabled = true, ttl }): one whole-list
 * request (no paging) through cachedLoad.
 *
 *   const people = useCachedLoad('people', 'all', () => peopleApi.list());
 *
 * Returns { data, error, isLoading, hasLoaded, reload(), setData(updater) }.
 * - isLoading: a request is on its way (the last data stays on screen).
 * - reload() asks the server again, past the cache.
 * - setData(updater) changes the data in place (an optimistic edit) and
 *   drops the cached answer, so the next visit asks again.
 * Nothing is fetched while `enabled` is false. `load` is read when name,
 * key, enabled or a reload change, not on every render. Meant for a fixed
 * name + key per page (a whole list); isLoading follows the first load and
 * reload(), not a key change.
 */
export default function useCachedLoad(name, key, load, { enabled = true, ttl } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled, loaded: false });
  const [tick, setTick] = useState({ n: 0, force: false });

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    cachedLoad(name, key, load, { force: tick.force, ttl })
      .then((data) => live && setState({ data, error: null, loading: false, loaded: true }))
      .catch((error) => live && setState((s) => ({ ...s, error, loading: false })));
    return () => {
      live = false;
    };
    // `load` is a fresh closure each render; name + key identify the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key, enabled, tick, ttl]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setTick((t) => ({ n: t.n + 1, force: true }));
  }, []);

  const setData = useCallback(
    (update) => {
      clearCachedLoad(name, key);
      setState((s) => ({ ...s, data: typeof update === 'function' ? update(s.data) : update }));
    },
    [name, key],
  );

  return {
    data: state.data,
    error: state.error,
    isLoading: state.loading,
    hasLoaded: state.loaded,
    reload,
    setData,
  };
}
