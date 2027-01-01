/** @jest-environment jsdom */
// Story 2.4: /book for a therapist who takes no new bookings. Sessions already paid for are
// booked through to the end with no price; a new booking stops at koott-b's sentence, with
// another therapist or the team, and nothing is sent to payment. Everyone here is made up.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const mockAuth = {
  user: { role: 'client', email: 'client@example.test', profile: { first_name: 'Test', last_name: 'Client', phone_number: '+919999999999', year_of_birth: 1990 } },
  isAuthenticated: () => true, isLoading: false, login: jest.fn(), logout: jest.fn(),
};
const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), trackPopup: jest.fn(), reportPayment: jest.fn() }));
jest.mock('../../login/AuthModal', () => function AuthModal() { return null; });
jest.mock('../../login/PhoneOtpFlow', () => function PhoneOtpFlow() { return null; });
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: {}, paymentApi: { createPaymentOrder: jest.fn(() => Promise.reject(new Error('No order in this test.'))) }, clientReads: { packages: () => null }, slotsApi: { answer: jest.fn() },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn(() => Promise.resolve({ success: true })) },
}));
jest.mock('../../../../lib/api/useApi', () => ({ useApi: () => ({ data: null }), clearClientReads: jest.fn(() => Promise.resolve()) }));
jest.mock('../../../../lib/api/public', () => ({ publicApi: { tax: { setting: () => Promise.resolve({ data: null }) } } }));
let mockPlans;
let mockTherapist;
jest.mock('../../../../lib/bookingData', () => ({
  loadBookingTherapist: jest.fn(() => Promise.resolve(mockTherapist)),
  loadBookingPackages: jest.fn(() => Promise.resolve(mockPlans)),
}));

const { clientApi, paymentApi, slotsApi } = require('../../../../lib/api/client');
const BookingFlow = require('../BookingFlow').default;

const { loadBookingPackages } = require('../../../../lib/bookingData');
const { ApiError } = require('../../../../lib/api/errors');

const DAY = '2026-12-10';
const SINGLE = { id: 'k-one', package_type: 'individual', session_count: 1, price: 1200, is_active: true };
const LEELA = { id: 't-1', first_name: 'Leela', last_name: 'Menon', designation: 'Child psychologist', price: 1200 };
const HIDDEN = { ...LEELA, shown_on_site: false, bookable: false, can_use_paid: true };
const LEFT = { ...HIDDEN, can_use_paid: false };
const NOT_NOW = 'This therapist is not taking bookings right now. Please choose another therapist, or talk to our team.';
const NO_LONGER = 'Your therapist is no longer taking sessions. Please contact our team to move your remaining sessions to another therapist.';
const HELD = { id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: { ...SINGLE, id: 'k-3', package_type: 'package_3', session_count: 3, price: 3300 } };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = jest.fn();
  mockPlans = [SINGLE];
  mockTherapist = HIDDEN;
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [HELD] } });
  slotsApi.answer.mockImplementation(async () => ({
    ok: true, json: async () => ({ data: { sessionMinutes: 50, days: [{ date: DAY, slots: ['09:00:00', '10:00:00'].map((time) => ({ time, startsAt: new Date(`${DAY}T${time}+05:30`).toISOString() })) }] } }),
  }));
});
afterEach(() => jest.useRealTimers());

const open = async (search) => {
  window.history.replaceState(null, '', `/book/leela?${search}`);
  const view = render(<BookingFlow slug="leela" />);
  await act(async () => {});
  await act(async () => {});
  return view;
};
const press = async (name) => { fireEvent.click(await screen.findByRole('button', { name })); await act(async () => {}); };
// ₹0 is what a session of a pack costs (31 Dec design), not a price.
const noPrice = () => expect(document.body.textContent).not.toMatch(/₹(?!0(?![\d,]))|Total/);

test.each([['an old link', 'type=individual&date=2026-12-10&time=09:00:00&plan=k-one'], ['the address alone', ''], ['a kept draft', 'resume=1']])(
  'a new booking by %s: the sentence and two ways on; no price, times or plans read',
  async (_, search) => {
    localStorage.setItem('koott_booking_draft', JSON.stringify({ slug: 'leela', therapistId: 't-1', kind: 'individual', slot: { date: DAY, time: '09:00:00', startsAt: '2026-12-10T03:30:00.000Z' }, planId: 'k-one', price: 1200, step: 3, updatedAt: Date.now() }));
    await open(search);
    expect(await screen.findByText(NOT_NOW)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Not taking new bookings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose another therapist' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(screen.getByRole('link', { name: 'Talk to our team' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    noPrice();
    expect(slotsApi.answer).not.toHaveBeenCalled();
    expect(loadBookingPackages).not.toHaveBeenCalled();
    expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
  },
);

test('sessions already paid for: a time, Review, booked, and no price anywhere', async () => {
  await open('package=cp-1');
  noPrice();
  await press('10:00 AM');
  expect(await screen.findByRole('heading', { name: 'Review and book' })).toBeInTheDocument();
  noPrice();
  await press('Confirm booking');
  expect(clientApi.bookRemainingSession).toHaveBeenCalledWith(expect.objectContaining({ package_id: 'cp-1', scheduled_time: '10:00:00' }));
  expect(await screen.findByText('Booked')).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Session booked' }, { timeout: 4000 })).toBeInTheDocument();
  noPrice();
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
});

test('from Quick rebook, with a time: straight to Review', async () => {
  await open(`package=cp-1&date=${DAY}&time=10:00:00`);
  expect(await screen.findByRole('heading', { name: 'Review and book' })).toBeInTheDocument();
  expect(screen.getByText(/10:00 AM/)).toBeInTheDocument();
  noPrice();
});

test('sessions paid for with someone who has left: their sentence, and the team only', async () => {
  mockTherapist = LEFT;
  await open('package=cp-1');
  expect(await screen.findByText(NO_LONGER)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Talk to our team' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Choose another therapist' })).toBeNull();
  expect(slotsApi.answer).not.toHaveBeenCalled();
});

test('koott-b refuses at the confirm (409 THERAPIST_NO_LONGER_AVAILABLE): its own sentence, not an error', async () => {
  const words = 'Your therapist is no longer taking sessions. Please contact our team.';
  clientApi.bookRemainingSession.mockRejectedValueOnce(new ApiError(words, { status: 409, code: 'THERAPIST_NO_LONGER_AVAILABLE' }));
  await open(`package=cp-1&date=${DAY}&time=10:00:00`);
  await press('Confirm booking');
  expect(await screen.findByText(words)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Talk to our team' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).toBeNull();
});

test('a therapist switched off while the client was booking (create-order 404 THERAPIST_NOT_BOOKABLE): the same notice', async () => {
  mockTherapist = LEELA;
  paymentApi.createPaymentOrder.mockRejectedValueOnce(new ApiError(NOT_NOW, { status: 404, code: 'THERAPIST_NOT_BOOKABLE' }));
  await open('type=individual&step=date');
  await press('10:00 AM');
  await press(/1,200/);
  await screen.findByRole('heading', { name: 'Review and pay' });
  await press(/^Agree & pay/);
  expect(await screen.findByText(NOT_NOW)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Choose another therapist' })).toBeInTheDocument();
  noPrice();
});

test('someone who takes no bookings leaves no kept draft behind; someone who does, leaves one', async () => {
  const link = `type=individual&date=${DAY}&time=09:00:00`;
  await open(link);
  await screen.findByText(NOT_NOW);
  expect(localStorage.getItem('koott_booking_draft')).toBeNull();
  cleanup();
  mockTherapist = LEELA;
  await open(link);
  await waitFor(() => expect(localStorage.getItem('koott_booking_draft')).toContain('"slug":"leela"'));
});

test('the package could not be read: Try again reads it again, and the booking goes on', async () => {
  clientApi.getClientPackages.mockRejectedValueOnce(new Error('down'));
  await open('package=cp-1');
  expect(screen.getByText(/We could not load your package just now/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'My Packages' })).toBeNull();
  await press('Try again');
  expect(await screen.findByRole('heading', { name: 'Pick a time' })).toBeInTheDocument();
});

test.each([
  ['not found', [], /could not find that package/],
  ['all booked', [{ ...HELD, remaining_sessions_for_booking: 0 }], /already booked/],
])('a package that cannot be booked from (%s): back to My Packages', async (_, rows, words) => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: rows } });
  await open('package=cp-1');
  expect(screen.getByText(words)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'My Packages' })).toHaveAttribute('href', '/profile/packages');
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});
