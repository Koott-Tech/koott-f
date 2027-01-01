/** @jest-environment node */
/**
 * After Razorpay's window says paid, koott-b's answer decides: only a session named by
 * koott-b is "booked". 402 NOT_PAID (Razorpay has not confirmed the payment yet, 7.3)
 * hands over to /payment/success, which asks for the real state.
 */
jest.mock('../../../../lib/api/client', () => ({ checkoutApi: { confirm: jest.fn() } }));

const { checkoutApi } = require('../../../../lib/api/client');
const { confirmPayment } = require('../payment');

const RESP = { razorpay_order_id: 'order_X1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' };
const PAGE = '/payment/success?razorpay_order_id=order_X1&razorpay_payment_id=pay_1&razorpay_signature=sig';
const answer = (status, body) => checkoutApi.confirm.mockResolvedValue({ ok: status < 300, status, json: async () => body });

beforeEach(() => {
  jest.clearAllMocks();
  global.window = { location: { href: '/book/dr-meera', replace(url) { this.href = url; } } };
  global.sessionStorage = { setItem: jest.fn() };
});
afterEach(() => { delete global.window; delete global.sessionStorage; });

test('402 NOT_PAID: not booked, on to the page that asks for the real state', async () => {
  answer(402, { success: false, code: 'NOT_PAID', message: 'Razorpay has not confirmed this payment, so nothing is booked yet.' });
  expect(await confirmPayment(RESP)).toBeNull();
  expect(window.location.href).toBe(PAGE);
});

test('a session named by koott-b: booked, on this page', async () => {
  answer(200, { success: true, data: { sessionId: 's-1' } });
  expect(await confirmPayment(RESP)).toEqual({ ok: true, sessionId: 's-1' });
  expect(window.location.href).toBe('/book/dr-meera');
});
