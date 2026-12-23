'use client';

/**
 * /payment/failure on Booking's Failed state (story 4.2, requirement 8; UX-24, B9).
 * Reached only from Razorpay's configured failureUrl (through app/api/payment/result)
 * and old links. It does not know the hold, so it shows no slot and no countdown,
 * and no longer says the slot was released (koott-b keeps the hold, slot_locks).
 *
 * One action, "Try again": to /book/<slug> when the booking-status read for the
 * order names a listed therapist (the browser's draft restores the choices), else to
 * the listing. The postMessage to a parent window (a modal checkout) and to an
 * opener (reload, then close) is today's, unchanged.
 */

import { useEffect, useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { paymentApi } from '@/lib/api/client';
import { publicApi } from '@/lib/api/public';
import { isBookable } from '@/lib/notBookable';
import { therapistSlug } from '@/lib/therapistSlug';
import { FailedState } from '../states/FailedState';
import css from './PaymentResult.module.css';

export const LISTING_PATH = '/book-malayali-psychologists';

const rowsOf = (json) => {
  const d = json?.data ?? json?.message ?? json;
  return d?.psychologists || (Array.isArray(d) ? d : []);
};

/**
 * Where "Try again" goes: /book/<the therapist's name slug> when the booking-status
 * answer names a therapist on the public list who takes bookings (BookingFlow matches the name slug),
 * else the listing.
 */
export function retryHrefFor(status, list) {
  const id = status?.data?.slotDetails?.psychologistId;
  if (!id) return LISTING_PATH;
  const t = rowsOf(list).find((x) => x && String(x.id) === String(id));
  const slug = t && isBookable(t) ? therapistSlug(t) : '';
  return slug ? `/book/${slug}` : LISTING_PATH;
}

/** The address's order id and error, and today's messages to a parent or opener window. */
function announceFailure() {
  try {
    // Get URL parameters safely
    const urlParams = new URLSearchParams(window.location.search);
    const razorpay_order_id = urlParams.get('razorpay_order_id');
    const error_description = urlParams.get('error_description');
    const error_reason = urlParams.get('error_reason');

    if (razorpay_order_id) {
      const details = {
        orderId: razorpay_order_id,
        errorMessage: error_description || error_reason || 'Payment failed'
      };

      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'RAZORPAY_PAYMENT_RESULT',
            status: 'failure',
            payload: details
          },
          window.location.origin
        );
      }

      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage(
            {
              type: 'RAZORPAY_PAYMENT_REFRESH',
              status: 'failure',
              payload: details
            },
            window.location.origin
          );
        } catch (postMessageErr) {
          console.warn('Unable to postMessage to opener on failure:', postMessageErr);
        }

        try {
          window.opener.location.reload();
        } catch (reloadErr) {
          console.warn('Unable to reload opener window on failure:', reloadErr);
        }

        setTimeout(() => {
          window.close();
        }, 1000);
      }
    }
    return razorpay_order_id;
  } catch (err) {
    console.error('❌ Error parsing payment response:', err);
    return null;
  }
}

export function PaymentFailure() {
  const rootRef = useRef(null);
  const [retryHref, setRetryHref] = useState(LISTING_PATH);

  useEffect(() => {
    const orderId = announceFailure();
    if (!orderId) return undefined;
    let off = false;
    (async () => {
      try {
        const status = await paymentApi.getBookingStatusByOrderId(orderId);
        if (!status?.data?.slotDetails?.psychologistId) return;
        const list = await publicApi.therapists.all();
        if (!off) setRetryHref(retryHrefFor(status, list));
      } catch (_) { /* the listing stays the way back */ }
    })();
    return () => { off = true; };
  }, []);

  return (
    <div ref={rootRef} className={css.page} data-k-skin="dec12" data-payment-result="failure">
      <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
        <div className={css.column}>
          <FailedState retryHref={retryHref} />
        </div>
      </UNSAFE_PortalProvider>
    </div>
  );
}

export default PaymentFailure;
