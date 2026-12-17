'use client';

/**
 * Booked's move-on (story 4.2, requirement 7; B8): the Booked beat, then on to the
 * booked session's page by itself, with no "View my booking" (Figma 7858:85923
 * draws none). Used by the booking flow (BookingFlow) and /payment/success.
 *
 *   const { settled, leaving, transition } = useBookedMoveOn({ booked, sessionId, router });
 *   <BookedExit leaving={leaving} transition={transition}>
 *     <BookedState paidDone={…} settled={settled} />
 *   </BookedExit>
 *
 * Today's S7 timings, unchanged: the sparkle turns into the tick 700 ms after the
 * booking is confirmed (`settled`), and 1.4 s later the page replaces itself with
 * /profile/sessions/<id> (replace: Back never returns to a finished payment). With
 * no session id (a package bought with no session, the assessment branch, still
 * confirming) nothing moves: the page keeps its own exits.
 *
 * `leaving` turns on as the move starts; BookedExit draws the transition from it
 * (story 4.4: the curtain lift). `transition` is false under reduced motion: the move
 * happens after the same wait, and BookedExit fades instead of lifting. 4.4 kept these
 * timings: the sparkle's turn is BOOKED_TICK_MS (= --km-dur-booked-turn).
 */

import { useEffect, useState } from 'react';
import { ms, prefersReducedMotion } from '@/lib/motion';

/** The sparkle turns into the tick (700 ms; the sparkle's turn, --km-dur-booked-turn). */
export const BOOKED_TICK_MS = ms.bookedTurn;
/** The tick holds, then the page moves on. */
export const BOOKED_HOLD_MS = 1400;

/** The booked session's page. */
export const bookedSessionPath = (sessionId) => `/profile/sessions/${sessionId}`;

/**
 * @param {{ booked: unknown, sessionId?: string|null, router: { replace: (href: string) => void } }} o
 *   booked: any truthy value once the booking is confirmed (the beat restarts when it changes)
 */
export function useBookedMoveOn({ booked, sessionId, router }) {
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
    if (!settled || !sessionId) return undefined;
    const t = setTimeout(() => {
      setLeftFor(booked);
      router.replace(bookedSessionPath(sessionId));
    }, BOOKED_HOLD_MS);
    return () => clearTimeout(t);
  }, [settled, sessionId, router, booked]);

  return { settled, leaving, transition };
}

export default useBookedMoveOn;
