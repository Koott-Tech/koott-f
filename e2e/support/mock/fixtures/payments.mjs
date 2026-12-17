// Paying for a booking, shaped as koott-b's paymentController answers:
//   POST /payment/create-order               → order for Razorpay checkout (test-mode key), priced
//                                              from the server's price, never the body's (12.1):
//                                              400 PRICE_NOT_SET / PRICE_MISMATCH as koott-b answers
//   POST /payment/success                    → { sessionId, transactionId, razorpayPaymentId, amount }
//                                              and the new session is in the client's list
//   GET  /payment/booking-status/:orderId    → what the success page polls
//   POST /payment/failure                    → a failed attempt; the order stays open
//
// Razorpay itself is not reached: the journeys answer checkout.js with a stub (e2e/journeys/
// razorpay-stub.mjs) that calls the success handler with these test-mode ids, or fires
// payment.failed. The signature is not checked here; koott-b checks it (its own tests).

import { THERAPISTS, byId, psychologistPackages } from './therapists.mjs';
import { CLIENT_PROFILE } from './client.mjs';
import { FIXED_NOW_MS } from '../clock.mjs';
import { checkCoupon, couponFor } from './coupons.mjs';

export const ORDER_ID = 'order_E2eTestMode0001';
export const PAYMENT_ID = 'pay_E2eTestMode0001';
export const TEST_SIGNATURE = 'e2e_test_mode_signature';
export const TEST_KEY_ID = 'rzp_test_e2e00000000000';
/** The session the booking journey creates. */
export const BOOKED_SESSION_ID = 'b7e1c2d4-3333-4c2d-9e03-0000000000b1';

const who = (t) => ({
  id: t.id, first_name: t.first_name, last_name: t.last_name, designation: t.designation,
  cover_image_url: t.cover_image_url, area_of_expertise: t.area_of_expertise,
});

/**
 * koott-b's parseBookingFor (utils/bookingFor.js, story 3.14): absent is null (Myself);
 * else name 1–80, relationship 1–40, age a whole number 0–120; anything else is a 400.
 */
const BOOKING_FOR_MESSAGE = 'Check the name, relationship and age, then try again.';
function parseBookingFor(v) {
  if (v === undefined || v === null) return { value: null };
  if (typeof v !== 'object' || Array.isArray(v)) return { error: true };
  const text = (x, max) => (typeof x === 'string' && [...x.trim()].length >= 1 && [...x.trim()].length <= max ? x.trim() : null);
  const age = typeof v.age === 'number' ? v.age : (typeof v.age === 'string' && /^\s*\d{1,3}\s*$/.test(v.age) ? Number(v.age) : null);
  const name = text(v.name, 80);
  const relationship = text(v.relationship, 40);
  if (!name || !relationship || !Number.isInteger(age) || age < 0 || age > 120) return { error: true };
  return { value: { name, relationship, age } };
}

/** The GST setting the mock charges by: off unless a test sets ctx.state.tax (GET /public/tax). */
export function taxSetting(ctx) {
  return ctx?.state?.tax || { mode: 'off', ratePercent: 0 };
}

/** koott-b's taxFor (utils/tax.js): whole paise, half up. */
function taxFor(subtotal, { mode, ratePercent }) {
  const paise = Math.round(subtotal * 100);
  if (mode === 'added') {
    const tax = Math.round((paise * ratePercent) / 100);
    return { amount: (paise + tax) / 100, taxAmount: tax / 100 };
  }
  if (mode === 'included') {
    const tax = paise - Math.round((paise * 100) / (100 + ratePercent));
    return { amount: subtotal, taxAmount: tax / 100 };
  }
  return { amount: subtotal, taxAmount: 0 };
}

/** koott-b's create-order refusals (story 12.1, koott-b 5f85f38). */
export const PRICE_NOT_SET_MESSAGE = "This session can't be booked online right now. Chat with us to book.";
export const PRICE_MISMATCH_MESSAGE = 'Payment amount does not match selected package/session price. Please refresh and try again.';

/** The server's price: the package's price, else the therapist's session price (null: none). */
function serverPrice(t, packageId) {
  if (packageId) {
    const p = psychologistPackages(t.id).packages.find((x) => x.id === packageId);
    return p ? { price: Number(p.price) } : { invalid: true };
  }
  return { price: Number(t.price) };
}

/** POST /payment/create-order → data */
export function createOrder(ctx) {
  const b = ctx.body || {};
  const t = byId(b.psychologistId);
  if (!t || !b.scheduledDate || !b.scheduledTime) return ctx.raw(400, { success: false, message: 'Missing booking details.' });
  const bookingFor = parseBookingFor(b.bookingFor);
  if (bookingFor.error) return ctx.raw(400, { success: false, message: BOOKING_FOR_MESSAGE, code: 'BOOKING_FOR_INVALID' });
  const server = serverPrice(t, b.packageId);
  if (server.invalid) return ctx.raw(400, { success: false, message: 'Invalid package selected' });
  if (!Number.isFinite(server.price) || server.price <= 0) {
    return ctx.raw(400, { success: false, message: PRICE_NOT_SET_MESSAGE, code: 'PRICE_NOT_SET' });
  }
  if (!(Math.abs(Number(b.amount) - server.price) <= 0.01)) {
    return ctx.raw(400, { success: false, message: PRICE_MISMATCH_MESSAGE, error: 'PRICE_MISMATCH', code: 'PRICE_MISMATCH', expectedPrice: server.price });
  }
  // Charged from the server's price, then the coupon; the body's amount is only compared.
  // A code that doesn't hold at this price is refused, as koott-b does (never charged in full).
  const check = b.couponCode ? checkCoupon(b.couponCode, server.price) : null;
  if (check && !check.valid) return ctx.raw(400, { success: false, message: check.reason, code: 'COUPON_INVALID' });
  const coupon = b.couponCode ? couponFor(b.couponCode, server.price) : null;
  const subtotal = coupon ? coupon.finalAmount : server.price;
  const setting = taxSetting(ctx);
  const { amount, taxAmount } = taxFor(subtotal, setting);
  ctx.state.order = { ...b, bookingFor: bookingFor.value, orderId: ORDER_ID, amount, status: 'pending' };
  return {
    paymentId: 'e2e-payment-0001',
    transactionId: 'TXN_E2E_0001',
    orderId: ORDER_ID,
    amount,
    amountInPaise: Math.round(amount * 100),
    originalAmount: coupon ? coupon.originalAmount : server.price,
    discountAmount: coupon ? coupon.discountAmount : 0,
    couponCode: coupon ? coupon.code : null,
    subtotal,
    taxAmount,
    taxRatePercent: setting.mode === 'off' ? 0 : setting.ratePercent,
    taxMode: setting.mode,
    currency: 'INR',
    keyId: TEST_KEY_ID,
    name: 'Koott',
    description: `Therapy Session - ${b.sessionType || 'Individual Session'}`,
    prefill: { name: b.clientName || '', email: b.clientEmail || '', contact: b.clientPhone || '' },
    notes: { scheduledDate: b.scheduledDate, scheduledTime: b.scheduledTime, psychologistId: t.id },
    slotHeldUntil: new Date(FIXED_NOW_MS + 10 * 60_000).toISOString(),
    theme: { color: '#3b82f6' },
  };
}

/** POST /payment/success → data; the booked session joins the client's sessions. */
export function paymentSuccess(ctx) {
  const b = ctx.body || {};
  const o = ctx.state.order;
  if (!b.razorpay_order_id || !b.razorpay_payment_id || !b.razorpay_signature) {
    return ctx.raw(400, { success: false, message: 'Missing payment verification details' });
  }
  if (!o || o.orderId !== b.razorpay_order_id) return ctx.raw(404, { success: false, message: 'Payment record not found' });
  o.status = 'success';
  const t = byId(o.psychologistId) || THERAPISTS[0];
  ctx.state.addedSessions = [
    ...(ctx.state.addedSessions || []).filter((s) => s.id !== BOOKED_SESSION_ID),
    {
      id: BOOKED_SESSION_ID,
      client_id: CLIENT_PROFILE.id,
      status: 'booked',
      scheduled_date: o.scheduledDate,
      scheduled_time: o.scheduledTime,
      psychologist_id: t.id,
      psychologist: who(t),
      session_type: 'individual',
      type: 'individual',
      session_place: o.sessionPlace || 'online',
      session_mode: o.sessionMode || null,
      price: o.amount,
      amount: o.amount,
      discount_amount: 0,
      coupon_code: null,
      rating: null,
      feedback: null,
      package_id: null,
      package_group_id: null,
      google_meet_link: null,
      created_at: new Date(FIXED_NOW_MS).toISOString(),
      booking_created_at: new Date(FIXED_NOW_MS).toISOString(),
    },
  ];
  return ctx.raw(200, {
    success: true,
    message: 'Payment successful and session created',
    data: { sessionId: BOOKED_SESSION_ID, transactionId: 'TXN_E2E_0001', razorpayPaymentId: b.razorpay_payment_id, amount: o.amount },
  });
}

/** GET /payment/booking-status/:orderId → data */
export function bookingStatus(ctx) {
  const o = ctx.state.order;
  if (!o || o.orderId !== ctx.params.orderId) return ctx.raw(404, { success: false, message: 'Order not found', status: 'NOT_FOUND' });
  const done = o.status === 'success';
  return {
    orderId: o.orderId,
    status: done ? 'COMPLETED' : o.status === 'failed' ? 'FAILED' : 'PAYMENT_PENDING',
    slotLockStatus: null,
    message: done ? 'Booking confirmed' : 'Waiting for payment',
    failureReason: null,
    payment: { id: 'e2e-payment-0001', status: o.status, amount: o.amount },
    session: done ? {
      id: BOOKED_SESSION_ID, status: 'booked', scheduledDate: o.scheduledDate, scheduledTime: o.scheduledTime,
      meetLink: null, session_type: 'individual', package_id: null,
    } : null,
    slotDetails: { psychologistId: o.psychologistId, scheduledDate: o.scheduledDate, scheduledTime: o.scheduledTime },
  };
}

/** POST /payment/failure → a failed attempt is recorded; the order stays open for a retry. */
export function paymentFailure(ctx) {
  const o = ctx.state.order;
  if (!ctx.body?.razorpay_order_id) return ctx.raw(400, { success: false, message: 'Missing order ID in failure response' });
  if (!o || o.orderId !== ctx.body.razorpay_order_id) return ctx.raw(404, { success: false, message: 'Payment record not found' });
  o.failedAttempts = (o.failedAttempts || 0) + 1;
  return { transactionId: 'TXN_E2E_0001', orderId: o.orderId };
}
