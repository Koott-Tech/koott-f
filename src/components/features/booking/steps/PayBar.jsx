'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/primitives/Icon';
import { CANCEL_WINDOW_HOURS, lateSessionLine } from '@/lib/policy';
import { dayKey } from '@/lib/sessionSlots';
import { AGREEMENT_PATH, REFUND_PATH } from '@/lib/wixPaths';
import look from '../look/Look.module.css';

/** The note over Pay, or '': the session starts inside the 24 hours in which it can no longer be moved or refunded. */
export function lateNote(startsAt, tz, now) {
  if (!startsAt) return '';
  const ahead = new Date(startsAt).getTime() - now;
  if (!(ahead < CANCEL_WINDOW_HOURS * 36e5)) return '';
  return lateSessionLine(dayKey(startsAt, tz) === dayKey(new Date(now).toISOString(), tz));
}

/**
 * What stands around the button at Review's foot (Figma 10902:8371, 10902:9243): the note
 * for a session that starts within 24 hours, the button, and the terms. `terms` is the button's
 * own words ("By tapping Agree & pay, …"); left out, no terms.
 */
export function PayBar({ startsAt, tz, terms = '', children }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const note = lateNote(startsAt, tz, now);
  return (
    <div className={look.bar} data-pay-bar={note ? 'note' : ''}>
      {note ? <p className={look.barNote}><Icon name="info-circle" size={16} tone="current" />{note}</p> : null}
      {children}
      {terms ? (
        <p className={look.terms}>
          By tapping {terms}, you confirm you’re 18 or older and agree to our{' '}
          <a href="/terms-and-conditions" target="_blank" rel="noreferrer">Terms</a>,{' '}
          <a href={AGREEMENT_PATH} target="_blank" rel="noreferrer">Consent</a> and{' '}
          <a href={REFUND_PATH} target="_blank" rel="noreferrer">Refund Policy</a>
        </p>
      ) : null}
    </div>
  );
}

export default PayBar;
