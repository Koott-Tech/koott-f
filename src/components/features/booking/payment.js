/**
 * The money path's three helpers, moved unchanged from BookingFlow.jsx (story 3.3,
 * Boundaries: the order, the Razorpay options, the confirm and the /payment/success
 * hand-off behave exactly as before).
 */

import { sheetHistory } from '@/lib/sheetHistory';
import { checkoutApi } from '@/lib/api/client';

// Loaded once, ahead of time on the review step, so "Proceed to pay" never waits for it.
let razorpayScript = null;
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayScript) {
    razorpayScript = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = resolve;
      s.onerror = () => {
        razorpayScript = null;
        reject(new Error('We could not load the payment window. Please check your connection.'));
      };
      document.body.appendChild(s);
    });
  }
  return razorpayScript;
}

/**
 * After Razorpay says paid: keep a copy for the success page (iPhone Safari can
 * drop the query string), start the server confirmation — which creates the
 * session — and hand over to the success page. The webhook remains the backstop.
 */
export async function finishPayment(resp) {
  const ids = {
    razorpay_order_id: resp.razorpay_order_id,
    razorpay_payment_id: resp.razorpay_payment_id,
    razorpay_signature: resp.razorpay_signature,
  };
  try {
    sessionStorage.setItem('razorpay_payment', JSON.stringify({ ...ids, timestamp: Date.now() }));
  } catch (_) { /* private mode — the query string still carries them */ }

  // Confirm in the background — keepalive lets the request finish across the page
  // change — and go to the success page at once; it polls until the booking is in.
  checkoutApi.confirm(ids, { keepalive: true }).catch(() => {});

  // In booking's place: Back must not open a booking that is already paid.
  sheetHistory.replaceDocument(`/payment/success?razorpay_order_id=${encodeURIComponent(ids.razorpay_order_id)}`
    + `&razorpay_payment_id=${encodeURIComponent(ids.razorpay_payment_id)}`
    + `&razorpay_signature=${encodeURIComponent(ids.razorpay_signature)}`);
}

/**
 * After Razorpay says paid: confirm with the server here (the booking is saved in a
 * second or two; Meet link, emails and WhatsApp follow in the background) and show
 * "Session booked" without leaving the page. If that does not answer in time, hand
 * over to the success page as before, which keeps checking (the webhook is the backstop).
 * Returns { ok, sessionId } | { taken, message } | null (handed over).
 */
export async function confirmPayment(resp) {
  const ids = {
    razorpay_order_id: resp.razorpay_order_id,
    razorpay_payment_id: resp.razorpay_payment_id,
    razorpay_signature: resp.razorpay_signature,
  };
  try {
    sessionStorage.setItem('razorpay_payment', JSON.stringify({ ...ids, timestamp: Date.now() }));
  } catch (_) { /* private mode */ }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await checkoutApi.confirm(ids, { signal: ctrl.signal });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success !== false && json.data?.sessionId) return { ok: true, sessionId: json.data.sessionId };
    if (res.status === 409 && json.code === 'SLOT_ALREADY_BOOKED') {
      return { taken: true, message: json.message || 'That time was just booked by someone else. Your payment is being refunded.' };
    }
  } catch (_) { /* slow or offline: the success page takes over */ } finally {
    clearTimeout(timer);
  }
  finishPayment(resp);
  return null;
}
