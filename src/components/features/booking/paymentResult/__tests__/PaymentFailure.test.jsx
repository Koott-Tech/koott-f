/** @jest-environment jsdom */
/**
 * Story 4.2, requirement 8: /payment/failure is Booking's Failed state with one
 * "Try again": to /book/<slug> when booking-status names a listed therapist, else
 * the listing. No "automatically released", no hold, and today's postMessages.
 */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';

jest.mock('../../../../../lib/api/client', () => ({ paymentApi: { getBookingStatusByOrderId: jest.fn() } }));
jest.mock('../../../../../lib/api/public', () => ({ publicApi: { therapists: { all: jest.fn() } } }));

const { paymentApi } = require('../../../../../lib/api/client');
const { publicApi } = require('../../../../../lib/api/public');
const { PaymentFailure, retryHrefFor, LISTING_PATH } = require('../PaymentFailure');

const LIST = { success: true, data: { psychologists: [{ id: 'p-1', first_name: 'Meera', last_name: 'Nair' }] } };
const at = (search) => window.history.replaceState(null, '', `/payment/failure${search}`);
const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }); };

beforeEach(() => {
  paymentApi.getBookingStatusByOrderId.mockReset();
  publicApi.therapists.all.mockReset().mockResolvedValue(LIST);
});

test('retryHrefFor: the therapist named and listed, else the listing', () => {
  const named = (id) => ({ success: true, data: { slotDetails: { psychologistId: id } } });
  expect(retryHrefFor(named('p-1'), LIST)).toBe('/book/meera-nair');
  expect(retryHrefFor(named('p-404'), LIST)).toBe(LISTING_PATH);
  const off = { data: { psychologists: [{ ...LIST.data.psychologists[0], bookable: false }] } };
  expect(retryHrefFor(named('p-1'), off)).toBe(LISTING_PATH); // takes no bookings now (story 2.4)
  expect(retryHrefFor({ success: true, data: { slotDetails: null } }, LIST)).toBe(LISTING_PATH);
  expect(retryHrefFor(null, LIST)).toBe(LISTING_PATH);
  expect(LISTING_PATH).toBe('/book-malayali-psychologists');
});

test('an order whose therapist is known: one "Try again" to /book/<slug>, Figma\'s words, no hold', async () => {
  at('?razorpay_order_id=order_1&error_description=Card%20declined');
  paymentApi.getBookingStatusByOrderId.mockResolvedValue({ success: true, data: { status: 'FAILED', slotDetails: { psychologistId: 'p-1' } } });
  render(<PaymentFailure />);
  await settle();
  expect(paymentApi.getBookingStatusByOrderId).toHaveBeenCalledWith('order_1');
  expect(screen.getByRole('heading', { name: 'Let’s try that once more' })).toBeInTheDocument();
  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(2);
  expect(links[1]).toHaveTextContent('Chat with our care team');
  expect(links[0]).toHaveTextContent('Try again');
  expect(links[0]).toHaveAttribute('href', '/book/meera-nair');
  expect(screen.queryByRole('button')).toBeNull();
  expect(document.body.textContent).not.toMatch(/automatically released|holding your slot/i);
});

test('no order id: no read, "Try again" to the listing', async () => {
  at('');
  render(<PaymentFailure />);
  await settle();
  expect(paymentApi.getBookingStatusByOrderId).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', LISTING_PATH);
});

test('a read that fails: "Try again" stays on the listing', async () => {
  at('?razorpay_order_id=order_2');
  paymentApi.getBookingStatusByOrderId.mockRejectedValue(new Error('down'));
  render(<PaymentFailure />);
  await settle();
  expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', LISTING_PATH);
});

test('an opener and a parent still hear the failure, as today', async () => {
  jest.useFakeTimers();
  at('?razorpay_order_id=order_3&error_reason=payment_failed');
  paymentApi.getBookingStatusByOrderId.mockResolvedValue({ success: true, data: { slotDetails: null } });
  const opener = { closed: false, postMessage: jest.fn(), location: { reload: jest.fn() } };
  const parent = { postMessage: jest.fn() };
  const descParent = Object.getOwnPropertyDescriptor(window, 'parent');
  const close = window.close;
  window.close = jest.fn();
  window.opener = opener;
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  try {
    render(<PaymentFailure />);
    const payload = { orderId: 'order_3', errorMessage: 'payment_failed' };
    expect(parent.postMessage).toHaveBeenCalledWith({ type: 'RAZORPAY_PAYMENT_RESULT', status: 'failure', payload }, window.location.origin);
    expect(opener.postMessage).toHaveBeenCalledWith({ type: 'RAZORPAY_PAYMENT_REFRESH', status: 'failure', payload }, window.location.origin);
    expect(opener.location.reload).toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(1000); });
    expect(window.close).toHaveBeenCalled();
  } finally {
    Object.defineProperty(window, 'parent', descParent);
    window.opener = null;
    window.close = close;
    jest.useRealTimers();
  }
});
