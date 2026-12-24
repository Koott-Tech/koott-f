/** @jest-environment jsdom */
/**
 * Story 12.1-F, item 2: Booking's create-order refusals, read by code.
 * PRICE_NOT_SET shows koott-b's message and blocks Pay (the Review bar offers chat
 * instead; no retry); ASSESSMENT_NOT_RESERVED / ASSESSMENT_NOT_FOUND send the client
 * back to pick a time; PRICE_MISMATCH shows the message and Pay stays.
 */
import { act, renderHook } from '@testing-library/react';
import { ApiError } from '@/lib/api/errors';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { checkCoupon: jest.fn(), reportFailure: jest.fn() },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn() },
}));
jest.mock('../payment', () => ({ loadRazorpay: jest.fn(() => Promise.resolve()), confirmPayment: jest.fn() }));

const { clientApi, paymentApi } = require('../../../../lib/api/client');
const { usePayment } = require('../usePayment');

const SLOT = { startsAt: '2026-12-08T09:30:00.000Z' };
const PLAN = { id: 'pkg-1', price: 1500, package_type: 'individual', session_count: 1 };

function setup(over = {}) {
  const props = {
    therapist: { id: 't-1' }, name: 'Meera Nair', unitPrice: 1500, slot: SLOT, plan: PLAN, kind: 'individual',
    about: { name: 'Asha Menon', email: 'asha@e2e.test', year: '1990' }, verified: null, accountPhone: '+919999999999',
    sessionMode: 'video', sessionPlace: 'online', who: 'me', someone: {},
    packageParam: null, authLoading: false, signedIn: true, isAuthenticated: () => true, user: { role: 'client' },
    setKind: jest.fn(), setPlan: jest.fn(), setStep: jest.fn(), setAuthFor: jest.fn(), setAuthOpen: jest.fn(),
    forgetVerified: jest.fn(), step: 4, onSlotTaken: jest.fn(),
    ...over,
  };
  const hook = renderHook((p) => usePayment(p), { initialProps: props });
  return { ...hook, props };
}

beforeEach(() => { jest.clearAllMocks(); });

test('PRICE_NOT_SET: the server message, Pay blocked, one order only', async () => {
  const message = "This session can't be booked online right now. Chat with us to book.";
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_NOT_SET' }));
  const { result, props } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.payErr).toBe(message);
  expect(result.current.payBlocked).toBe(true);
  expect(result.current.paying).toBe(false);
  expect(props.onSlotTaken).not.toHaveBeenCalled();
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(1);
});

test('PRICE_NOT_SET answered as { success: false } (not thrown) reads the same', async () => {
  paymentApi.createPaymentOrder.mockResolvedValue({ success: false, code: 'PRICE_NOT_SET', message: 'No price.' });
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.payErr).toBe('No price.');
  expect(result.current.payBlocked).toBe(true);
});

test('a new plan lifts the block (another package may be priced)', async () => {
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError('No price.', { status: 400, code: 'PRICE_NOT_SET' }));
  const { result, rerender, props } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.payBlocked).toBe(true);
  rerender({ ...props, plan: { ...PLAN, id: 'pkg-3', price: 4200, session_count: 3 } });
  expect(result.current.payBlocked).toBe(false);
  expect(result.current.payErr).toBe('');
});

test.each([
  ['ASSESSMENT_NOT_RESERVED', 409, 'This assessment time is no longer held. Please pick a time again.'],
  ['ASSESSMENT_NOT_FOUND', 404, 'Assessment session not found'],
])('%s: back to pick a time', async (code, status, message) => {
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status, code }));
  const { result, props } = setup();
  await act(async () => { await result.current.pay(); });
  expect(props.onSlotTaken).toHaveBeenCalledWith(SLOT);
  expect(result.current.payBlocked).toBe(false);
});

test('PRICE_MISMATCH: the server message; Pay is not blocked', async () => {
  const message = 'Payment amount does not match selected package/session price. Please refresh and try again.';
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_MISMATCH' }));
  const { result, props } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.payErr).toBe(message);
  expect(result.current.payBlocked).toBe(false);
  expect(props.onSlotTaken).not.toHaveBeenCalled();
});

test('any other failure keeps today\'s handling (the message, Pay stays)', async () => {
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError('Something broke.', { status: 500 }));
  const { result } = setup();
  await act(async () => { await result.current.pay(); });
  expect(result.current.payErr).toBe('Something broke.');
  expect(result.current.payBlocked).toBe(false);
});

/* Story 5.8: a taken time is known by koott-b's code or its `conflict`; the words only for a koott-b without either. */
const TAKEN = [
  ['the code SLOT_TAKEN', new ApiError('Kindly choose another start.', { status: 409, code: 'SLOT_TAKEN' }), true],
  ['conflict: true', new ApiError('Kindly choose another start.', { status: 409, body: { success: false, conflict: true } }), true],
  ['the words alone', new ApiError('This time slot was just booked.', { status: 409 }), true],
  ['another 409', new ApiError('Kindly wait.', { status: 409, code: 'CONFLICT', body: { success: false } }), false],
];
const said = (answer) => ({ success: false, message: answer.message, code: answer.code, ...answer.body });

describe.each(TAKEN)('a taken time, by %s', (_label, answer, taken) => {
  test.each([['refused', () => Promise.reject(answer)], ['answered as { success: false }', () => Promise.resolve(said(answer))]])('create-order %s', async (_how, reply) => {
    paymentApi.createPaymentOrder.mockImplementation(reply);
    const { result, props } = setup();
    await act(async () => { await result.current.pay(); });
    expect(props.onSlotTaken.mock.calls).toEqual(taken ? [[SLOT]] : []);
    expect(result.current.payErr).toBe(taken ? '' : answer.message);
  });

  test.each([['refused', () => Promise.reject(answer)], ['answered as { success: false }', () => Promise.resolve(said(answer))]])('the next session of a package, nothing to pay, %s', async (_how, reply) => {
    clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [{ id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: { ...PLAN, session_count: 3 } }] } });
    clientApi.bookRemainingSession.mockImplementation(reply);
    const { result, props } = setup({ packageParam: 'cp-1' });
    await act(async () => {});
    await act(async () => { await result.current.confirmPackageSession(); });
    expect(clientApi.bookRemainingSession).toHaveBeenCalledTimes(1);
    expect(props.onSlotTaken.mock.calls).toEqual(taken ? [[SLOT]] : []);
    expect(result.current.payErr).toBe(taken ? '' : answer.message);
  });
});

test('the next session of a package: a time that is not checked yet is not booked', async () => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [{ id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: { ...PLAN, session_count: 3 } }] } });
  clientApi.bookRemainingSession.mockClear();
  const { result } = setup({ packageParam: 'cp-1', slotUnchecked: true });
  await act(async () => {});
  await act(async () => { await result.current.confirmPackageSession(); });
  expect(clientApi.bookRemainingSession).not.toHaveBeenCalled();
});

// Whatever koott-b's words are, another time would not help: nobody is sent back to pick one.
test.each(['PACKAGE_REFUNDED', 'NO_PLACE', 'PACKAGE_NEEDS_TEAM'])('a package that takes no more sessions (%s): koott-b’s words, and the time stays', async (code) => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [{ id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: { ...PLAN, session_count: 3 } }] } });
  const message = 'This package is no longer available.';
  for (const reply of [() => Promise.reject(new ApiError(message, { status: 409, code })), () => Promise.resolve({ success: false, message, code })]) {
    clientApi.bookRemainingSession.mockImplementation(reply);
    const { result, props, unmount } = setup({ packageParam: 'cp-1' });
    await act(async () => {});
    await act(async () => { await result.current.confirmPackageSession(); });
    expect(props.onSlotTaken).not.toHaveBeenCalled();
    expect(result.current.payErr).toBe(message);
    unmount?.();
  }
});
