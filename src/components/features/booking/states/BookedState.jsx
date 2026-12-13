'use client';

import { Button } from '@/components/primitives/Button';
import { inr } from '@/lib/format';
import s from './States.module.css';

const SPARKLE = (
  <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
    <path d="M22 6.5c1.1 6.4 3.6 9 10 10.1-6.4 1.1-8.9 3.7-10 10.1-1.1-6.4-3.6-9-10-10.1 6.4-1.1 8.9-3.7 10-10.1Z" fill="currentColor" />
    <path d="M32.6 27.4c.6 3.2 1.8 4.5 5 5.1-3.2.6-4.4 1.9-5 5.1-.6-3.2-1.8-4.5-5-5.1 3.2-.6 4.4-1.9 5-5.1Z" fill="currentColor" />
  </svg>
);
const TICK = (
  <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
    <path d="M10 21l7 7 13-15" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Session booked (Figma 7858:85911 then 7858:85923): the pale-lime band, the solid
 * lime badge on its edge with the white sparkle and then the white tick, and Figma's
 * text colours. The heading, the move-on and "View my booking" stay as 4.2 leaves
 * them; the two beats stay as today's until 4.4.
 */
export function BookedState({ paidDone, settled, onView }) {
  return (
    <div className={`${s.screen} ${s.booked}${settled ? ` ${s.settled}` : ''}`} data-booking-state="booked">
      <span className={s.band} aria-hidden="true" />
      <div className={s.bookedMid}>
        <span className={s.halo} aria-hidden="true">
          <span className={s.badge}>{settled ? TICK : SPARKLE}</span>
        </span>
        <div className={s.text}>
          <p className={s.h}>Session booked</p>
          {paidDone.saved > 0 && <p className={s.saved}>You saved {inr(paidDone.saved)}</p>}
        </div>
      </div>
      <Button size="lg" fullWidth className={s.go} onPress={onView}>View my booking</Button>
    </div>
  );
}

export default BookedState;
