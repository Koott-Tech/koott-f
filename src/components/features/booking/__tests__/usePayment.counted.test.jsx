/** @jest-environment jsdom */
/**
 * Story 6.1: where booking ends in place, the paid order is handed to the ad platforms'
 * count, by its id only and once; a taken slot, a hand-over to /payment/success (which
 * counts it itself), a declined card and a closed window are not.
 */
import { act, renderHook } from '@testing-library/react';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), reportPayment: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { checkCoupon: jest.fn(), reportFailure: jest.fn(() => Promise.resolve()) },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn(() => Promise.resolve({ success: true, data: { orderId: 'order_1', amountInPaise: 150000, keyId: 'k' } })) },
}));
jest.mock('../payment', () => ({ loadRazorpay: jest.fn(() => Promise.resolve()), confirmPayment: jest.fn() }));

const { reportPayment } = require('../../../../analytics');
const { confirmPayment } = require('../payment');
const { usePayment } = require('../usePayment');

let razorpay;
beforeEach(() => {
  jest.clearAllMocks();
  window.scrollTo = jest.fn();
  razorpay = { handlers: {} };
  window.Razorpay = function Razorpay(options) {
    razorpay.options = options;
    this.on = (event, fn) => { razorpay.handlers[event] = fn; };
    this.open = () => {};
  };
});
afterEach(() => { delete window.Razorpay; });

async function opened() {
  const { result } = renderHook(() => usePayment({
    therapist: { id: 't-1' }, name: 'Meera Nair', unitPrice: 1500, plan: { id: 'pkg-1', price: 1500, package_type: 'individual', session_count: 1 },
    slot: { date: '2026-12-09', time: '15:00:00', startsAt: '2026-12-09T09:30:00.000Z' }, kind: 'individual',
    about: { name: 'Asha Menon', email: 'asha@e2e.test', year: '1990' }, verified: null, accountPhone: '+919999999999',
    sessionMode: 'video', sessionPlace: 'online', who: 'myself', someone: {},
    packageParam: null, authLoading: false, signedIn: true, isAuthenticated: () => true, user: { role: 'client' },
    setKind: jest.fn(), setPlan: jest.fn(), setStep: jest.fn(), setAuthFor: jest.fn(), setAuthOpen: jest.fn(),
    forgetVerified: jest.fn(), step: 4, onSlotTaken: jest.fn(),
  }));
  await act(async () => { await result.current.pay(); });
  return result;
}
const paid = () => act(async () => {
  await razorpay.options.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 's' });
});

test('booked in place: the order, once, and the booking shows', async () => {
  confirmPayment.mockResolvedValue({ ok: true, sessionId: 's-1' });
  const result = await opened();
  await paid();
  expect(reportPayment.mock.calls).toEqual([['order_1']]);
  expect(result.current.paidDone).toMatchObject({ sessionId: 's-1' });
});

test.each([
  ['the slot was taken', { taken: true, message: 'Taken' }],
  ['handed over to /payment/success', null],
])('%s: not from here', async (_, done) => {
  confirmPayment.mockResolvedValue(done);
  await opened();
  await paid();
  expect(reportPayment).not.toHaveBeenCalled();
});

test('a declined card, or the window closed: nothing', async () => {
  await opened();
  act(() => { razorpay.handlers['payment.failed']({ error: { reason: 'payment_failed' } }); });
  act(() => { razorpay.options.modal.ondismiss(); });
  expect(reportPayment).not.toHaveBeenCalled();
});
