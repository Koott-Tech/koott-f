'use client';

import { useEffect, useRef } from 'react';
import { carryBookedCurtain } from './bookedCurtain';
import s from './States.module.css';

/**
 * Not used since the 31 Dec design: Booked stays on its ticket until the client acts.
 *
 * Booked moving on to the session's page (story 4.2, requirement 7; story 4.4, X6).
 * useBookedMoveOn owns when (`leaving`) and whether there is motion (`transition`,
 * false under reduced motion). As the move starts, the panel is carried over the
 * window (bookedCurtain) and, once the session page is there, lifts off the top
 * like the splash curtain, or fades under reduced motion. This screen itself stays
 * as it is until the next page replaces it (the carried copy covers it).
 */
export function BookedExit({ leaving = false, transition = true, children }) {
  const ref = useRef(null);
  const carried = useRef(false);
  useEffect(() => {
    if (!leaving) { carried.current = false; return; }
    if (carried.current) return;
    carried.current = true; // once per move (Strict Mode runs effects twice)
    carryBookedCurtain(ref.current, { lift: transition });
    // No cleanup: the copy outlives this screen on purpose and removes itself.
  }, [leaving, transition]);

  return (
    <div ref={ref} className={s.exit} data-booked-exit={leaving ? 'leaving' : 'staying'}>
      {children}
    </div>
  );
}

export default BookedExit;
