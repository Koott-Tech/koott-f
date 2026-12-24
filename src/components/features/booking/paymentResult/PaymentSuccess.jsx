'use client';

/**
 * /payment/success on Booking's own states (story 4.2, requirements 5–7; UX-24).
 * Reached when the booking flow hands over (payment.js finishPayment), from
 * AssessmentBookingModal and the held D3 checkout, and from Razorpay's successUrl.
 * The logic is usePaymentResult (moved unchanged); this file only draws it:
 *
 *   checking         Confirming (Figma 7858:85895)
 *   confirmed        Booked, "Session booked" (7858:85923), then on to
 *                    /profile/sessions/<id> by itself (useBookedMoveOn, BookedExit)
 *   any other answer PaymentNote: still confirming, the time was taken, or failed,
 *                    with today's exits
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
import { BookedExit } from '../states/BookedExit';
import { useBookedMoveOn } from '../states/useBookedMoveOn';
import { PaymentNote } from './PaymentNote';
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
  const move = useBookedMoveOn({ booked: r.bookedSessionId, sessionId: r.bookedSessionId, router });

  const settled = Boolean(r.bookedSessionId || r.error);
  const orderId = settled ? checkedOrder(r.paymentData) : null;
  useEffect(() => { if (orderId) reportPayment(orderId); }, [orderId]);

  // Confirming also in the server's page, before the first pass has run (r.loading): somebody
  // who has just paid never looks at an empty page while the scripts load.
  let body = <ConfirmingState />;
  if (!r.loading && r.bookedSessionId) {
    body = (
      <BookedExit leaving={move.leaving} transition={move.transition}>
        <BookedState settled={move.settled} />
      </BookedExit>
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
