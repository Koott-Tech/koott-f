'use client';

/**
 * Follow-up nudge — Figma "Follow-up · A · Quick rebook" (8087:4633), the sheet Home
 * shows a client who has finished a session and has nothing booked.
 *
 *   therapist row   photo, name, "Last session N days ago"
 *   heading         "Book your next session with <first name>?"
 *   slots           up to three day/time chips, the first picked
 *   bottom          "Book <day>, <time>" → the booking flow's plan step with that time
 *                   held; "Book another therapist" closes and goes to the list
 *
 * With no free slot it offers "See available times" → that therapist's booking page.
 * Presentational: Home2 fetches /clients/follow-up and decides when to show it.
 * Styled by the `.fu-*` rules in home2.css.js.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useOverlayHold } from '@/lib/openOverlays';
import {
  bookLabel, chipLabel, firstName, followUpLink, lastSeenLabel, todayIst, upcomingSlots,
} from '@/lib/followUp';

export default function FollowUpSheet({
  data, tz, onClose, onBookAnother, now,
}) {
  const at = useMemo(() => now || new Date(), [now]);
  // Hides the WhatsApp button while the sheet is up (story 2.1).
  useOverlayHold(true);
  const therapist = data?.therapist || {};
  const slots = useMemo(() => upcomingSlots(data?.slots, 3, at), [data, at]);
  const [picked, setPicked] = useState(0);
  const sheetRef = useRef(null);

  const slot = slots[picked] || null;
  const href = followUpLink(therapist, slot) || '/book-malayali-psychologists';
  const seen = lastSeenLabel(data?.last_session?.date, todayIst(at));
  const first = firstName(therapist.name);

  // Escape closes, the page behind stays put while the sheet is up.
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', esc);
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = was; };
  }, [onClose]);

  return (
    <div className="fu" role="dialog" aria-modal="true" aria-labelledby="fu-title">
      <button type="button" className="fu-veil" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div className="fu-col">
        {/* The close floats 10 above the sheet's right edge, as in the frame. */}
        <button type="button" className="fu-x" aria-label="Close" onClick={onClose}>
          <img src="/design/booking/when-close.svg" alt="" width={16} height={16} />
        </button>
        <div className="fu-sheet" ref={sheetRef} tabIndex={-1}>
          <span className="fu-grip" aria-hidden="true" />

          <div className="fu-content">
            <div className="fu-who">
              {therapist.photo ? (
                <img className="fu-photo" src={therapist.photo} alt="" width={56} height={56} />
              ) : (
                <span className="fu-photo is-blank" aria-hidden="true">{first.charAt(0)}</span>
              )}
              <span className="fu-who-text">
                <span className="fu-name">{therapist.name}</span>
                {seen && <span className="fu-seen">{`Last session ${seen}`}</span>}
              </span>
            </div>

            <h2 className="fu-title" id="fu-title">
              {first ? `Book your next session with ${first}?` : 'Book your next session?'}
            </h2>

            {slots.length > 0 && (
              <div className="fu-slots" role="group" aria-label="Times to book">
                {slots.map((s, i) => {
                  const label = chipLabel(s, tz, at);
                  return (
                    <button
                      key={s.startsAt || `${s.date} ${s.time}`}
                      type="button"
                      className={`fu-chip${i === picked ? ' is-on' : ''}`}
                      aria-pressed={i === picked}
                      onClick={() => setPicked(i)}
                    >
                      <span className="fu-chip-day">{label?.day}</span>
                      <span className="fu-chip-time">{label?.time}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="fu-bottom">
            <Link className="fu-go" href={href}>
              {slot ? bookLabel(slot, tz, at) : 'See available times'}
            </Link>
            <button type="button" className="fu-another" onClick={onBookAnother}>Book another therapist</button>
          </div>
        </div>
      </div>
    </div>
  );
}
