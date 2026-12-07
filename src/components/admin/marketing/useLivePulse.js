'use client';

import { useEffect, useState } from 'react';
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
