'use client';

import { useEffect, useState } from 'react';
import { JOIN_EARLY_MS } from '@/lib/clientJourney';

/**
 * Whether a session's Join is open yet, and the clock it was judged by. When the link
 * opens within the next day, the component re-renders at that moment, so a page left
 * open turns its Join on (and its label over) without a reload.
 */
export function useJoinWindow(at) {
  const [now, setNow] = useState(() => Date.now());
  const opensAt = at instanceof Date && !Number.isNaN(at.getTime()) ? at.getTime() - JOIN_EARLY_MS : null;

  useEffect(() => {
    if (opensAt == null) return undefined;
    const wait = opensAt - Date.now();
    if (wait <= 0) { setNow(Date.now()); return undefined; }
    if (wait > 24 * 60 * 60 * 1000) return undefined;
    const t = setTimeout(() => setNow(Date.now()), wait + 250);
    return () => clearTimeout(t);
  }, [opensAt]);

  return { now, joinable: opensAt != null && now >= opensAt };
}
