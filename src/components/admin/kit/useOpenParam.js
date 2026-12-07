'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * useOpenParam(drawerKey, open): the inbox and ⌘K link to any page as
 * `?open=<id>`; this turns that into the page's own drawer key
 * (`?open=abc` → `?person=abc`) without a history entry, then calls
 * open(id) (useDrawerParam's open). Every other query key is kept.
 *
 *   const drawer = useDrawerParam('team');
 *   useOpenParam('team', drawer.open);
 *
 * Reads the URL, so the page must sit inside <Suspense>.
 */
export default function useOpenParam(drawerKey, open) {
  const searchParams = useSearchParams();
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const id = qs.get('open');
    if (!id) return;
    qs.delete('open');
    qs.set(drawerKey, id);
    window.history.replaceState(null, '', `${window.location.pathname}?${qs.toString()}${window.location.hash}`);
    open?.(id);
  }, [searchParams, drawerKey, open]);
}
