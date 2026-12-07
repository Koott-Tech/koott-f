'use client';

/**
 * Record search for the ⌘K palette (admin redesign S1.6), from
 * GET /admin/search?q=.
 *
 *   const { results, status } = useAdminSearch(query, { enabled: isOpen });
 *   results → { clients, bookings, leads, therapists }, each [{ id, label, sublabel, href, ... }]
 *   status  → 'idle' (under 2 characters), 'loading', 'ready' or 'error'
 *
 * Kept light on the admin rate limit (100 requests per 15 minutes per person):
 * - waits 250 ms after the last keystroke, and never asks for under 2 characters,
 * - remembers answers for a minute, so retyping or deleting back is free,
 * - an answer for a query that is no longer the current one is not shown.
 * While a new query loads, the last answer stays on screen.
 */
import { useEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/backendApi';

export const SEARCH_DEBOUNCE_MS = 250;
export const SEARCH_MIN_CHARS = 2;
export const SEARCH_CACHE_MS = 60_000;
const CACHE_SIZE = 30;

export const SEARCH_GROUPS = ['clients', 'bookings', 'leads', 'therapists'];
export const EMPTY_RESULTS = Object.freeze({ clients: [], bookings: [], leads: [], therapists: [] });

export function normalizeSearchResults(data) {
  const out = {};
  for (const group of SEARCH_GROUPS) {
    out[group] = Array.isArray(data?.[group]) ? data[group].filter((r) => r && r.id && r.href) : [];
  }
  return out;
}

export function useAdminSearch(query, { enabled = true } = {}) {
  const q = String(query || '').trim();
  const key = q.toLowerCase();
  const active = enabled && q.length >= SEARCH_MIN_CHARS;

  const cacheRef = useRef(new Map());
  // The query whose answer may be shown; null once unmounted or idle.
  const currentRef = useRef(null);
  const [state, setState] = useState({ key: null, results: EMPTY_RESULTS, status: 'idle' });

  useEffect(() => {
    if (!active) return undefined;
    currentRef.current = key;
    const cache = cacheRef.current;
    const hit = cache.get(key);
    const fresh = hit && Date.now() - hit.at < SEARCH_CACHE_MS;
    const timer = setTimeout(async () => {
      if (fresh) {
        setState({ key, results: hit.results, status: 'ready' });
        return;
      }
      try {
        const res = await adminApi.searchAdmin(q);
        const results = normalizeSearchResults(res?.data);
        cache.delete(key);
        cache.set(key, { results, at: Date.now() });
        if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
        if (currentRef.current === key) setState({ key, results, status: 'ready' });
      } catch {
        if (currentRef.current === key) setState({ key, results: EMPTY_RESULTS, status: 'error' });
      }
    }, fresh ? 0 : SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      currentRef.current = null;
    };
  }, [active, key, q]);

  if (!active) return { results: EMPTY_RESULTS, status: 'idle', query: q };
  if (state.key !== key) return { results: state.results, status: 'loading', query: q };
  return { results: state.results, status: state.status, query: q };
}
