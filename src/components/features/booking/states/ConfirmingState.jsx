'use client';

import s from './States.module.css';

/**
 * Confirming your payment (Figma 7858:85895): the lime arc on a pale track, the two
 * lines under it, and the therapist and the slot on pills near the foot. Without a
 * name and a slot (/payment/success does not know them) the pills are left out.
 */
export function ConfirmingState({ name, photo, slotText }) {
  return (
    <div className={s.screen} role="status" aria-live="polite" data-booking-state="confirming">
      <div className={s.mid}>
        <span className={`${s.ring} km-spin`} aria-hidden="true" />
        <div>
          <p className={s.h}>Confirming your payment</p>
          <p className={s.p}>This takes a few seconds. Please don&rsquo;t close this page.</p>
        </div>
      </div>
      {name || slotText ? (
        <div className={s.feet}>
          {name ? (
            <span className={s.pill}>
              {photo ? <img className={s.pillPhoto} src={photo} alt="" width={24} height={24} style={{ width: 24, height: 24 }} /> : null}
              {name}
            </span>
          ) : null}
          {slotText && <span className={`${s.pill} ${s.isText}`}>{slotText}</span>}
        </div>
      ) : null}
    </div>
  );
}

export default ConfirmingState;
