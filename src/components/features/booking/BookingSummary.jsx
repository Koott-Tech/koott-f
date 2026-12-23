'use client';

import { useRef } from 'react';
import { SESSION_MINUTES, dateLabel, timeLabel } from '@/lib/sessionSlots';
import { useStuck } from '@/lib/useStuck';
import { inr } from '@/lib/format';
import { MODE_LABEL, PLACE_LABEL, TYPE_TITLE, readType } from './constants';
import b from './Booking.module.css';

const NOT_YET = <i>Not chosen yet</i>;

/**
 * What has been chosen so far, beside the step from 1024 (as before; Figma draws the
 * steps at 402 only). Hidden on a phone and a tablet, on Review and on the mode step.
 *
 * `paid`: a session of a package already held (story 2.4), so no Total and nothing to pay.
 *
 * D7b (extra a): it is sticky under the site header. A zero-height mark right
 * before it (lib/useStuck) marks it data-stuck once pinned, and then, while the
 * header is slid away (html[data-k-header-hidden]), it slides up with it by the
 * header's height (transform only). Presentation only.
 */
export function BookingSummary({ name, photo, role, kind, minutes = SESSION_MINUTES[kind] || 50, slot, tz, sessionMode, sessionPlace, plan, paid = false }) {
  const n = plan ? readType(plan).sessions : 0;
  const how = sessionPlace === 'in_person' ? PLACE_LABEL.in_person : sessionMode ? MODE_LABEL[sessionMode] : null;
  const mark = useRef(null);
  useStuck(mark);
  return (
    <div className={b.asideCol}>
      <i ref={mark} className={b.stuckMark} aria-hidden="true" />
      <aside className={b.aside} aria-label="Your booking so far">
        <div className={b.asideCard}>
          <div className={b.asideWho}>
            {photo ? <img className={b.asidePhoto} src={photo} alt="" width={48} height={48} style={{ width: 48, height: 48 }} /> : null}
            <span>
              <span className={b.asideName}>{name}</span>
              {role && <span className={b.asideRole}>{role}</span>}
            </span>
          </div>
          <div className={b.asideRule} />
          <dl className={b.asideRows}>
            <div className={b.asideRow}><dt>Session</dt><dd>{kind ? `${TYPE_TITLE[kind] || kind} · ${minutes} min` : NOT_YET}</dd></div>
            <div className={b.asideRow}>
              <dt>Date and time</dt>
              <dd>{slot ? `${dateLabel(slot.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeLabel(slot.startsAt, tz)}` : NOT_YET}</dd>
            </div>
            <div className={b.asideRow}><dt>How</dt><dd>{how || NOT_YET}</dd></div>
            <div className={b.asideRow}><dt>Plan</dt><dd>{plan ? (n > 1 ? `${n} sessions` : 'Single session') : NOT_YET}</dd></div>
          </dl>
          {plan && !paid && (
            <>
              <div className={b.asideRule} />
              <div className={b.asideTotal}><span>Total</span><strong>{inr(plan.price)}</strong></div>
            </>
          )}
        </div>
        {!paid && <p className={b.asideNote}>You can change any of this before you pay.</p>}
      </aside>
    </div>
  );
}

export default BookingSummary;
