'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { Sky } from '../look/Sky';
import look from '../look/Look.module.css';
import { Ticket } from './Ticket';
import { useBookedMoveOn } from './useBookedMoveOn';
import s from './Booked.module.css';

/** Koott's clover, 189.2 (Figma 10903:8038); the file holds its shadow too. */
const CLOVER = { top: -2.84, left: -3.78, width: 196.77, height: 203.39, maxWidth: 'none' };
/* Its tick, the export's own line at the file's own place, so that it can draw itself. */
const TICK = (
  <svg className={s.tick} data-booked-glyph="tick" viewBox="0 0 196.769 203.39" width="196.77" height="203.39" style={{ top: CLOVER.top, left: CLOVER.left }} aria-hidden="true">
    <path d="M66.22 94.6L86.086 119.196C98.6993 98.6993 114.151 82.6173 132.44 70.95" pathLength="1" fill="none" stroke="currentColor" strokeWidth="13.8116" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Booked (1 Jan 2027 design; Figma 10903:8038, 8065): the therapist's photo of Confirming fades
 * as Koott's clover opens over it on the sky, the tick draws, and "Booked" says it; then
 * the clover lifts, small, and the ticket rises under it in the same movement. The ticket
 * stays until the client opens the session (onSession) or closes it (onClose). Under
 * reduced motion everything fades in place.
 *
 *   <BookedState booked={paidDone} ticket={{…}} onSession={…} onClose={…} />
 *
 * `booked` is any truthy value for this booking; `ticket` is Ticket's props (what is not
 * known yet is left out of it). `more` is an extra quiet button under the main one.
 */
export function BookedState({ booked, ticket, onSession, onClose, more = null }) {
  const { leaving } = useBookedMoveOn({ booked });
  const heading = useRef(null);
  useEffect(() => { if (leaving) heading.current?.focus({ preventScroll: true }); }, [leaving]);
  const waiting = leaving ? {} : { inert: true, 'aria-hidden': true };
  return (
    <div
      className={`${s.screen}${leaving ? ` ${s.lifted}` : ''}`}
      data-booking-state="booked" data-booked-step={leaving ? 'ticket' : 'moment'}
    >
      <Sky scene={leaving ? 'ticket' : 'booked'} />
      <div className={s.stage}>
        <span className={s.markSpot} aria-hidden="true">
          {ticket?.photo ? (
            <Image className={s.face} src={ticket.photo} alt="" width={104} height={104} style={{ width: 104, height: 104 }} unoptimized />
          ) : null}
          <span className={s.mark}>
            <Image src="/design/koott/booked-clover.svg" alt="" width={197} height={203} style={{ position: 'absolute', ...CLOVER }} unoptimized priority />
            {TICK}
          </span>
        </span>
        <div className={s.wordSpot} aria-hidden={leaving || undefined}><p className={s.word} role="status">Booked</p></div>
        {leaving ? (
          <span className={s.later}><IconButton icon="x-close" aria-label="Close" className={s.close} onPress={onClose} /></span>
        ) : null}
        {/* Drawn from the start, out of sight and out of reach, so that nothing is built while it moves. */}
        <div className={s.rise} {...waiting}><Ticket {...ticket} headingRef={heading} /></div>
        <div className={`${s.foot} ${s.later}`} {...waiting}>
          <Button kind="quiet" size="lg" fullWidth className={look.black} onPress={onSession}>View session</Button>
          {more}
        </div>
      </div>
    </div>
  );
}

export default BookedState;
