'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/backendApi';

// One client's summary, kept briefly: every GET /admin/clients/:id/summary
// logs a 'viewed client' access and spends one request of the shared admin
// rate limit (100 / 15 min / person), so reopening the drawer within this
// window reuses the answer.
export const CLIENT_SUMMARY_CACHE_MS = 30_000;
const cache = new Map(); // id (clients.id or users.id) → { at, promise }

/** Forget cached summaries: one client (either id), or all. */
export function clearClientSummaryCache(id) {
  if (id == null) {
    cache.clear();
    return;
  }
  const key = String(id);
  const hit = cache.get(key);
  cache.delete(key);
  // The same summary may sit under the client's other id too.
  if (hit) {
    for (const [k, v] of cache) if (v.promise === hit.promise) cache.delete(k);
  }
}

/**
 * GET /admin/clients/:id/summary, cached 30 s. `force` skips the cache.
 * Once loaded, the answer is cached under both ids (clients.id and
 * users.id), so a link with the other id doesn't ask again. A failure is
 * not cached.
 */
export function loadClientSummary(id, { force = false, now = Date.now } = {}) {
  const key = String(id);
  const hit = cache.get(key);
  if (!force && hit && now() - hit.at < CLIENT_SUMMARY_CACHE_MS) return hit.promise;
  const at = now();
  const promise = adminApi.getClientSummary(id).then((data) => {
    if (!data || !data.client) throw new Error('Couldn’t load this client.');
    return data;
  });
  cache.set(key, { at, promise });
  promise.then(
    (data) => {
      for (const other of [data.client.id, data.client.userId]) {
        if (other && String(other) !== key && cache.get(key)?.promise === promise) {
          cache.set(String(other), { at, promise });
        }
      }
    },
    () => {
      if (cache.get(key)?.promise === promise) cache.delete(key);
    },
  );
  return promise;
}

/**
 * useClientSummary(id, { enabled = true, reloadKey }): the client drawer's data.
 *
 * Returns { data, error, isLoading, reload }.
 * - One request per client per 30 s (loadClientSummary); nothing while
 *   `enabled` is false or there is no id. No polling, no retries.
 * - data is null until this id's answer arrives (an earlier client's data
 *   is never shown for a new id).
 * - reload() asks again past the cache (the drawer's Retry). Changing
 *   `reloadKey` does the same (after an edit).
 */
export default function useClientSummary(id, { enabled = true, reloadKey } = {}) {
  // { id, req, data, error }: data belongs to `id`; error to one request (req).
  const [state, setState] = useState({ id: null, req: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  // The attempt and reloadKey the last request was made with: only a change
  // of either (Retry, an edit) skips the cache, not opening another client.
  const last = useRef({ attempt, reloadKey });
  const key = id == null || id === '' ? null : String(id);
  const req = `${key}|${attempt}|${String(reloadKey)}`;

  useEffect(() => {
    if (!enabled || !key) return undefined;
    let live = true;
    const force = attempt !== last.current.attempt || reloadKey !== last.current.reloadKey;
    last.current = { attempt, reloadKey };
    loadClientSummary(key, { force })
      .then((data) => live && setState({ id: key, req, data, error: null }))
      .catch((error) => live && setState((s) => ({ id: key, req, data: s.id === key ? s.data : null, error })));
    return () => {
      live = false;
    };
  }, [enabled, key, attempt, reloadKey, req]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  // A reload keeps the data on screen; a retry clears the old error at once.
  const data = state.id === key ? state.data : null;
  const error = state.id === key && state.req === req ? state.error : null;
  return { data, error, isLoading: Boolean(enabled && key) && !data && !error, reload };
}
