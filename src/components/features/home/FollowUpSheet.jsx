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
 * With `package_id` (sessions already paid for, story 2.4) it opens that package's booking.
 * With no free slot it offers "See available times" → that therapist's booking page.
 * Presentational: Home fetches /clients/follow-up and decides when to show it.
 * Styled by FollowUpSheet.module.css (story 3.1; it was the `.fu-*` rules of home2.css.js).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { useModalDialog } from '@/components/primitives/Sheet';
import {
  bookLabel, chipLabel, firstName, followUpLink, lastSeenLabel, todayIst, upcomingSlots,
} from '@/lib/followUp';
import styles from './FollowUpSheet.module.css';

export default function FollowUpSheet({
  data, tz, onClose, onBookAnother, now,
}) {
  const at = useMemo(() => now || new Date(), [now]);
  const therapist = data?.therapist || {};
  const slots = useMemo(() => upcomingSlots(data?.slots, 3, at), [data, at]);
  const [picked, setPicked] = useState(0);
  const sheetRef = useRef(null);
  const rootRef = useRef(null);
  // Story 3.11: Tab stays inside, Esc closes, the page behind is hidden from screen
  // readers, it is the only open sheet, the WhatsApp button steps aside (story 2.1),
  // and focus goes back where it was when the sheet closes. The sheet focuses itself.
  useModalDialog(rootRef, { onClose, autoFocus: false });

  const slot = slots[picked] || null;
  const href = followUpLink(therapist, slot, data?.package_id) || '/book-malayali-psychologists';
  const seen = lastSeenLabel(data?.last_session?.date, todayIst(at));
  const first = firstName(therapist.name);

  // The page behind stays put while the sheet is up, and focus moves onto the sheet.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    return () => { document.body.style.overflow = was; };
  }, []);

  return (
    <div ref={rootRef} className={styles.root} role="dialog" aria-modal="true" aria-labelledby="fu-title">
      <button type="button" className={styles.veil} aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div className={styles.col}>
        {/* The close floats 10 above the sheet's right edge, as in the frame. */}
        <button type="button" className={styles.x} aria-label="Close" onClick={onClose}>
          <img src="/design/booking/when-close.svg" alt="" width={16} height={16} />
        </button>
        <div className={styles.sheet} ref={sheetRef} tabIndex={-1}>
          <span className={styles.grip} aria-hidden="true" />

          <div className={styles.content}>
            <div className={styles.who}>
              {therapist.photo ? (
                <img className={styles.photo} src={therapist.photo} alt="" width={56} height={56} />
              ) : (
                <span className={clsx(styles.photo, styles.isBlank)} aria-hidden="true">{first.charAt(0)}</span>
              )}
              <span className={styles.whoText}>
                <span className={styles.name}>{therapist.name}</span>
                {seen && <span className={styles.seen}>{`Last session ${seen}`}</span>}
              </span>
            </div>

            <h2 className={styles.title} id="fu-title">
              {first ? `Book your next session with ${first}?` : 'Book your next session?'}
            </h2>

            {slots.length > 0 && (
              <div className={styles.slots} role="group" aria-label="Times to book">
                {slots.map((s, i) => {
                  const label = chipLabel(s, tz, at);
                  return (
                    <button
                      key={s.startsAt || `${s.date} ${s.time}`}
                      type="button"
                      className={clsx(styles.chip, i === picked && styles.isOn)}
                      aria-pressed={i === picked}
                      onClick={() => setPicked(i)}
                    >
                      <span className={styles.chipDay}>{label?.day}</span>
                      <span className={styles.chipTime}>{label?.time}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={styles.bottom}>
            <Link className={styles.go} href={href}>
              {slot ? bookLabel(slot, tz, at) : 'See available times'}
            </Link>
            <button type="button" className={styles.another} onClick={onBookAnother}>Book another therapist</button>
          </div>
        </div>
      </div>
    </div>
  );
}
