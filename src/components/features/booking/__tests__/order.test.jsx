/** @jest-environment jsdom */
// The 31 Dec order: kind → time → plan → the number (only when not signed in) → Review.
// Everyone here is made up.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const CLIENT = { role: 'client', email: 'client@example.test', profile: { first_name: 'Test', last_name: 'Client', phone_number: '+919999999999' } };
let mockUser;
const mockAuth = { isLoading: false, login: jest.fn(), logout: jest.fn() };
const mockRouter = { push: jest.fn(), back: jest.fn() };
let mockTherapist;
let mockPlans;
let mockOwned;
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ ...mockAuth, user: mockUser, isAuthenticated: () => Boolean(mockUser) }) }));
jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), trackPopup: jest.fn(), reportPayment: jest.fn() }));
jest.mock('../../login/AuthModal', () => function AuthModal() { return null; });
jest.mock('../../login/PhoneOtpFlow', () => function PhoneOtpFlow({ open, onClose, onDone }) {
  return open ? (
    <div role="dialog" aria-label="number">
      <button type="button" onClick={onClose}>close number</button>
      <button type="button" onClick={() => onDone({ phone: '+919999999999', token: 't', created: true, about: { name: 'New Person', email: 'new@example.test' }, auth: { user: { role: 'client' } } })}>code is right</button>
      <button type="button" onClick={() => onDone({ phone: '+919999999999', token: 't', found: true, name: 'Test Client', auth: { user: { role: 'client' } } })}>number is known</button>
    </div>
  ) : null;
});
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: {}, clientReads: { packages: 'packages' }, slotsApi: { answer: jest.fn() }, clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn(() => Promise.resolve({ success: true })) },
  paymentApi: { createPaymentOrder: jest.fn(() => Promise.reject(new Error('No order in this test.'))) },
}));
jest.mock('../../../../lib/api/useApi', () => ({
  useApi: (read) => ({ data: read ? { data: { clientPackages: mockOwned } } : null }), clearClientReads: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../../../lib/api/public', () => ({ publicApi: { tax: { setting: () => Promise.resolve({ data: null }) } } }));
jest.mock('../../../../lib/bookingData', () => ({
  loadBookingTherapist: () => Promise.resolve(mockTherapist), loadBookingPackages: () => Promise.resolve(mockPlans),
}));

const { clientApi, paymentApi, slotsApi } = require('../../../../lib/api/client');
const { track } = require('../../../../analytics');
const BookingFlow = require('../BookingFlow').default;

const DAY = '2026-12-10';
const plan = (id, package_type, session_count, price) => ({ id, package_type, session_count, price, is_active: true });
const THERAPIST = { id: 't-1', first_name: 'Leela', last_name: 'Menon', designation: 'Psychologist' };
const STARTS = {
  individual: ['10:00:00', '19:00:00'], couple: ['10:00:00', '18:00:00'], psychiatry_15: ['10:00:00', '10:15:00'], psychiatry_30: ['10:00:00'],
};
let free;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = jest.fn();
  mockUser = null;
  mockOwned = [];
  mockTherapist = THERAPIST;
  mockPlans = [plan('one', 'individual', 1, 1299), plan('three', 'package_3', 3, 3499), plan('couple', 'couple', 1, 1800)];
  free = () => [DAY];
  slotsApi.answer.mockImplementation(async (id, { type, startDate, endDate }) => ({ ok: true, json: async () => ({ data: {
    days: free().filter((date) => date >= startDate && date <= endDate).map((date) => ({
      date, slots: STARTS[type].map((time) => ({ time, startsAt: new Date(`${date}T${time}+05:30`).toISOString() })),
    })),
  } }) }));
});
afterEach(() => jest.useRealTimers());

const open = async (search = '') => {
  window.history.replaceState(null, '', `/book/leela${search ? `?${search}` : ''}`);
  render(<BookingFlow slug="leela" />);
  await act(async () => {});
  await act(async () => {});
};
const press = async (name) => { fireEvent.click(await screen.findByRole('button', { name })); await act(async () => {}); };
const heading = (name) => screen.findByRole('heading', { level: 1, name });
const steps = () => track.mock.calls.filter(([e]) => e === 'booking_step_viewed').map(([, p]) => p.step);

test('kind, time, plan, the number, Review; the order is for the person paying, by video', async () => {
  await open();
  expect(screen.queryByRole('dialog')).toBeNull(); // the number is not asked on arrival
  expect(await heading('What kind of session?')).toBeInTheDocument();
  expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
  await press(/^Individual/);
  expect(await heading('Pick a time')).toBeInTheDocument();
  expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
  expect(screen.queryByText('In person')).toBeNull(); // online only: no switch
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  await press('7:00 PM');
  expect(await heading('Choose a plan')).toBeInTheDocument();
  expect(screen.getByText('Step 3 of 3')).toBeInTheDocument();
  await press(/^3 sessions/);
  await screen.findByRole('dialog', { name: 'number' });
  // Closed: still on the plans, everything kept.
  await press('close number');
  expect(screen.getByRole('heading', { level: 1, name: 'Choose a plan' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^3 sessions/ })).toHaveAttribute('aria-pressed', 'true');
  await press(/^3 sessions/);
  await screen.findByRole('dialog', { name: 'number' });
  mockUser = CLIENT;
  await press('code is right');
  expect(await heading('Review and pay')).toBeInTheDocument();
  expect(steps()).toEqual(['type', 'time', 'plan', 'phone', 'plan', 'phone', 'review']);
  expect(track.mock.calls.filter(([e]) => e === 'details_completed')).toHaveLength(1);
  await press(/^Pay /);
  const order = paymentApi.createPaymentOrder.mock.calls[0][0];
  expect(order).toMatchObject({ packageId: 'three', scheduledTime: '19:00:00', sessionPlace: 'online', sessionMode: 'video', clientName: 'New Person' });
  expect(order.bookingFor).toBeUndefined();
});

test('a signed-in client is not asked for the number; Back goes plan, time, kind', async () => {
  mockUser = CLIENT;
  await open();
  await press(/^Individual/);
  await press('10:00 AM');
  await press(/^Single session/);
  expect(await heading('Review and pay')).toBeInTheDocument();
  await press('Back');
  expect(await heading('Choose a plan')).toBeInTheDocument();
  await press('Back');
  expect(await heading('Pick a time')).toBeInTheDocument();
  // Coming back to a time already picked: Continue keeps it.
  expect(screen.getByRole('button', { name: '10:00 AM' })).toHaveAttribute('aria-pressed', 'true');
  await press('Continue');
  expect(await heading('Choose a plan')).toBeInTheDocument();
  await press('Back');
  await press('Back');
  expect(await heading('What kind of session?')).toBeInTheDocument();
});

test.each([['10:00 AM', true], ['7:00 PM', false]])('another kind keeps the time only when it fits: %s', async (time, kept) => {
  mockUser = CLIENT;
  await open();
  await press(/^Individual/);
  await press(time);
  await heading('Choose a plan');
  await press('Back');
  await press('Back');
  await press(/^Couple/);
  await heading('Pick a time');
  await screen.findByRole('button', { name: '6:00 PM' });
  await waitFor(() => expect(Boolean(screen.queryByRole('button', { name: 'Continue' }))).toBe(kept));
  expect(screen.queryByRole('button', { name: /just booked/ })).toBeNull();
});

test('a psychiatrist: no kind to choose; 15 minutes first, and 30 asks for the time again when it does not fit', async () => {
  mockUser = CLIENT;
  mockTherapist = { ...THERAPIST, designation: 'Consultant Psychiatrist' };
  mockPlans = [plan('p15', 'psychiatry_15', 1, 700), plan('p30', 'psychiatry_30', 1, 1200)];
  await open();
  await press('10:15 AM');
  await heading('Choose a plan');
  expect(steps()).toEqual(['time', 'plan']);
  await press(/^30-min consultation/);
  expect(await heading('Pick a time')).toBeInTheDocument();
  await press('10:00 AM');
  expect(await heading('Review and pay')).toBeInTheDocument();
  await press(/^Pay /);
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledWith(expect.objectContaining({ packageId: 'p30', scheduledTime: '10:00:00' }));
});

test('a therapist who meets in person: the switch, the place, and no call mode in the order', async () => {
  mockUser = CLIENT;
  mockTherapist = { ...THERAPIST, session_modes: ['online', 'offline'], city: 'Calicut' };
  await open('type=individual&step=date');
  fireEvent.click(await screen.findByText('In person'));
  expect(await screen.findByText(/Koott, Calicut/)).toBeInTheDocument();
  await press('10:00 AM');
  await press(/^Single session/);
  await press(/^Pay /);
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledWith(expect.objectContaining({ sessionPlace: 'in_person', sessionMode: null }));
});

test('a number that has an account: the welcome, then Review, with no name asked for in between', async () => {
  mockAuth.login.mockImplementationOnce(() => { mockUser = CLIENT; });
  await open();
  await press(/^Individual/);
  await press('10:00 AM');
  await press(/^Single session/);
  fireEvent.click(await screen.findByText('number is known'));
  await act(async () => {});
  expect(await screen.findByRole('dialog', { name: 'We found your account' })).toBeInTheDocument();
  await press('Continue booking');
  // The name sheet, open for one frame, was closed by the welcome, which took her back to the plans.
  expect(await heading('Review and pay')).toBeInTheDocument();
});

test('the clinic is called the same on the time step and on Review', async () => {
  mockUser = CLIENT;
  mockTherapist = { ...THERAPIST, session_modes: ['online', 'in_person'], office_address: '12 MG Road, Kochi, Kerala 682016' };
  await open('type=individual&step=date');
  fireEvent.click(await screen.findByText('In person'));
  expect(await screen.findByText('Koott, Kochi')).toBeInTheDocument();
  await press('10:00 AM');
  await press(/^Single session/);
  expect(await screen.findByRole('button', { name: /^Where: Koott, Kochi/ })).toBeInTheDocument();
});

const slot = { date: DAY, time: '10:00:00', startsAt: '2026-12-10T04:30:00.000Z' };
test.each([
  ['a time and a plan, left at the details', { slot, planId: 'three', step: 3 }, 'Review and pay'],
  ['a plan without a time', { planId: 'three', step: 2 }, 'Pick a time'],
  ['a kind alone', { step: 2 }, 'Pick a time'],
  ['a time without a plan', { slot, step: 2 }, 'Choose a plan'],
])('a booking kept from before the new order: %s', async (_, kept, title) => {
  mockUser = CLIENT;
  localStorage.setItem('koott_booking_draft', JSON.stringify({ slug: 'leela', therapistId: 't-1', kind: 'individual', bookingFor: 'someone', updatedAt: Date.now(), ...kept }));
  await open('resume=1');
  expect(await heading(title)).toBeInTheDocument();
});

test('a link with a time and a plan, not signed in: the plans, with nothing asked on arrival', async () => {
  await open(`type=individual&date=${DAY}&time=10:00&plan=three`);
  expect(await heading('Choose a plan')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /^3 sessions/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a pack held with this therapist: one press, and a session of it is booked', async () => {
  mockUser = CLIENT;
  mockOwned = [{ id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: plan('three', 'package_3', 3, 3499) }];
  await open('type=individual&step=date');
  await press('10:00 AM');
  expect(await heading('Use your pack')).toBeInTheDocument();
  await press('Use 1 session');
  await press('Book session');
  expect(clientApi.bookRemainingSession).toHaveBeenCalledWith(expect.objectContaining({ package_id: 'cp-1', scheduled_time: '10:00:00' }));
});

test('the fortnight is full: the first later day is shown; with none, fully booked and two ways on', async () => {
  free = () => ['2027-01-05'];
  await open('type=individual&step=date');
  expect(await screen.findByRole('button', { name: 'Tue 5 January 2 slots' })).toHaveAttribute('aria-pressed', 'true');
  cleanup();
  free = () => [];
  await open('type=individual&step=date');
  expect(await screen.findByText(/Leela is fully booked/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Tell me when Leela is free' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
  expect(screen.getByRole('link', { name: 'See similar therapists' })).toHaveAttribute('href', '/book-malayali-psychologists');
});

test('signed in with no email on the account: it is asked over Review, and Pay follows', async () => {
  mockUser = { ...CLIENT, email: '' };
  await open('type=individual&step=date');
  await press('10:00 AM');
  await press(/^3 sessions/);
  const sheet = await screen.findByRole('dialog', { name: 'What should Leela call you?' });
  fireEvent.change(within(sheet).getByLabelText('Email id'), { target: { value: 'asha@example.com' } });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Continue to review' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', { name: /^Pay/ })).toBeEnabled();
});
