'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { Sky } from '../look/Sky';
import look from '../look/Look.module.css';
import { Ticket } from './Ticket';
import { useBookedMoveOn } from './useBookedMoveOn';
import s from './Booked.module.css';

/* The four-point sparkle (the kind used for "AI"), centred so it turns on the spot (Figma 7981:20827). */
const SPARKLE = (
  <svg viewBox="0 0 24 24" width="50" height="50" aria-hidden="true">
    <path d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0Z" fill="currentColor" />
  </svg>
);
const TICK = (
  <svg viewBox="0 0 40 40" width="84" height="84" aria-hidden="true">
    <path d="M10 21l7 7 13-15" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Booked (31 Dec design; Figma 10903:8038, 8065, 8124): the lime badge of story 4.4 lands on
 * the sky from 300 to 184 px, its sparkle turns into the tick, and "Booked" says it; then
 * the badge lifts, small, to the top of the ticket, which slides up under it. The ticket
 * stays until the client opens the session (onSession) or closes it (onClose). Under
 * reduced motion everything fades in place.
 *
 *   <BookedState booked={paidDone} ticket={{…}} onSession={…} onClose={…} />
 *
 * `booked` is any truthy value for this booking; `ticket` is Ticket's props (what is not
 * known yet is left out of it). `more` is an extra quiet button under the main one.
 */
export function BookedState({ booked, ticket, onSession, onClose, more = null }) {
  const { settled, leaving } = useBookedMoveOn({ booked });
  const heading = useRef(null);
  useEffect(() => { if (leaving) heading.current?.focus({ preventScroll: true }); }, [leaving]);
  return (
    <div
      className={`${s.screen}${settled ? ` ${s.settled}` : ''}${leaving ? ` ${s.lifted}` : ''}`}
      data-booking-state="booked" data-booked-step={leaving ? 'ticket' : 'moment'}
    >
      <Sky scene={leaving ? 'ticket' : 'booked'} />
      <div className={s.stage}>
        <span className={s.badgeSpot} aria-hidden="true">
          <span className={s.badge}>
            <span className={`${s.glyph} ${s.spark}`} data-booked-glyph="sparkle"><span className={s.sparkTurn}>{SPARKLE}</span></span>
            <span className={`${s.glyph} ${s.tick}`} data-booked-glyph="tick">{TICK}</span>
          </span>
        </span>
        {leaving ? (
          <>
            <IconButton icon="x-close" aria-label="Close" className={s.close} onPress={onClose} />
            <Ticket {...ticket} headingRef={heading} className={s.ticketIn} />
            <div className={`${s.foot} km-fade`}>
              <Button kind="quiet" size="lg" fullWidth className={look.black} onPress={onSession}>View my session</Button>
              {more}
            </div>
          </>
        ) : (
          <p className={s.word} role="status">Booked</p>
        )}
      </div>
    </div>
  );
}

export default BookedState;
