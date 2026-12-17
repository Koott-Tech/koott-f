'use client';

import clsx from 'clsx';
import s from './States.module.css';

/**
 * The plain transition as Booked moves on to the session's page (story 4.2,
 * requirement 7): the screen fades out on 1.6's exit motion (--km-dur-exit,
 * --km-ease-out) while the next page loads. Under reduced motion (`transition`
 * false) nothing fades; the screen stays until the next page replaces it.
 * useBookedMoveOn owns when; 4.4 swaps this for the curtain lift.
 */
export function BookedExit({ leaving = false, transition = true, children }) {
  return (
    <div className={clsx(s.exit, leaving && transition && s.leaving)} data-booked-exit={leaving ? 'leaving' : 'staying'}>
      {children}
    </div>
  );
}

export default BookedExit;
