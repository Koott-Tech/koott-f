'use client';

import { Button } from '@/components/primitives/Button';
import s from './States.module.css';

/**
 * Payment didn't go through (Figma 7858:86086), with today's copy (4.3 owns this
 * state): no money was taken, the slot is held (the order's real lock, counted
 * down), Try again, and another method (the same Razorpay sheet).
 */
export function FailedState({ slotText, planText, heldLeft, heldText, paying, onRetry }) {
  return (
    <div className={s.failed} data-booking-state="failed">
      <span className={s.failIcon} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 7v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" /><circle cx="12" cy="16.5" r="1.2" fill="currentColor" /></svg>
      </span>
      <h1 className={s.failH}>Payment didn&rsquo;t go through</h1>
      <p className={s.failP}>No money was taken. If your bank deducted anything, it is usually returned within 5 to 7 working days.</p>
      {slotText && (
        <div className={s.box}>
          <span className={s.boxText}>
            <span className={s.boxT}>{slotText}</span>
            <span className={s.boxS}>{planText}</span>
          </span>
        </div>
      )}
      {heldLeft && (
        <div className={s.box}>
          <span className={s.boxText}>
            <span className={s.boxT}>We are holding your slot</span>
            <span className={s.boxS}>{heldText}</span>
          </span>
          <span className={s.count}>{heldLeft}</span>
        </div>
      )}
      <div className={s.actions}>
        <Button size="lg" fullWidth isDisabled={paying} onPress={onRetry}>{paying ? 'Starting payment…' : 'Try again'}</Button>
        <Button kind="quiet" size="lg" fullWidth onPress={onRetry}>Use another payment method</Button>
      </div>
    </div>
  );
}

export default FailedState;
