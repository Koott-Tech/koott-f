'use client';

/**
 * The event's state in the visitor's browser (story 6.3 requirement 7): the
 * server's answer first (so the HTML and the first render agree), then the
 * browser's clock after it hydrates, and again when the event starts or ends
 * while the page is open (one timer; none past 24 days, the timer's limit).
 */
import { useEffect, useState } from 'react';
import { eventState, msUntilNextState } from '@/lib/events/state';

const MAX_TIMER_MS = 2_147_000_000;

export function useEventState(event, initial) {
  const [state, setState] = useState(initial);
  const { startsAt, endsAt, cancelled, whenText } = event;
  useEffect(() => {
    let timer = null;
    const tick = () => {
      const e = { startsAt, endsAt, cancelled, whenText };
      const now = Date.now();
      setState(eventState(e, now));
      const wait = msUntilNextState(e, now);
      if (wait != null && wait < MAX_TIMER_MS) timer = setTimeout(tick, wait + 50);
    };
    tick();
    return () => { if (timer) clearTimeout(timer); };
  }, [startsAt, endsAt, cancelled, whenText]);
  return state;
}
