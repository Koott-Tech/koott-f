'use client';

import { Button } from '@/components/primitives/Button';
import s from './States.module.css';

/** A session booked from a package already held (today's words, on the tokens). */
export function PackageBooked({ name, whenText, timeText, zoneText, left, onSessions, onAnother }) {
  return (
    <div className={s.done} data-booking-state="package-booked">
      <span className={`${s.failIcon} ${s.doneIcon}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <h1 className={s.failH}>Session booked</h1>
      <p className={s.failP}>
        Your session with {name} on <strong>{whenText}</strong> at <strong>{timeText}</strong> ({zoneText}) is booked from your package.
        We&apos;ll email and WhatsApp you the Google Meet link shortly.
      </p>
      <div className={s.actions}>
        <Button size="lg" onPress={onSessions}>View my sessions</Button>
        {left > 0 && <Button kind="quiet" size="lg" onPress={onAnother}>Book another session ({left} left)</Button>}
      </div>
    </div>
  );
}

export default PackageBooked;
