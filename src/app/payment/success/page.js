'use client';

import { Suspense } from 'react';
import { PaymentSuccess } from '@/components/features/booking/paymentResult/PaymentSuccess';
import { ConfirmingState } from '@/components/features/booking/states/ConfirmingState';

// Force dynamic rendering to bypass cache
export const dynamic = 'force-dynamic';

/**
 * /payment/success (story 4.2): Booking's Confirming, then Booked (or an outcome
 * that is not a booking), from features/booking/paymentResult. The logic lives in
 * usePaymentResult; this page only gives it the address (useSearchParams, so Suspense).
 */
export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div data-k-skin="dec12"><ConfirmingState /></div>}>
      <PaymentSuccess />
    </Suspense>
  );
}
