/** @jest-environment jsdom */
/**
 * Story 4.3: a failed payment has a way back.
 *  - payment.failed shows the Failed state; payment_attempt_failed once per failure.
 *  - The hold strip counts to the order's slotHeldUntil on the clock (10:00, 00:01,
 *    then gone at 00:00), and shows nothing when the order carried none (req 5).
 *  - Try again closes Failed and makes a NEW order through the same pay() path;
 *    payment_opened once per checkout opened (reqs 1, 7).
 *  - closeFailed (the header's Back, Esc) closes Failed and sends nothing (req 7);
 *    paying again after a change carries the new choices, coupon kept (req 3).
 * On a fake clock; the instants are the same under TZ=UTC and America/Los_Angeles.
 */
import { act, renderHook } from '@testing-library/react';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), reportPayment: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { checkCoupon: jest.fn(), reportFailure: jest.fn(() => Promise.resolve()) },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn() },
}));
jest.mock('../payment', () => ({ loadRazorpay: jest.fn(() => Promise.resolve()), confirmPayment: jest.fn() }));

const { track } = require('../../../../analytics');
const { checkoutApi, paymentApi } = require('../../../../lib/api/client');
const { usePayment } = require('../usePayment');

// 23:55 IST, 8 Dec 2026: near IST midnight on purpose.
const NOW = Date.parse('2026-12-08T23:55:00+05:30');
const SLOT = { date: '2026-12-09', time: '15:00:00', startsAt: '2026-12-09T09:30:00.000Z' }; // 9 Dec, 3:00 PM IST
const SLOT2 = { date: '2026-12-09', time: '17:00:00', startsAt: '2026-12-09T11:30:00.000Z' }; // 9 Dec, 5:00 PM IST
const SINGLE = { id: 'pkg-1', price: 1500, package_type: 'individual', session_count: 1 };
const SIX = { id: 'pkg-6', price: 8100, package_type: 'package_6', session_count: 6 };

let opened;
class FakeRazorpay {
  constructor(options) { this.options = options; this.handlers = {}; opened.push(this); }
  on(event, fn) { this.handlers[event] = fn; return this; }
  open() {}
  fail() {
    this.handlers['payment.failed']({ error: { code: 'BAD_REQUEST_ERROR', reason: 'payment_failed', description: 'Declined', metadata: { order_id: this.options.order_id } } });
  }
}

const order = (n, over = {}) => ({
  success: true,
  data: { orderId: `order_${n}`, amountInPaise: 150000, currency: 'INR', keyId: 'rzp_test_x', slotHeldUntil: new Date(NOW + 10 * 60_000).toISOString(), ...over },
});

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
const events = (name) => track.mock.calls.filter(([n]) => n === name);
const tick = async (ms) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const failLast = async () => { await act(async () => { opened[opened.length - 1].fail(); }); };

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  opened = [];
  window.Razorpay = FakeRazorpay;
  paymentApi.createPaymentOrder.mockImplementation(() => Promise.resolve(order(paymentApi.createPaymentOrder.mock.calls.length)));
});
afterEach(() => { jest.useRealTimers(); delete window.Razorpay; });

test('a declined card: Failed shows, the strip counts 10:00 → 00:01, then goes at 00:00', async () => {
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  expect(opened).toHaveLength(1);
  await failLast();
  expect(result.current.payFailed).toBeTruthy();
  expect(result.current.heldLeft).toBe('10:00');
  expect(events('payment_attempt_failed')).toHaveLength(1);
  expect(checkoutApi.reportFailure).toHaveBeenCalledTimes(1);
  await tick(9 * 60_000 + 59_000);
  expect(result.current.heldLeft).toBe('0:01');
  await tick(1000);
  expect(result.current.heldLeft).toBe('');
  // The Failed state stays, and Try again still works (req 5).
  expect(result.current.payFailed).toBeTruthy();
});

test('Try again: Failed closes and a new order opens checkout once; a second failure shows the new hold', async () => {
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  await failLast();
  await tick(5 * 60_000);
  expect(result.current.heldLeft).toBe('5:00');
  expect(events('payment_opened')).toHaveLength(1);

  // The second order holds the slot afresh: 15 minutes from now.
  paymentApi.createPaymentOrder.mockImplementationOnce(() => Promise.resolve(order(2, { slotHeldUntil: new Date(Date.now() + 15 * 60_000).toISOString() })));
  await act(async () => { await result.current.retryPayment(); });
  expect(result.current.payFailed).toBeNull();
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(2);
  expect(opened).toHaveLength(2);
  expect(opened[1].options.order_id).toBe('order_2');
  expect(events('payment_opened')).toHaveLength(2);

  await failLast();
  expect(result.current.payFailed).toBeTruthy();
  expect(result.current.heldLeft).toBe('15:00');
  expect(events('payment_attempt_failed')).toHaveLength(2);
});

test('Try again shows "Starting payment…" while the order is made', async () => {
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  await failLast();
  let resolve;
  paymentApi.createPaymentOrder.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
  act(() => { result.current.retryPayment(); });
  expect(result.current.paying).toBe(true);
  expect(result.current.payStage).toBe('order');
  await act(async () => { resolve(order(2)); });
  // Checkout is open (it stays "paying" until Razorpay answers, as today).
  expect(opened).toHaveLength(2);
  expect(result.current.payStage).toBeNull();
});

test('an order with no slotHeldUntil: no strip, even after an earlier hold', async () => {
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  await failLast();
  expect(result.current.heldLeft).toBe('10:00');
  paymentApi.createPaymentOrder.mockImplementationOnce(() => Promise.resolve(order(2, { slotHeldUntil: null })));
  await act(async () => { await result.current.retryPayment(); });
  await failLast();
  expect(result.current.payFailed).toBeTruthy();
  expect(result.current.heldLeft).toBe('');
});

test('closeFailed (Back, Esc): Failed closes, no order, no event', async () => {
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  await failLast();
  track.mockClear();
  act(() => { result.current.closeFailed(); });
  expect(result.current.payFailed).toBeNull();
  expect(result.current.heldLeft).toBe('10:00'); // the order still holds the time: Review says so
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(1);
  expect(track).not.toHaveBeenCalled();
});

test('Back, a new time, plan and mode, then Pay: the new order carries them, and the coupon', async () => {
  checkoutApi.checkCoupon.mockResolvedValue({ ok: true, json: () => Promise.resolve({ success: true, data: { code: 'FIRSTSTEP', discountAmount: 200, finalAmount: 7900 } }) });
  const { result, rerender, props } = setup({ plan: SIX });
  act(() => { result.current.setCouponText('firststep'); });
  await act(async () => { await result.current.applyCoupon(8100); });
  await act(async () => { await result.current.pay(); });
  await failLast();
  act(() => { result.current.closeFailed(); });

  rerender({ ...props, plan: SIX, slot: SLOT2, sessionPlace: 'in_person', sessionMode: null });
  await act(async () => { await result.current.pay(); });
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(2);
  const [first] = paymentApi.createPaymentOrder.mock.calls[0];
  const [second] = paymentApi.createPaymentOrder.mock.calls[1];
  expect(first).toMatchObject({ scheduledDate: '2026-12-09', scheduledTime: '15:00:00', amount: 8100, packageId: 'pkg-6', couponCode: 'FIRSTSTEP', sessionMode: 'video', sessionPlace: 'online' });
  expect(second).toMatchObject({
    scheduledDate: '2026-12-09', scheduledTime: '17:00:00', amount: 8100, packageId: 'pkg-6',
    sessionType: 'Package Session', couponCode: 'FIRSTSTEP', sessionMode: null, sessionPlace: 'in_person',
  });
});

test('after 00:00, Try again still runs; a slot taken meanwhile goes to the slot step (B4)', async () => {
  const { result, props } = setup();
  await act(async () => { await result.current.pay(); });
  await failLast();
  await tick(10 * 60_000);
  expect(result.current.heldLeft).toBe('');
  paymentApi.createPaymentOrder.mockImplementationOnce(() => Promise.reject(new Error('This slot is no longer available. Please choose another time.')));
  await act(async () => { await result.current.retryPayment(); });
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(2);
  expect(result.current.payFailed).toBeNull();
  expect(props.onSlotTaken).toHaveBeenCalledWith(SLOT);
});

test('in development ?payfail=1 still draws the Failed state, with a hold (compiled out of production builds)', () => {
  window.history.replaceState(null, '', '/book/meera-nair?payfail=1');
  const { result } = setup();
  expect(result.current.payFailed).toEqual({ reason: 'preview' });
  expect(result.current.heldLeft).toBe('9:42');
  window.history.replaceState(null, '', '/');
});

describe('paid on the same order after a failure, in Razorpay\'s own window (5.8 joint run)', () => {
  const { confirmPayment } = require('../payment');
  const failThenPay = async (answer) => {
    confirmPayment.mockResolvedValueOnce(answer);
    const { result } = setup();
    await act(async () => { await result.current.pay(); });
    await failLast();
    expect(result.current.payFailed).toBeTruthy();
    await act(async () => { await opened[0].options.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_2', razorpay_signature: 's' }); });
    expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(1);
    return result.current;
  };

  test('booked: the failure is gone', async () => {
    const now = await failThenPay({ ok: true, sessionId: 's-1' });
    expect(now.payFailed).toBeNull();
    expect(now.paidDone).toMatchObject({ sessionId: 's-1', orderId: 'order_1' });
  });

  test('the time was taken meanwhile: Review says so, not "No money was taken"', async () => {
    const now = await failThenPay({ taken: true, message: 'That time was just booked.' });
    expect(now.payFailed).toBeNull();
    expect(now.payErr).toBe('That time was just booked.');
  });
});
