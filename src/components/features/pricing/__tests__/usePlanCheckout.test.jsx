/** @jest-environment jsdom */
/**
 * Story 8.2, requirement 3 (koott-f's money path for a plan). The client never
 * decides a price: the order names the plan (`planSlug`) and carries the plan's
 * shown price only as koott-b's check value; no coupon is ever sent; Razorpay opens
 * with create-order's answer only (orderId, amountInPaise, keyId), never an amount
 * worked out in the browser or a key from the browser's settings. A paid order is
 * confirmed through POST /payment/success and its planPurchase is the ready state.
 * Refusals: PRICE_NOT_SET (chat, Pay blocked), PRICE_MISMATCH (koott-b's message),
 * 401 (the login sheet), a declined or closed payment (the Failed state, nothing
 * granted), a staff account (booking's line, no order).
 */
import { act, renderHook } from '@testing-library/react';
import { ApiError } from '@/lib/api/errors';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({ sessionId: 's-1' }), track: jest.fn(), reportPayment: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { confirm: jest.fn(), reportFailure: jest.fn(() => Promise.resolve()) },
  paymentApi: { createPaymentOrder: jest.fn() },
}));
jest.mock('../../../../lib/api/public', () => ({ publicApi: { tax: { setting: jest.fn(() => Promise.resolve({ data: { mode: 'off', ratePercent: 0 } })) } } }));
jest.mock('../../../../lib/api/useApi', () => ({ clearClientReads: jest.fn(() => Promise.resolve()) }));
jest.mock('../../booking/payment', () => ({ loadRazorpay: jest.fn(() => Promise.resolve()) }));

const { reportPayment, track } = require('../../../../analytics');
const { checkoutApi, paymentApi } = require('../../../../lib/api/client');
const { usePlanCheckout, NOT_A_CLIENT } = require('../usePlanCheckout');

const PLAN = { slug: 'e2e-care-pack', name: 'Care Pack (e2e)', price: 4500, session_count: 3, validity_days: 60, buyable: true };
const CLIENT = { role: 'client', email: 'asha@e2e.test', profile: { first_name: 'Asha', last_name: 'Menon', phone_number: '+919876543210' } };
const ORDER = {
  orderId: 'order_X1', amount: 4500, amountInPaise: 450000, currency: 'INR', keyId: 'rzp_test_from_server',
  description: 'Plan - Care Pack (e2e)', prefill: { name: 'Asha Menon' }, notes: { kind: 'plan' }, slotHeldUntil: null,
};

let razorpay;
beforeEach(() => {
  jest.clearAllMocks();
  razorpay = { options: null, handlers: {}, opened: 0 };
  window.Razorpay = jest.fn(function Razorpay(options) {
    razorpay.options = options;
    this.on = (ev, fn) => { razorpay.handlers[ev] = fn; };
    this.open = () => { razorpay.opened += 1; };
  });
});

function setup(user = CLIENT) {
  const onSignIn = jest.fn();
  const hook = renderHook(() => usePlanCheckout({ user, onSignIn }));
  act(() => { hook.result.current.open(PLAN); });
  return { ...hook, onSignIn };
}

const confirmAnswer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('the order names the plan and sends its price only as the check value; no coupon; Razorpay opens with the answer only', async () => {
  process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_from_browser_env';
  paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: ORDER });
  const { result } = setup();
  await act(async () => { await result.current.pay(); });

  const body = paymentApi.createPaymentOrder.mock.calls[0][0];
  expect(body).toMatchObject({ planSlug: 'e2e-care-pack', amount: 4500, clientName: 'Asha Menon', clientEmail: 'asha@e2e.test' });
  expect(body).not.toHaveProperty('couponCode');
  expect(body).not.toHaveProperty('psychologistId');
  expect(razorpay.options).toMatchObject({ key: 'rzp_test_from_server', order_id: 'order_X1', amount: 450000, currency: 'INR' });
  expect(razorpay.opened).toBe(1);
  expect(track).toHaveBeenCalledWith('checkout_started', { item_kind: 'plan' }, { value: 4500 });
  expect(track).toHaveBeenCalledWith('payment_opened', { item_kind: 'plan' }, { value: 4500 });
  delete process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
});

test('an answer with no key, order or amount never opens Razorpay', async () => {
  paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: { ...ORDER, keyId: undefined } });
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  expect(window.Razorpay).not.toHaveBeenCalled();
  expect(result.current.stage).toBe('review');
  expect(result.current.error).toBe('We could not start the payment. Please try again.');
});

test('paid: POST /payment/success with Razorpay\'s ids; its planPurchase is the ready state', async () => {
  paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: ORDER });
  const purchase = { clientPackageId: 'cp-1', planId: 'plan-1', expiresAt: '2027-02-06T04:30:00.000Z' };
  checkoutApi.confirm.mockResolvedValue(confirmAnswer(200, { success: true, data: { planPurchase: purchase } }));
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  await act(async () => {
    await razorpay.options.handler({ razorpay_order_id: 'order_X1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' });
  });
  expect(checkoutApi.confirm).toHaveBeenCalledWith(
    { razorpay_order_id: 'order_X1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' },
    expect.objectContaining({ signal: expect.anything() }),
  );
  expect(result.current.stage).toBe('ready');
  expect(result.current.purchase).toEqual(purchase);
  // Story 6.1: the payment is counted for the ad platforms, by its order only.
  expect(reportPayment.mock.calls).toEqual([['order_X1']]);
});

test('a confirm that names no purchase (bad signature) is "pending", never "ready"', async () => {
  paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: ORDER });
  checkoutApi.confirm.mockResolvedValue(confirmAnswer(400, { success: false, message: 'Invalid signature' }));
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  await act(async () => { await razorpay.options.handler({ razorpay_order_id: 'order_X1', razorpay_payment_id: 'pay_1', razorpay_signature: 'bad' }); });
  expect(checkoutApi.confirm).toHaveBeenCalledTimes(1);
  expect(result.current.stage).toBe('pending');
  expect(reportPayment.mock.calls).toEqual([['order_X1']]); // koott-b is asked whether it is paid (story 6.1)
  expect(result.current.purchase).toBeNull();
});

describe('402 NOT_PAID: Razorpay has not confirmed the payment yet (7.3)', () => {
  const NOT_PAID = confirmAnswer(402, { success: false, code: 'NOT_PAID', message: 'Razorpay has not confirmed this payment, so nothing is booked yet.' });
  const purchase = { clientPackageId: 'cp-1', planId: 'plan-1', expiresAt: '2027-02-06T04:30:00.000Z' };
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const payAndWait = async () => {
    paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: ORDER });
    const { result } = setup();
    await act(async () => { await result.current.pay(); });
    await act(async () => {
      const done = razorpay.options.handler({ razorpay_order_id: 'order_X1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' });
      await jest.advanceTimersByTimeAsync(10_000);
      await done;
    });
    return result.current;
  };

  test('it stays so: "pending", never "ready"', async () => {
    checkoutApi.confirm.mockResolvedValue(NOT_PAID);
    expect(await payAndWait()).toMatchObject({ stage: 'pending', purchase: null, notPaid: true });
    expect(checkoutApi.confirm).toHaveBeenCalledTimes(3);
  });

  test('no answer at all is "pending" too, but not as unconfirmed', async () => {
    checkoutApi.confirm.mockRejectedValue(new Error('offline'));
    expect(await payAndWait()).toMatchObject({ stage: 'pending', purchase: null, notPaid: false });
  });

  const SHUT = confirmAnswer(503, { success: false, code: 'BOOKINGS_CLOSED' });
  test.each([
    ['402, then no answer', () => checkoutApi.confirm.mockResolvedValueOnce(NOT_PAID).mockRejectedValue(new Error('offline'))],
    ['402, then 503', () => checkoutApi.confirm.mockResolvedValueOnce(NOT_PAID).mockResolvedValue(SHUT)],
    ['no answer, then 402', () => checkoutApi.confirm.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(NOT_PAID)],
  ])('%s: still unconfirmed', async (_, answers) => {
    answers();
    expect(await payAndWait()).toMatchObject({ stage: 'pending', purchase: null, notPaid: true });
  });

  test('503 alone is not unconfirmed', async () => {
    checkoutApi.confirm.mockResolvedValue(SHUT);
    expect(await payAndWait()).toMatchObject({ stage: 'pending', purchase: null, notPaid: false });
  });

  test('confirmed at the second try: "ready"', async () => {
    checkoutApi.confirm.mockResolvedValueOnce(NOT_PAID).mockResolvedValue(confirmAnswer(200, { success: true, data: { planPurchase: purchase } }));
    expect(await payAndWait()).toMatchObject({ stage: 'ready', purchase, notPaid: false });
  });
});

test('declined: the Failed state, the failure reported, nothing confirmed; Try again makes a new order', async () => {
  paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: ORDER });
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  act(() => { razorpay.handlers['payment.failed']({ error: { reason: 'payment_failed', metadata: { order_id: 'order_X1' } } }); });
  expect(result.current.stage).toBe('failed');
  expect(checkoutApi.reportFailure).toHaveBeenCalledWith(expect.objectContaining({ razorpay_order_id: 'order_X1' }));
  expect(checkoutApi.confirm).not.toHaveBeenCalled();
  await act(async () => { await result.current.pay(); });
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(2);
  expect(reportPayment).not.toHaveBeenCalled();
});

test('closed without paying: the Failed state', async () => {
  paymentApi.createPaymentOrder.mockResolvedValue({ success: true, data: ORDER });
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  act(() => { razorpay.options.modal.ondismiss(); });
  expect(result.current.stage).toBe('failed');
});

test('PRICE_NOT_SET: koott-b\'s message and chat in place of Pay; no Razorpay', async () => {
  const message = "This plan can't be bought online right now. Chat with us to buy it.";
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_NOT_SET' }));
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.blocked).toBe(true);
  expect(result.current.error).toBe(message);
  expect(window.Razorpay).not.toHaveBeenCalled();
});

test('PRICE_MISMATCH: koott-b\'s message; Pay stays', async () => {
  const message = 'Payment amount does not match selected package/session price. Please refresh and try again.';
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_MISMATCH' }));
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.error).toBe(message);
  expect(result.current.blocked).toBe(false);
  expect(window.Razorpay).not.toHaveBeenCalled();
});

test('a session that ended (401) opens the login sheet for the plan', async () => {
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError('Please log in', { status: 401 }));
  const { result, onSignIn } = setup();
  await act(async () => { await result.current.pay(); });
  expect(onSignIn).toHaveBeenCalledWith(PLAN);
});

test('signed out: Pay asks for the login, no order', async () => {
  const { result, onSignIn } = setup(null);
  await act(async () => { await result.current.pay(); });
  expect(onSignIn).toHaveBeenCalledWith(PLAN);
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
});

test('a staff account is told plans are bought from a client account; no order', async () => {
  const { result } = setup({ role: 'admin' });
  await act(async () => { await result.current.pay(); });
  expect(result.current.error).toBe(NOT_A_CLIENT);
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
});
