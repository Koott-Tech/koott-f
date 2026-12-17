'use client';

import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { SUPPORT_EMAIL, SUPPORT_PHONE_INTL, SUPPORT_TEL } from '@/lib/contact';
import css from './PaymentResult.module.css';

/** Paid but the booking isn't visible yet reads differently from a real failure (today's test, unchanged). */
export const isStillConfirming = (error) =>
  /longer than expected|payment was successful|completed (some time ago|earlier)|check your sessions/i.test(error || '');

/** The heading for an outcome, in today's words. */
export function noteHeading(error) {
  const message = noteMessage(error);
  if (isStillConfirming(error)) return "We're still confirming your booking";
  return /booked by someone else/i.test(message) ? 'That time was just taken' : 'Something went wrong';
}

/** The line under it: today's, without a trailing "Please try again". */
export const noteMessage = (error) => String(error || '').replace(/\s*Please try again\.?\s*/gi, ' ').trim() || 'Payment failed.';

/**
 * /payment/success's outcomes that are not a booking (story 4.2, requirement 5):
 * "We're still confirming your booking", "That time was just taken" and "Something
 * went wrong", with today's message, today's exits ("View my sessions", "Back to
 * home") and the support line with the order reference. Moved from the old page's
 * markup to the tokens; the words are the same.
 */
export function PaymentNote({ error, reference, onSessions, onHome }) {
  const stillConfirming = isStillConfirming(error);
  return (
    <div className={css.note} data-payment-note={stillConfirming ? 'confirming' : 'problem'}>
      <span className={clsx(css.mark, stillConfirming && css.isWaiting)} aria-hidden="true">
        <Icon name={stillConfirming ? 'clock-refresh' : 'alert-circle'} size={24} tone="current" />
      </span>
      <h1 className={css.h}>{noteHeading(error)}</h1>
      <p className={css.message}>{noteMessage(error)}</p>
      <div className={css.actions}>
        <Button size="lg" onPress={onSessions}>View my sessions</Button>
        <Button kind="quiet" size="lg" onPress={onHome}>Back to home</Button>
      </div>
      <p className={css.support}>
        {stillConfirming
          ? "If you were charged and don't see your session in a few minutes, "
          : 'If money was deducted from your account, '}
        write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        {' '}or call <a href={SUPPORT_TEL}>{SUPPORT_PHONE_INTL}</a>
        {reference ? (
          <>
            {' '}with reference <span className={css.ref}>{reference}</span>.
          </>
        ) : '.'}
      </p>
    </div>
  );
}

export default PaymentNote;
