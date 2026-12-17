/** @jest-environment jsdom */
/**
 * H89: a coupon kept across a plan change. koott-b's create-order checks `amount`
 * against the plan's server price, re-validates the code against that price
 * (couponService.validateCoupon: percent or flat, the cap, the minimum order, never
 * below zero, round to paise), then adds GST on what is left (utils/tax.js). Review's
 * bill (bookingBill with the hook's `coupon`) must equal that charge after any plan
 * change, including after Back from a failed payment; a code that no longer holds is
 * dropped with koott-b's own reason, as an invalid code is today.
 *
 * `serverValidate` below is koott-b's computeDiscount + the minimum-order check, line
 * for line; `serverCharge` is create-order's money lines (amount check, coupon, GST).
 */
import { act, renderHook } from '@testing-library/react';
import { bookingBill, taxFor } from '@/lib/bookingPrice';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { checkCoupon: jest.fn(), reportFailure: jest.fn(() => Promise.resolve()) },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn() },
}));
jest.mock('../payment', () => ({ loadRazorpay: jest.fn(() => Promise.resolve()), confirmPayment: jest.fn() }));

const { checkoutApi, paymentApi } = require('../../../../lib/api/client');
const { usePayment } = require('../usePayment');

const SLOT = { startsAt: '2026-12-09T09:30:00.000Z' };
const SINGLE = { id: 'pkg-1', price: 1500, package_type: 'individual', session_count: 1 };
const SIX = { id: 'pkg-6', price: 8100, package_type: 'package_6', session_count: 6 };
let PLANS;
const GST = { mode: 'added', ratePercent: 18 };

/* The server's coupons: a flat one, and a percentage with a cap and a minimum order. */
const COUPONS = {
  FIRSTSTEP: { code: 'FIRSTSTEP', discount_type: 'fixed', discount_value: 200, max_discount_amount: null, min_order_amount: 0 },
  PACK10: { code: 'PACK10', discount_type: 'percentage', discount_value: 10, max_discount_amount: 500, min_order_amount: 3000 },
  ODD7: { code: 'ODD7', discount_type: 'percentage', discount_value: 7.5, max_discount_amount: null, min_order_amount: 0 },
};
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
function serverValidate(code, amount) {
  const c = COUPONS[String(code || '').trim().toUpperCase()];
  if (!c) return { valid: false, reason: 'That coupon code is not recognised.' };
  const orderAmount = Number(amount) || 0;
  if (c.min_order_amount > 0 && orderAmount < c.min_order_amount) {
    return { valid: false, reason: `This coupon needs a minimum order of ₹${c.min_order_amount}.` };
  }
  let discount = c.discount_type === 'fixed' ? c.discount_value : (orderAmount * c.discount_value) / 100;
  if (c.discount_type !== 'fixed' && c.max_discount_amount != null && discount > c.max_discount_amount) discount = c.max_discount_amount;
  discount = Math.min(Math.max(discount, 0), orderAmount);
  if (round2(discount) <= 0) return { valid: false, reason: 'That coupon does not apply to this booking.' };
  return { valid: true, code: c.code, originalAmount: round2(orderAmount), discountAmount: round2(discount), finalAmount: round2(orderAmount - discount) };
}
/** create-order's charge for a body, in rupees (or its refusal). */
function serverCharge(body, tax) {
  const price = PLANS[body.packageId].price;
  if (!(Math.abs(Number(body.amount) - price) <= 0.01)) return { refused: 'PRICE_MISMATCH' };
  let chargeable = price;
  if (body.couponCode) {
    const r = serverValidate(body.couponCode, price);
    if (!r.valid) return { refused: 'COUPON_INVALID' };
    chargeable = r.finalAmount;
  }
  return { amount: taxFor(chargeable, tax).total };
}
const answer = (json) => ({ ok: true, json: () => Promise.resolve(json) });
const validateAnswer = ({ code, amount }) => {
  const r = serverValidate(code, amount);
  return r.valid
    ? answer({ success: true, data: { code: r.code, label: 'off', originalAmount: r.originalAmount, discountAmount: r.discountAmount, finalAmount: r.finalAmount } })
    : answer({ success: false, message: r.reason });
};

let opened;
class FakeRazorpay {
  constructor(options) { this.options = options; this.handlers = {}; opened.push(this); }
  on(event, fn) { this.handlers[event] = fn; return this; }
  open() {}
  fail() { this.handlers['payment.failed']({ error: { code: 'BAD_REQUEST_ERROR', reason: 'payment_failed', description: 'Declined', metadata: {} } }); }
}

function setup(over = {}) {
  const props = {
    therapist: { id: 't-1' }, name: 'Meera Nair', unitPrice: 1500, slot: SLOT, plan: SINGLE, kind: 'individual',
    about: { name: 'Asha Menon', email: 'asha@e2e.test', year: '1990' }, verified: null, accountPhone: '+919999999999',
    sessionMode: 'video', sessionPlace: 'online', who: 'myself', someone: {},
    packageParam: null, authLoading: false, signedIn: true, isAuthenticated: () => true, user: { role: 'client' },
    setKind: jest.fn(), setPlan: jest.fn(), setStep: jest.fn(), setAuthFor: jest.fn(), setAuthOpen: jest.fn(),
    forgetVerified: jest.fn(), step: 4, onSlotTaken: jest.fn(),
    ...over,
  };
  const hook = renderHook((p) => usePayment(p), { initialProps: props });
  return { ...hook, props };
}
/** Review's bill, as BookingFlow draws it from the hook. */
const billOf = (current, plan, tax = null) => bookingBill({
  price: plan.price, unit: 1500, sessions: plan.session_count, coupon: current.coupon, tax,
});
const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
async function applyCode(result, code, amount) {
  act(() => { result.current.setCouponText(code); });
  let ok;
  await act(async () => { ok = await result.current.applyCoupon(amount); });
  return ok;
}
async function payAndCharge(result, tax = null) {
  await act(async () => { await result.current.pay(); });
  const body = paymentApi.createPaymentOrder.mock.calls.at(-1)[0];
  return { body, charge: serverCharge(body, tax) };
}

beforeEach(() => {
  PLANS = { [SINGLE.id]: SINGLE, [SIX.id]: SIX };
  jest.clearAllMocks();
  opened = [];
  window.Razorpay = FakeRazorpay;
  checkoutApi.checkCoupon.mockImplementation((b) => Promise.resolve(validateAnswer(b)));
  paymentApi.createPaymentOrder.mockImplementation(() => Promise.resolve({ success: true, data: { orderId: 'order_1', amountInPaise: 1, slotHeldUntil: null } }));
});
afterEach(() => { delete window.Razorpay; });

test('coupon kept, single → 6-session pack: the bill total equals what create-order charges', async () => {
  const { result, rerender, props } = setup();
  expect(await applyCode(result, 'FIRSTSTEP', 1500)).toBe(true);
  expect(billOf(result.current, SINGLE).total).toBe(1300);

  rerender({ ...props, plan: SIX });
  await flush();
  expect(checkoutApi.checkCoupon).toHaveBeenLastCalledWith({ code: 'FIRSTSTEP', amount: 8100 });
  const bill = billOf(result.current, SIX);
  const { body, charge } = await payAndCharge(result);
  expect(body).toMatchObject({ amount: 8100, packageId: SIX.id, couponCode: 'FIRSTSTEP' });
  expect(charge.amount).toBe(7900);
  expect(bill.total).toBe(charge.amount);
  expect(bill.couponDiscount).toBe(200);
});

test('a capped percentage, with GST added: single ↔ pack, the bill follows the server each way', async () => {
  const { result, rerender, props } = setup({ plan: SIX });
  expect(await applyCode(result, 'PACK10', 8100)).toBe(true);
  // 10% of 8100 = 810, capped at 500; GST 18% on 7600.
  let bill = billOf(result.current, SIX, GST);
  let { charge } = await payAndCharge(result, GST);
  expect(bill.total).toBe(charge.amount);
  expect(charge.amount).toBe(8968);

  // 7.5% on a single: rounding to paise on both sides.
  act(() => { result.current.removeCoupon(); });
  expect(await applyCode(result, 'ODD7', 8100)).toBe(true);
  PLANS[SINGLE.id] = { ...SINGLE, price: 1499 };
  rerender({ ...props, plan: PLANS[SINGLE.id] });
  await flush();
  bill = billOf(result.current, PLANS[SINGLE.id], GST);
  ({ charge } = await payAndCharge(result, GST));
  expect(bill.couponDiscount).toBe(112.43); // 7.5% of 1499 = 112.425 → 112.43
  expect(bill.total).toBe(charge.amount);
});

test('a code that no longer holds for the new plan is dropped with koott-b\'s reason; the order carries no code', async () => {
  const { result, rerender, props } = setup({ plan: SIX });
  expect(await applyCode(result, 'PACK10', 8100)).toBe(true);
  rerender({ ...props, plan: SINGLE });
  await flush();
  expect(result.current.coupon).toBeNull();
  expect(result.current.heldCoupon).toBeNull();
  expect(result.current.couponNote).toBe('This coupon needs a minimum order of ₹3000.');
  const bill = billOf(result.current, SINGLE);
  const { body, charge } = await payAndCharge(result);
  expect(body.couponCode).toBeUndefined();
  expect(bill.total).toBe(charge.amount);
  expect(charge.amount).toBe(1500);
});

test('while the code is re-checked the bill never shows the old plan\'s coupon, and Pay waits', async () => {
  let release;
  const { result, rerender, props } = setup();
  expect(await applyCode(result, 'FIRSTSTEP', 1500)).toBe(true);
  checkoutApi.checkCoupon.mockImplementationOnce((b) => new Promise((r) => { release = () => r(validateAnswer(b)); }));
  rerender({ ...props, plan: SIX });
  expect(result.current.couponChecking).toBe(true);
  expect(result.current.coupon).toBeNull(); // not the single's ₹1,300 answer
  expect(result.current.heldCoupon?.code).toBe('FIRSTSTEP'); // the card still says it is applied
  await act(async () => { release(); });
  expect(result.current.couponChecking).toBe(false);
  expect(billOf(result.current, SIX).total).toBe(7900);
});

test('an answer for an earlier plan that lands late is ignored', async () => {
  const releases = [];
  const { result, rerender, props } = setup({ plan: SIX });
  expect(await applyCode(result, 'PACK10', 8100)).toBe(true);
  checkoutApi.checkCoupon.mockImplementation((b) => new Promise((r) => { releases.push(() => r(validateAnswer(b))); }));
  const BIG = { ...SIX, id: 'pkg-6b', price: 9000 };
  PLANS[BIG.id] = BIG;
  rerender({ ...props, plan: { ...SIX, price: 8200 } }); // a re-priced pack: a check starts…
  rerender({ ...props, plan: BIG }); // …and another plan before it answers
  await act(async () => { releases[1](); });
  await act(async () => { releases[0](); });
  expect(result.current.coupon).toMatchObject({ code: 'PACK10', finalAmount: 8500 });
  const bill = billOf(result.current, BIG);
  const { charge } = await payAndCharge(result);
  expect(bill.total).toBe(charge.amount);
});

test('the check fails to reach koott-b: the code is dropped with today\'s line, never charged unseen', async () => {
  const { result, rerender, props } = setup();
  expect(await applyCode(result, 'FIRSTSTEP', 1500)).toBe(true);
  checkoutApi.checkCoupon.mockImplementationOnce(() => Promise.reject(new Error('offline')));
  rerender({ ...props, plan: SIX });
  await flush();
  expect(result.current.coupon).toBeNull();
  expect(result.current.couponNote).toBe('We could not check that code just now.');
  const { body, charge } = await payAndCharge(result);
  expect(body.couponCode).toBeUndefined();
  expect(billOf(result.current, SIX).total).toBe(charge.amount);
});

test('after a declined card and Back to Review, a plan change re-checks the code before paying again', async () => {
  const { result, rerender, props } = setup();
  expect(await applyCode(result, 'FIRSTSTEP', 1500)).toBe(true);
  await act(async () => { await result.current.pay(); });
  await act(async () => { opened.at(-1).fail(); });
  expect(result.current.payFailed).toBeTruthy();
  act(() => { result.current.closeFailed(); });
  rerender({ ...props, plan: SIX });
  await flush();
  const bill = billOf(result.current, SIX);
  const { body, charge } = await payAndCharge(result);
  expect(body.couponCode).toBe('FIRSTSTEP');
  expect(bill.total).toBe(charge.amount);
  expect(charge.amount).toBe(7900);
});

test('applying and removing a code clears an earlier "dropped" note', async () => {
  const { result, rerender, props } = setup({ plan: SIX });
  expect(await applyCode(result, 'PACK10', 8100)).toBe(true);
  rerender({ ...props, plan: SINGLE });
  await flush();
  expect(result.current.couponNote).not.toBe('');
  expect(await applyCode(result, 'FIRSTSTEP', 1500)).toBe(true);
  expect(result.current.couponNote).toBe('');
});
