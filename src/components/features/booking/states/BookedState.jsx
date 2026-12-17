'use client';

import { inr } from '@/lib/format';
import s from './States.module.css';

/* The four-point sparkle (the kind used for "AI"), centred so it turns on the spot (Figma 7981:20827). */
const SPARKLE = (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z" fill="currentColor" />
  </svg>
);
const TICK = (
  <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
    <path d="M10 21l7 7 13-15" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Session booked (Figma 7858:85911 then 7858:85923): the pale-lime band, the solid
 * lime badge on its edge, and Figma's text colours. No button (Figma draws none;
 * story 4.2): the page moves on by itself (useBookedMoveOn, BookedExit).
 * Story 4.4 (X6): both glyphs are drawn and CSS moves between them. The sparkle turns
 * in as Booked appears; at `settled` it turns on and fades as the tick turns in to its
 * place (transform and opacity only). Under reduced motion the tick shows from the
 * start, still, and the sparkle is not drawn.
 * `paidDone.saved` (optional): "You saved ₹…" under the heading when above 0.
 */
export function BookedState({ paidDone, settled }) {
  return (
    <div className={`${s.screen} ${s.booked}${settled ? ` ${s.settled}` : ''}`} data-booking-state="booked">
      <span className={s.band} aria-hidden="true" />
      <div className={s.bookedMid}>
        <span className={s.halo} aria-hidden="true">
          <span className={s.badge}>
            <span className={`${s.glyph} ${s.spark}`} data-booked-glyph="sparkle"><span className={s.sparkTurn}>{SPARKLE}</span></span>
            <span className={`${s.glyph} ${s.tick}`} data-booked-glyph="tick">{TICK}</span>
          </span>
        </span>
        <div className={s.text}>
          <p className={s.h}>Session booked</p>
          {paidDone?.saved > 0 && <p className={s.saved}>You saved {inr(paidDone.saved)}</p>}
        </div>
      </div>
    </div>
  );
}

export default BookedState;
