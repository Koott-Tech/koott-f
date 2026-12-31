/** @jest-environment jsdom */
/**
 * Story 4.2, requirements 5–7: /payment/success on Booking's states. The polling is
 * the old page's (moved unchanged); these check what it draws: Confirming while it
 * checks, Booked and its ticket only for a confirmed session, and
 * the old outcomes in today's words. Never a success without a confirmed order.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';

const replace = jest.fn();
const push = jest.fn();
let query = '';
// Next hands back the same object for one address (the page's effect depends on it).
let params = new URLSearchParams();
const router = { replace, push };
jest.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => params,
}));
jest.mock('../../../../../contexts/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
jest.mock('../../../../../analytics', () => ({ reportPayment: jest.fn() }));
jest.mock('../../../../../lib/api/client', () => ({
  paymentApi: { getBookingStatusByOrderId: jest.fn() },
  clientApi: { getSession: jest.fn(), getClientPackages: jest.fn() },
}));

const { reportPayment } = require('../../../../../analytics');
const { clientApi, paymentApi } = require('../../../../../lib/api/client');
const { PaymentSuccess: Success } = require('../PaymentSuccess');

function PaymentSuccess() {
  return <Success />;
}
const open = () => { params = new URLSearchParams(query); };

const ORDER = 'order_Test0001';
const answer = (data) => ({ success: true, data });
const flush = async (ms = 0) => { await act(async () => { jest.advanceTimersByTime(ms); await Promise.resolve(); await Promise.resolve(); }); };

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  window.matchMedia = jest.fn().mockImplementation((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  sessionStorage.clear();
  replace.mockReset();
  push.mockReset();
  paymentApi.getBookingStatusByOrderId.mockReset();
  reportPayment.mockReset();
  clientApi.getSession.mockReset();
  clientApi.getSession.mockRejectedValue(new Error('not read'));
  query = `razorpay_order_id=${ORDER}&razorpay_payment_id=pay_1&razorpay_signature=sig`;
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('a confirmed session: Confirming, then Booked, then its ticket, which stays', async () => {
  clientApi.getSession.mockResolvedValue({ data: { session: { id: 's-9', scheduled_date: '2027-01-01', scheduled_time: '19:00:00', psychologist: { first_name: 'Meera', last_name: 'Nair' } } } });
  let resolve;
  paymentApi.getBookingStatusByOrderId.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'COMPLETED', session: { id: 's-9' }, payment: { status: 'success', amount: 3499 } }));
  const { container } = (open(), render(<PaymentSuccess />));
  await flush();
  expect(container.querySelector('[data-booking-state="confirming"]')).not.toBeNull();
  expect(screen.queryByText('Booked')).toBeNull();
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledWith(ORDER);
  // Story 6.1: the payment is counted once the page's own check has settled, not beside it.
  expect(reportPayment).not.toHaveBeenCalled();

  await act(async () => { resolve(answer({ status: 'COMPLETED', session: { id: 's-9' }, payment: { status: 'success', amount: 3499 } })); });
  expect(screen.getByText('Booked')).toBeInTheDocument();
  expect(reportPayment.mock.calls).toEqual([[ORDER]]);
  expect(screen.queryByText(/Payment Successful/i)).toBeNull();
  expect(container.querySelector('[data-k-skin="dec12"]')).not.toBeNull();

  await flush(700);
  await flush(1400);
  // The ticket: what koott-b says of the session, and what was charged for the order.
  await flush();
  expect(screen.getByRole('heading', { name: 'You’re booked' })).toBeInTheDocument();
  expect(container.querySelector('[data-ticket]')).toHaveTextContent('Fri, 1 Jan');
  expect(container.querySelector('[data-ticket]')).toHaveTextContent('7:00 PM IST');
  expect(container.querySelector('[data-ticket]')).toHaveTextContent('Paid₹3,499');
  await flush(60_000);
  expect(replace).not.toHaveBeenCalled(); // it stays until the client acts
  fireEvent.click(screen.getByRole('button', { name: 'View my session' }));
  expect(replace).toHaveBeenCalledWith('/profile/sessions/s-9');
});

test('koott-b leaves out the time and the Meet link for everybody but the owner: Booked and counted all the same (6.1)', async () => {
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({
    status: 'COMPLETED', session: { id: 's-9', status: 'booked' }, slotDetails: { psychologistId: 'p-1' }, payment: { status: 'success' },
  }));
  const { container } = (open(), render(<PaymentSuccess />));
  await flush();
  expect(screen.getByText('Booked')).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/undefined|null|Invalid/);
  expect(reportPayment.mock.calls).toEqual([[ORDER]]);
});

test('still processing: it keeps polling every 600 ms and shows Confirming, never Booked', async () => {
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'PAYMENT_PENDING', session: null, payment: { status: 'pending' } }));
  const { container } = (open(), render(<PaymentSuccess />));
  await flush();
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(1);
  await flush(599);
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(1);
  await flush(1);
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(2);
  expect(container.querySelector('[data-booking-state="confirming"]')).not.toBeNull();
  expect(screen.queryByText('Booked')).toBeNull();
});

test('the time was taken: today\'s words and exits, no success', async () => {
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'SLOT_TAKEN', session: null, payment: {} }));
  (open(), render(<PaymentSuccess />));
  await flush();
  expect(screen.getByRole('heading', { name: 'That time was just taken' })).toBeInTheDocument();
  expect(screen.queryByText('Booked')).toBeNull();
  expect(screen.getByText(ORDER)).toBeInTheDocument();
  screen.getByRole('button', { name: 'View my sessions' }).click();
  expect(push).toHaveBeenCalledWith('/profile/sessions');
});

test('the bank stopped the payment (risk check): says so and that no money was taken; any other failure keeps koott-b\'s words (5.8)', async () => {
  const RISK = /Your bank or Razorpay blocked this payment \(risk check\)\. No money was taken\./;
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'FAILED', message: 'The payment failed.', failureReason: 'payment_risk_check_failed' }));
  const first = (open(), render(<PaymentSuccess />));
  await flush();
  expect(screen.getByText(RISK)).toBeInTheDocument();
  expect(screen.queryByText('The payment failed.')).toBeNull();
  expect(screen.queryByText('Booked')).toBeNull();
  await flush(5000);
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(1); // it has ended: no more reads
  first.unmount();

  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'FAILED', message: 'The payment failed.', failureReason: 'payment_failed' }));
  open();
  render(<PaymentSuccess />);
  await flush();
  expect(screen.getByText('The payment failed.')).toBeInTheDocument();
  expect(screen.queryByText(RISK)).toBeNull();
});

test('an unknown order (the read fails): retries every 2 s, then "Could not verify", no success', async () => {
  paymentApi.getBookingStatusByOrderId.mockResolvedValue({ success: false, message: 'Not found' });
  (open(), render(<PaymentSuccess />));
  await flush();
  for (let i = 0; i < 10; i += 1) await flush(2000);
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(11);
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
  expect(screen.getByText(/Could not verify booking status/)).toBeInTheDocument();
  expect(screen.queryByText('Booked')).toBeNull();
  expect(replace).not.toHaveBeenCalled();
});

describe('koott-b does not answer while a release pauses bookings (9.2)', () => {
  const away = (init) => Object.assign(new Error('made up'), init);
  const state = (c) => c.querySelector('[data-booking-state="confirming"]');

  test.each([['no connection', { status: 0, code: 'network' }], ['a timeout', { status: 0, code: 'timeout' }], ['503 from the front', { status: 503, code: null }], ['502', { status: 502, code: null }]])('%s for two minutes: Confirming all the time, then Booked', async (_, init) => {
    paymentApi.getBookingStatusByOrderId.mockRejectedValue(away(init));
    const { container } = (open(), render(<PaymentSuccess />));
    await flush();
    for (let i = 0; i < 40; i += 1) { await flush(3000); expect(state(container)).not.toBeNull(); }
    // Back, but the booking is not made yet: the usual tries are all still there.
    paymentApi.getBookingStatusByOrderId.mockReset();
    paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'SLOT_HELD', session: null, payment: { status: 'pending' } }));
    await flush(3000);
    for (let i = 0; i < 15; i += 1) { await flush(600); expect(state(container)).not.toBeNull(); }
    paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'COMPLETED', session: { id: 's-9' }, payment: { status: 'success' } }));
    await flush(600);
    expect(screen.getByText('Booked')).toBeInTheDocument();
  });

  test('longer than three minutes: the words for a slow booking, and no more calls', async () => {
    paymentApi.getBookingStatusByOrderId.mockRejectedValue(away({ status: 0, code: 'network' }));
    (open(), render(<PaymentSuccess />));
    await flush();
    for (let i = 0; i < 61; i += 1) await flush(3000);
    expect(screen.getByRole('heading', { name: 'Your bank is taking a while' })).toBeInTheDocument();
    expect(screen.queryByText('Booked')).toBeNull();
    const calls = paymentApi.getBookingStatusByOrderId.mock.calls.length;
    await flush(60000);
    expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(calls);
  });

  test('an answer that refuses is not "away": ten tries as before', async () => {
    paymentApi.getBookingStatusByOrderId.mockRejectedValue(away({ status: 404, code: null }));
    (open(), render(<PaymentSuccess />));
    await flush();
    for (let i = 0; i < 10; i += 1) await flush(2000);
    expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(11);
    expect(screen.getByText(/Error checking booking status/)).toBeInTheDocument();
  });
});

test('a payment that is still confirming after the polls: "Your bank is taking a while"', async () => {
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'PAYMENT_PENDING', session: null, payment: { status: 'success' } }));
  (open(), render(<PaymentSuccess />));
  await flush();
  for (let i = 0; i < 20; i += 1) await flush(600);
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledTimes(21);
  expect(screen.getByRole('heading', { name: 'Your bank is taking a while' })).toBeInTheDocument();
  expect(reportPayment.mock.calls).toEqual([[ORDER]]); // an assessment ends here, paid (story 6.1)
  expect(screen.queryByText('Booked')).toBeNull();
});

test('no order id anywhere: no read, no success', async () => {
  query = '';
  const { container } = (open(), render(<PaymentSuccess />));
  await flush(5000);
  expect(paymentApi.getBookingStatusByOrderId).not.toHaveBeenCalled();
  expect(reportPayment).not.toHaveBeenCalled();
  expect(container.querySelector('[data-booking-state="confirming"]')).not.toBeNull();
  expect(screen.queryByText('Booked')).toBeNull();
});

test('the iPhone backup: the order id from sessionStorage', async () => {
  query = '';
  sessionStorage.setItem('razorpay_payment', JSON.stringify({ razorpay_order_id: ORDER }));
  paymentApi.getBookingStatusByOrderId.mockResolvedValue(answer({ status: 'COMPLETED', session: { id: 's-1' }, payment: {} }));
  (open(), render(<PaymentSuccess />));
  await flush();
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledWith(ORDER);
  expect(screen.getByText('Booked')).toBeInTheDocument();
  expect(reportPayment.mock.calls).toEqual([[ORDER]]);
});

test('a parent window (modal checkout) still hears the result', async () => {
  paymentApi.getBookingStatusByOrderId.mockImplementation(() => new Promise(() => {}));
  const parent = { postMessage: jest.fn() };
  const desc = Object.getOwnPropertyDescriptor(window, 'parent');
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  try {
    (open(), render(<PaymentSuccess />));
    await flush();
    expect(parent.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'RAZORPAY_PAYMENT_RESULT', status: 'success', payload: expect.objectContaining({ orderId: ORDER }) }),
      window.location.origin,
    );
  } finally {
    Object.defineProperty(window, 'parent', desc);
  }
});
