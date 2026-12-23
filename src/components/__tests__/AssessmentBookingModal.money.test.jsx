/** @jest-environment jsdom */
/**
 * Story 12.1-F, items 1–2: the assessment modal offers clients no cash and never
 * calls POST /payment/cash; a client pays online through create-order. Its refusals
 * are read by code: PRICE_NOT_SET shows koott-b's message with a way to chat and no
 * retry; ASSESSMENT_NOT_RESERVED / ASSESSMENT_NOT_FOUND send the client back to pick
 * a time; PRICE_MISMATCH shows the message.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ApiError } from '@/lib/api/errors';

const showError = jest.fn();
const showWarning = jest.fn();

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'asha@e2e.test', role: 'client' }, isAuthenticated: true, hasRole: (r) => r === 'client' }),
}));
jest.mock('../../contexts/NotificationContext', () => ({ useNotification: () => ({ showError, showWarning }) }));
jest.mock('../features/login/AuthModal', () => () => null);
jest.mock('../features/child-psychologist/QuickContactModal', () => () => null);
jest.mock('../../lib/api/public', () => ({ publicApi: { therapists: { all: jest.fn() } } }));
jest.mock('../../lib/api/client', () => ({
  availabilityApi: { getPsychologistAvailabilityRange: jest.fn() },
  clientApi: { getProfile: jest.fn(), reserveAssessmentSlot: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn(), createCashPayment: jest.fn() },
  checkoutApi: { confirm: jest.fn(), reportFailure: jest.fn() },
}));
jest.mock('../../lib/contactValidation', () => ({ isClientContactComplete: () => true }));

const { availabilityApi, clientApi, paymentApi } = require('../../lib/api/client');
const AssessmentBookingModal = require('../AssessmentBookingModal').default;

const ASSESSMENT = { id: 'a-1', slug: 'adhd', hero_title: 'ADHD assessment', allow_cash_payment: true };
const settle = async () => { await act(async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); }); };

let logSpy;
beforeAll(() => {
  // Tue 8 Dec 2026 in every zone the suite runs in.
  jest.useFakeTimers({ now: new Date('2026-12-08T12:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  logSpy = [jest.spyOn(console, 'log').mockImplementation(() => {}), jest.spyOn(console, 'error').mockImplementation(() => {}), jest.spyOn(console, 'warn').mockImplementation(() => {})];
});
afterAll(() => { jest.useRealTimers(); logSpy.forEach((s) => s.mockRestore()); });

beforeEach(() => {
  jest.clearAllMocks();
  availabilityApi.getPsychologistAvailabilityRange.mockResolvedValue({ data: { data: [{ date: '2026-12-10', available_slots: ['10:00 AM'] }] } });
  clientApi.getProfile.mockResolvedValue({ success: true, data: { first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999' } });
  clientApi.reserveAssessmentSlot.mockResolvedValue({
    success: true, data: { clientId: 'c-1', amount: 5000, assessmentSessionId: 'as-1' },
  });
});

async function openAndPick(onClose = jest.fn()) {
  render(<AssessmentBookingModal open onClose={onClose} assessment={ASSESSMENT} doctorIds={['d-1']} />);
  await settle();
  fireEvent.click(screen.getByRole('button', { name: '10' }));
  fireEvent.click(screen.getByRole('button', { name: '10:00 AM' }));
  return onClose;
}

test('a client is offered no cash option, even when the assessment allows cash', async () => {
  await openAndPick();
  expect(screen.queryByRole('radio', { name: /cash/i })).toBeNull();
  expect(screen.queryByText(/cash/i)).toBeNull();
});

test('Continue pays online through create-order at the reservation amount; /payment/cash is never called', async () => {
  paymentApi.createPaymentOrder.mockReturnValue(new Promise(() => {}));
  await openAndPick();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await settle();
  expect(paymentApi.createCashPayment).not.toHaveBeenCalled();
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(1);
  const body = paymentApi.createPaymentOrder.mock.calls[0][0];
  expect(body).toMatchObject({ amount: 5000, assessmentSessionId: 'as-1', psychologistId: 'd-1' });
  expect(body).not.toHaveProperty('paymentMethod');
});

test('PRICE_NOT_SET: the server message with Chat with us, the modal closes, no retry', async () => {
  const message = "This session can't be booked online right now. Chat with us to book.";
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_NOT_SET' }));
  const onClose = await openAndPick();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await settle();
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalled();
  expect(showError).toHaveBeenCalledTimes(1);
  const [shown, , options] = showError.mock.calls[0];
  expect(shown).toBe(message);
  render(<>{options.actions}</>);
  const chat = screen.getByRole('link', { name: /Chat with us/ });
  expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/);
});

test.each([
  ['refused', (refusal) => clientApi.reserveAssessmentSlot.mockRejectedValue(new ApiError(refusal.message, { status: 400, code: refusal.code }))],
  ['answered as { success: false }', (refusal) => clientApi.reserveAssessmentSlot.mockResolvedValue({ success: false, ...refusal })],
])('PRICE_NOT_SET when the time is reserved, %s: the same message and chat, and no payment is started', async (_, reserve) => {
  const message = "This session can't be booked online right now. Chat with us to book.";
  reserve({ code: 'PRICE_NOT_SET', message });
  const onClose = await openAndPick();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await settle();
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
  expect(showError.mock.calls.map(([shown]) => shown)).toEqual([message]);
  render(<>{showError.mock.calls[0][2].actions}</>);
  expect(screen.getByRole('link', { name: /Chat with us/ })).toBeInTheDocument();
});

test.each([
  ['ASSESSMENT_NOT_RESERVED', 409, 'This assessment time is no longer held. Please pick a time again.'],
  ['ASSESSMENT_NOT_FOUND', 404, 'Assessment session not found'],
])('%s: the message, and the client picks a time again', async (code, status, message) => {
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status, code }));
  const onClose = await openAndPick();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await settle();
  expect(showError).toHaveBeenCalledWith(message, expect.any(String));
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText('Select a date to see available times')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
});

test('PRICE_MISMATCH: the server message as it is (no "Booking failed:" prefix); the choice stays', async () => {
  const message = 'Payment amount does not match selected package/session price. Please refresh and try again.';
  paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_MISMATCH' }));
  const onClose = await openAndPick();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await settle();
  expect(showError).toHaveBeenCalledWith(message, expect.any(String));
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
});

test.each([
  ['its code (story 5.8)', { status: 409, code: 'SLOT_TAKEN' }, 'Kindly choose another start.'],
  ['its words, from koott-b of today', { status: 400 }, 'This time slot is already booked. Please select another time.'],
])('a time taken meanwhile, known by %s: said as today, and a time is picked again', async (_label, more, words) => {
  clientApi.reserveAssessmentSlot.mockRejectedValue(new ApiError(words, more));
  await openAndPick();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await settle();
  expect(showError).toHaveBeenCalledWith('This time slot is already booked. Please select another date and time.', 'Slot Unavailable');
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
});

test('the client API has no cash call to reach for', () => {
  const { paymentApi: real } = jest.requireActual('../../lib/api/client');
  expect(real.createPaymentOrder).toEqual(expect.any(Function));
  expect(real).not.toHaveProperty('createCashPayment');
});
