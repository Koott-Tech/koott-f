'use client';

import { useCallback, useEffect, useState } from 'react';
import { superadminApi } from '@/lib/backendApi';

// The staff list and the role access map share the admin rate limit (100
// requests / 15 min / person) with every admin page: one request each per
// visit, kept briefly so going back and forth costs nothing. No polling;
// Refresh and a CHANGED_MEANWHILE answer ask again. Failures aren't kept.
const STAFF_MS = 30_000;
const ROLES_MS = 5 * 60_000; // built from the server's code: changes only on deploy
const cache = new Map(); // 'staff' | 'roles' → { at, promise }

/** Forget the cached staff list (and the role map with `all`). */
export function clearStaffCache({ all = false } = {}) {
  cache.delete('staff');
  if (all) cache.delete('roles');
}

function cached(key, ms, load, force) {
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < ms) return hit.promise;
  const promise = load();
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

export const loadStaff = ({ force = false } = {}) => cached('staff', STAFF_MS, () => superadminApi.getStaff(), force);
export const loadRoleAccess = ({ force = false } = {}) => cached('roles', ROLES_MS, () => superadminApi.getRoleAccess(), force);

/**
 * useStaff(enabled): GET /superadmin/staff once (cached 30 s).
 * Returns { rows, roles, isLoading, error, hasLoaded, reload(), setRows }.
 * rows keep the server's order (active first, then role, then name).
 * Nothing is fetched while `enabled` is false (not a superadmin).
 */
export function useStaff(enabled = true) {
  const [state, setState] = useState({ rows: [], roles: [], error: null, loading: enabled, loaded: false });
  const [tick, setTick] = useState({ n: 0, force: false });

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    loadStaff({ force: tick.force })
      .then((data) =>
        live &&
        setState({
          rows: Array.isArray(data?.staff) ? data.staff : [],
          roles: Array.isArray(data?.roles) ? data.roles : [],
          error: null,
          loading: false,
          loaded: true,
        }),
      )
      .catch((error) => live && setState((s) => ({ ...s, error, loading: false })));
    return () => {
      live = false;
    };
  }, [enabled, tick]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setTick((t) => ({ n: t.n + 1, force: true }));
  }, []);

  /** Change rows in place (after a role change); the cache is dropped so a revisit asks again. */
  const setRows = useCallback((update) => {
    clearStaffCache();
    setState((s) => ({ ...s, rows: typeof update === 'function' ? update(s.rows) : update }));
  }, []);

  return {
    rows: state.rows,
    roles: state.roles,
    isLoading: state.loading,
    error: state.error,
    hasLoaded: state.loaded,
    reload,
    setRows,
  };
}

/** useRoleAccess(enabled): GET /superadmin/roles once (cached 5 min). → { data, isLoading, error, reload() } */
export function useRoleAccess(enabled = true) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const [tick, setTick] = useState({ n: 0, force: false });

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    loadRoleAccess({ force: tick.force })
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((error) => live && setState((s) => ({ ...s, error, loading: false })));
    return () => {
      live = false;
    };
  }, [enabled, tick]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setTick((t) => ({ n: t.n + 1, force: true }));
  }, []);

  return { data: state.data, isLoading: state.loading, error: state.error, reload };
}
