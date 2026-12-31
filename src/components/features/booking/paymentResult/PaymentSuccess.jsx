'use client';

/**
 * /payment/success on Booking's own states (story 4.2, requirements 5–7; UX-24).
 * Reached when the booking flow hands over (payment.js finishPayment), from
 * AssessmentBookingModal and the held D3 checkout, and from Razorpay's successUrl.
 * The logic is usePaymentResult (moved unchanged); this file only draws it:
 *
 *   checking         Confirming (31 Dec design, Figma 10903:8013)
 *   confirmed        Booked and the session's ticket (10903:8038, 8065), which stays until
 *                    the client opens the session or closes it
 *   still confirming "Your bank is taking a while" (10903:8229)
 *   any other answer PaymentNote: the time was taken, or failed, with today's exits
 *
 * Nothing here says the payment went through unless the booking-status read
 * returned a confirmed session (no success without a confirmed order).
 *
 * Once that check has settled, the payment is counted for the ad platforms (story 6.1),
 * so the two never ask koott-b together; it asks again itself, and draws nothing.
 */

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { UNSAFE_PortalProvider } from 'react-aria';
import { reportPayment } from '@/analytics';
import { ConfirmingState } from '../states/ConfirmingState';
import { BookedState } from '../states/BookedState';
import { PendingState } from '../states/PendingState';
import { bookedSessionPath } from '../states/useBookedMoveOn';
import { PaymentNote, isStillConfirming } from './PaymentNote';
import { useBookedTicket } from './useBookedTicket';
import { usePaymentResult } from './usePaymentResult';
import css from './PaymentResult.module.css';

/** The order this page checked: the address's, else the copy an iPhone may need (usePaymentResult). */
function checkedOrder(paymentData) {
  if (paymentData?.orderId && paymentData.orderId !== 'N/A') return paymentData.orderId;
  try {
    return JSON.parse(sessionStorage.getItem('razorpay_payment') || 'null')?.razorpay_order_id || null;
  } catch (_) {
    return null;
  }
}

export function PaymentSuccess() {
  const rootRef = useRef(null);
  const router = useRouter();
  const r = usePaymentResult();

  const settled = Boolean(r.bookedSessionId || r.error);
  const orderId = settled ? checkedOrder(r.paymentData) : null;
  useEffect(() => { if (orderId) reportPayment(orderId); }, [orderId]);
  const ticket = useBookedTicket(r.bookedSessionId, orderId);

  // Confirming also in the server's page, before the first pass has run (r.loading): somebody
  // who has just paid never looks at an empty page while the scripts load.
  let body = <ConfirmingState />;
  if (!r.loading && r.bookedSessionId) {
    body = (
      <BookedState
        booked={r.bookedSessionId}
        ticket={ticket}
        onSession={() => router.replace(bookedSessionPath(r.bookedSessionId))}
        onClose={() => router.replace('/')}
      />
    );
  } else if (!r.loading && r.error && isStillConfirming(r.error)) {
    // "Check again" reads the booking again from the start, as opening the page does.
    body = (
      <div className={css.column}>
        <PendingState onCheck={() => window.location.reload()} onHome={() => router.push('/')} />
      </div>
    );
  } else if (!r.loading && r.error) {
    body = (
      <PaymentNote
        error={r.error}
        reference={r.paymentData?.orderId || r.paymentData?.paymentId}
        onSessions={() => router.push('/profile/sessions')}
        onHome={() => router.push('/')}
      />
    );
  }

  return (
    <div ref={rootRef} className={css.page} data-k-skin="dec12" data-payment-result="success">
      <UNSAFE_PortalProvider getContainer={() => rootRef.current}>{body}</UNSAFE_PortalProvider>
    </div>
  );
}

export default PaymentSuccess;
