'use client';

import { useEffect, useRef, useState } from 'react';
import { marketingRequest } from './marketingApi';

export const LIVE_POLL_MS = 10_000;
const EMPTY = { env: null, activeNow: 0, feed: [], loaded: false };

/**
 * useLivePulse(env, enabled) → { activeNow, feed, loaded }: GET
 * /marketing/live?env=<env>[&after=<last id>] every 10 s, only while the
 * browser tab is visible. Hiding the tab stops the timer; showing it again
 * asks at once and restarts it. feed: the newest 20 events, newest first.
 */
export default function useLivePulse(env, enabled = true) {
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    let timer = null;
    let cursor = 0;

    const poll = async () => {
      try {
        const j = await marketingRequest(`live?env=${encodeURIComponent(env)}${cursor ? `&after=${cursor}` : ''}`);
        if (stopped) return;
        const { activeNow = 0, events = [] } = j.data || {};
        if (events.length) cursor = Math.max(cursor, ...events.map((e) => e.id));
        setState((s) => {
          const seen = new Set(events.map((e) => e.id));
          const older = s.env === env ? s.feed.filter((e) => !seen.has(e.id)) : [];
          return { env, activeNow, feed: [...events, ...older].slice(0, 20), loaded: true };
        });
      } catch (_) {
        /* best effort: the next tick tries again */
      }
    };
    const start = () => {
      if (timer || stopped) return;
      poll();
      timer = setInterval(poll, LIVE_POLL_MS);
    };
    const halt = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : halt());

    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      halt();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [env, enabled]);

  // Another environment's answers never show.
  return state.env === env ? state : EMPTY;
}

/**
 * useVisibleInterval(fn, ms, enabled): calls fn every `ms` while the browser
 * tab is visible, and once on coming back to it (the data on screen is then
 * stale). Nothing runs while the tab is hidden. Used by Real-time to refresh
 * its report (GET /marketing/report/realtime) every 20 s, as the old
 * dashboard did, but no longer in a background tab.
 */
export function useVisibleInterval(fn, ms, enabled = true) {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  useEffect(() => {
    if (!enabled) return undefined;
    let timer = null;
    const start = () => {
      if (!timer) timer = setInterval(() => fnRef.current(), ms);
    };
    const halt = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fnRef.current();
        start();
      } else halt();
    };
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      halt();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ms, enabled]);
}
