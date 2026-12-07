'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * useDrawerParam(key): which record's drawer is open, kept in the URL as
 * `?<key>=<id>` (admin redesign S2.4), so a link opens the same drawer.
 *
 *   const drawer = useDrawerParam('booking');
 *   <AdminTable onRowClick={(row) => drawer.open(row.id)} … />
 *   <DetailDrawer isOpen={!!drawer.id} onClose={drawer.close} … />
 *
 * Returns { id, isOpen, open(id), close() }.
 * - open(id) pushes one history entry, so the back button closes the drawer.
 *   Opening another record while one is open replaces that entry instead of
 *   stacking them.
 * - close() steps back over the entry open() pushed when nothing else in the
 *   URL changed since; otherwise (filters changed while it was open, or the
 *   page was loaded with ?<key>=) it replaces the URL without the key.
 * - Shallow, like useUrlFilters: window.history only, which Next folds into
 *   useSearchParams. No navigation, no server request, and every other query
 *   key (filters) is left as it is.
 *
 * useSearchParams needs a <Suspense> boundary above the component on a
 * prerendered route.
 */
export default function useDrawerParam(key) {
  const searchParams = useSearchParams();
  const [id, setId] = useState(() => readId(key, searchParams));
  // The URL (without the key) when open() pushed an entry; null otherwise.
  const pushedFrom = useRef(null);

  // Back/forward or a link changed the URL: follow it. The live URL is the
  // truth; useSearchParams catches up in a transition.
  useEffect(() => {
    const live = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : searchParams;
    const next = live.get(key) || null;
    setId((prev) => (prev === next ? prev : next));
    if (!next) pushedFrom.current = null;
  }, [searchParams, key]);

  const open = useCallback(
    (nextId) => {
      if (nextId == null || nextId === '') return;
      const value = String(nextId);
      setId(value);
      if (typeof window === 'undefined') return;
      const current = new URLSearchParams(window.location.search);
      if (current.get(key) === value) return;
      const url = urlWith(key, value);
      if (current.has(key)) {
        window.history.replaceState(null, '', url);
      } else {
        pushedFrom.current = urlWith(key, null);
        window.history.pushState(null, '', url);
      }
    },
    [key],
  );

  const close = useCallback(() => {
    setId(null);
    if (typeof window === 'undefined') return;
    if (!new URLSearchParams(window.location.search).has(key)) {
      pushedFrom.current = null;
      return;
    }
    const without = urlWith(key, null);
    const from = pushedFrom.current;
    pushedFrom.current = null;
    if (from && from === without) window.history.back();
    else window.history.replaceState(null, '', without);
  }, [key]);

  return { id, isOpen: id != null, open, close };
}

function readId(key, searchParams) {
  if (typeof window !== 'undefined') return new URLSearchParams(window.location.search).get(key) || null;
  return searchParams?.get(key) || null;
}

/** The live URL with `key` set to `value` (or removed when null). */
function urlWith(key, value) {
  const qs = new URLSearchParams(window.location.search);
  if (value == null) qs.delete(key);
  else qs.set(key, value);
  const search = qs.toString();
  return `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
}
