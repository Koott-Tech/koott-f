'use client';

/**
 * Booked's beats (story 4.2, B8; the 31 Dec design, Figma 10903:8038 then 8065): the badge
 * lands with its sparkle, the sparkle turns into the tick after 700 ms (`settled`), and
 * 1.4 s later the badge lifts and the ticket slides up (`leaving`). The page does not move
 * on by itself any more: the ticket stays until the client acts.
 *
 *   const { settled, leaving, transition } = useBookedMoveOn({ booked });
 *
 * `transition` is false under reduced motion: the same beats, with fades only.
 */

import { useEffect, useState } from 'react';
import { ms, prefersReducedMotion } from '@/lib/motion';

/** The sparkle turns into the tick (700 ms; the sparkle's turn, --km-dur-booked-turn). */
export const BOOKED_TICK_MS = ms.bookedTurn;
/** The tick holds, then the ticket comes. */
export const BOOKED_HOLD_MS = 1400;

/** The booked session's page, or the list when its id is not known. */
export const bookedSessionPath = (sessionId) => (sessionId ? `/profile/sessions/${sessionId}` : '/profile/sessions');

/** @param {{ booked: unknown }} o any truthy value once the booking is confirmed (the beats restart when it changes) */
export function useBookedMoveOn({ booked }) {
  // Each beat remembers which booking it belongs to, so a new (or no) booking starts over.
  const [settledFor, setSettledFor] = useState(null);
  const [leftFor, setLeftFor] = useState(null);
  const [transition] = useState(() => !prefersReducedMotion());
  const settled = Boolean(booked) && settledFor === booked;
  const leaving = Boolean(booked) && leftFor === booked;

  useEffect(() => {
    if (!booked) return undefined;
    const t = setTimeout(() => setSettledFor(booked), BOOKED_TICK_MS);
    return () => clearTimeout(t);
  }, [booked]);

  useEffect(() => {
    if (!settled) return undefined;
    const t = setTimeout(() => setLeftFor(booked), BOOKED_HOLD_MS);
    return () => clearTimeout(t);
  }, [settled, booked]);

  return { settled, leaving, transition };
}

export default useBookedMoveOn;
