'use client';

import Image from 'next/image';
import { Sky } from '../look/Sky';
import s from './Pay.module.css';

/**
 * Confirming (31 Dec design; Figma 10903:8013): the therapist's photo with an arc turning
 * round it, "Saving Friday, 7:00 PM" and "with Irene. Keep this page open".
 * /payment/success does not know the therapist or the time: the words do without them.
 */
export function ConfirmingState({ name, firstName, photo, whenText }) {
  const initials = String(name || '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <div className={s.confirming} role="status" aria-live="polite" data-booking-state="confirming">
      <Sky scene="confirming" />
      <span className={s.face} aria-hidden="true">
        <span className={`${s.arc} km-spin`}>
          <svg viewBox="0 0 132 132" width="132" height="132"><path d="M66 1.8A64.2 64.2 0 0 1 127 85.8" fill="none" stroke="currentColor" strokeWidth="3.63" /></svg>
        </span>
        {photo
          ? <Image className={s.facePhoto} src={photo} alt="" width={104} height={104} style={{ width: 104, height: 104 }} unoptimized />
          : <span className={s.facePhoto}>{initials}</span>}
      </span>
      <p className={s.confirmingH}>Saving {whenText || 'your booking'}</p>
      <p className={s.confirmingP}>{firstName ? `with ${firstName}. Keep this page open` : 'Keep this page open'}</p>
    </div>
  );
}

export default ConfirmingState;
