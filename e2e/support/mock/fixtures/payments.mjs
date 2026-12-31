// Paying for a booking, shaped as koott-b's paymentController answers:
//   POST /payment/create-order               → order for Razorpay checkout (test-mode key), priced
//                                              from the server's price, never the body's (12.1):
//                                              400 PRICE_NOT_SET / PRICE_MISMATCH as koott-b answers
//   POST /payment/hold-slot                  → { slotHeldUntil }: Review keeps the time while it is read
//   POST /payment/success                    → { sessionId, transactionId, razorpayPaymentId, amount }
//                                              and the new session is in the client's list
//   GET  /payment/booking-status/:orderId    → what the success page polls
//   POST /payment/failure                    → a failed attempt; the order stays open
//
// Razorpay itself is not reached: the journeys answer checkout.js with a stub (e2e/journeys/
// razorpay-stub.mjs) that calls the success handler with these test-mode ids, or fires
// payment.failed. The signature is not checked here; koott-b checks it (its own tests).

import { NOT_BOOKABLE, THERAPISTS, byId, hiddenById, isOff, psychologistPackages } from './therapists.mjs';
import { CLIENT_PROFILE } from './client.mjs';
import { FIXED_NOW_MS } from '../clock.mjs';
import { checkCoupon, couponFor } from './coupons.mjs';
import { findPlan, isBuyable } from './plans.mjs';
import { sessionUserOf } from '../session.mjs';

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

/** koott-b's plan-order refusals (story 8.2, koott-b planPurchaseService.MESSAGES). */
export const PLAN_PRICE_NOT_SET_MESSAGE = "This plan can't be bought online right now. Chat with us to buy it.";
export const COUPON_NOT_ALLOWED_MESSAGE = "Coupons can't be used on plans.";
/** The plan order's Razorpay ids (a plan order is its own order). */
export const PLAN_ORDER_ID = 'order_E2ePlanOrder0001';
export const PLAN_PURCHASE_ID = 'c0ffee00-8282-4a1b-9c08-000000000001';

/**
 * POST /payment/create-order with `planSlug` (or `planId`): a plan order, as koott-b's
 * paymentController.createPlanOrder (story 8.2, koott-b 5e34ac5). Signed-in clients
 * only; the plan read here (any status); not buyable or unknown → 400 PRICE_NOT_SET;
 * a coupon → 400 COUPON_NOT_ALLOWED; a body amount more than ₹0.01 from the plan's
 * price (or none) → 400 PRICE_MISMATCH. Razorpay is asked for the plan's price (then
 * GST as for sessions); no therapist, slot or hold.
 */
function createPlanOrder(ctx, b) {
  const { user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, message: 'Please log in to continue.' });
  const plan = findPlan(ctx.state, b.planSlug || b.planId);
  const price = plan ? Number(plan.price) : NaN;
  if (!plan || !isBuyable(plan) || !(price > 0)) {
    return ctx.raw(400, { success: false, message: PLAN_PRICE_NOT_SET_MESSAGE, code: 'PRICE_NOT_SET' });
  }
  if (b.couponCode !== undefined && b.couponCode !== null && String(b.couponCode).trim() !== '') {
    return ctx.raw(400, { success: false, message: COUPON_NOT_ALLOWED_MESSAGE, code: 'COUPON_NOT_ALLOWED' });
  }
  if (!(Math.abs(Number(b.amount) - price) <= 0.01)) {
    return ctx.raw(400, { success: false, message: PRICE_MISMATCH_MESSAGE, error: 'PRICE_MISMATCH', code: 'PRICE_MISMATCH', expectedPrice: price });
  }
  const setting = taxSetting(ctx);
  const { amount, taxAmount } = taxFor(price, setting);
  ctx.state.order = {
    kind: 'plan', orderId: PLAN_ORDER_ID, amount, status: 'pending', clientId: user.profile?.id || user.id,
    plan: { id: plan.id, slug: plan.slug, name: plan.name, session_count: plan.session_count, validity_days: plan.validity_days, therapist_types: [...(plan.therapist_types || [])], price },
  };
  return {
    paymentId: 'e2e-plan-payment-0001',
    transactionId: 'TXN_E2E_PLAN_0001',
    orderId: PLAN_ORDER_ID,
    amount,
    amountInPaise: Math.round(amount * 100),
    originalAmount: price,
    discountAmount: 0,
    couponCode: null,
    subtotal: price,
    taxAmount,
    taxRatePercent: setting.mode === 'off' ? 0 : setting.ratePercent,
    taxMode: setting.mode,
    currency: 'INR',
    keyId: TEST_KEY_ID,
    name: 'Koott',
    description: `Plan - ${plan.name}`,
    prefill: { name: b.clientName || '', email: b.clientEmail || '', contact: b.clientPhone || '' },
    notes: { kind: 'plan', planId: plan.id, planSlug: plan.slug, planSessions: plan.session_count, planValidityDays: plan.validity_days },
    slotHeldUntil: null,
    plan: { slug: plan.slug, name: plan.name, session_count: plan.session_count, validity_days: plan.validity_days },
    theme: { color: '#3b82f6' },
  };
}

/**
 * The plan purchase a confirmed plan payment grants, once (koott-b
 * planPurchaseService.grantPlanPurchase): a client package with the plan, no
 * therapist, its sessions and an end date = payment time + validity. A replay
 * answers the same purchase. Kept in state.planPurchases (GET /clients/packages).
 */
function grantPlan(ctx, o) {
  const have = (ctx.state.planPurchases || []).find((p) => p.payment_order_id === o.orderId);
  if (have) return have;
  const at = FIXED_NOW_MS;
  const expires = new Date(at + o.plan.validity_days * 864e5).toISOString();
  const row = {
    id: PLAN_PURCHASE_ID,
    payment_order_id: o.orderId, // the mock's own link (koott-b's payment_id is never answered)
    package_id: null,
    plan_id: o.plan.id,
    plan_name: o.plan.name,
    plan_slug: o.plan.slug,
    plan_therapist_types: o.plan.therapist_types,
    psychologist_id: null,
    psychologist: null,
    total_sessions: o.plan.session_count,
    remaining_sessions: o.plan.session_count,
    remaining_sessions_for_booking: o.plan.session_count,
    completed_sessions: 0,
    validity_days: o.plan.validity_days,
    valid_until: expires,
    expires_at: expires,
    purchased_at: new Date(at).toISOString(),
    price: o.plan.price,
    total_amount: o.amount,
    amount_paid: o.amount,
    currency: 'INR',
    package: null,
  };
  ctx.state.planPurchases = [row, ...(ctx.state.planPurchases || [])];
  return row;
}

/** How long koott-b keeps a time for a client reading Review (holdSlotController.js). */
export const REVIEW_HOLD_MINUTES = 15;
const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));

/** POST /payment/hold-slot → data. A signed-in client only; no order and no money. */
export function holdSlot(ctx) {
  const b = ctx.body || {};
  const { user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, message: 'Please log in to continue.' });
  if (!isUuid(b.psychologistId) || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.scheduledDate || '')) || !/^\d{1,2}:\d{2}$/.test(String(b.scheduledTime || ''))) {
    return ctx.raw(400, { success: false, message: 'Please pick a valid date and time.' });
  }
  const t = byId(b.psychologistId);
  if (!t || hiddenById(t.id) || isOff(t, ctx.state)) return ctx.raw(404, NOT_BOOKABLE);
  if (b.sessionMinutes != null && ![15, 30, 50, 80].includes(Number(b.sessionMinutes))) {
    return ctx.raw(400, { success: false, message: 'This session length is not offered.' });
  }
  if (b.packageId && serverPrice(t, b.packageId).invalid) return ctx.raw(400, { success: false, message: 'Invalid package selected' });
  return { slotHeldUntil: new Date(FIXED_NOW_MS + REVIEW_HOLD_MINUTES * 60_000).toISOString() };
}

/** POST /payment/create-order → data */
export function createOrder(ctx) {
  const b = ctx.body || {};
  if (b.planSlug || b.planId) return createPlanOrder(ctx, b);
  const t = byId(b.psychologistId);
  if (t && (hiddenById(t.id) || isOff(t, ctx.state))) return ctx.raw(404, NOT_BOOKABLE);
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
  if (o.kind === 'plan') {
    // A plan payment grants the plan once; a replay answers the same purchase (koott-b 5e34ac5).
    const row = grantPlan(ctx, o);
    return ctx.raw(200, {
      success: true,
      message: 'Payment successful and plan granted',
      data: {
        planPurchase: { clientPackageId: row.id, planId: row.plan_id, expiresAt: row.expires_at },
        transactionId: 'TXN_E2E_PLAN_0001', razorpayPaymentId: b.razorpay_payment_id, amount: o.amount,
      },
    });
  }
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

/**
 * GET /payment/booking-status/:orderId → data, as everybody but the booking's own client gets it
 * (story 6.1): without the time and the Meet link, which the site must never need here.
 */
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
      id: BOOKED_SESSION_ID, status: 'booked', session_type: 'individual', package_id: null,
    } : null,
    slotDetails: { psychologistId: o.psychologistId },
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
