/** @jest-environment jsdom */
// /book leaves out a plan whose price is missing or 0 (koott-b gives every new therapist a single
// session at ₹0 until Admin approves a price). What is paid already stays. Everyone here is made up.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
jest.mock('../../../../lib/api/public', () => ({ publicApi: {
    tax: { setting: () => Promise.resolve({ data: null }) },
    therapists: {
      list: () => Promise.resolve({ data: { psychologists: [mockTherapist] } }),
      packages: () => Promise.resolve({ data: { packages: mockPlans } }),
    },
  } }));
let tests = 0;
let mockPlans;
let mockTherapist;

const { clientApi, paymentApi, slotsApi } = require('../../../../lib/api/client');
const BookingFlow = require('../BookingFlow').default;


const DAY = '2026-12-10';
const SINGLE = { id: 'k-one', package_type: 'individual', session_count: 1, price: 1200, is_active: true };
const LEELA = { id: 't-1', slug: 'leela', first_name: 'Leela', last_name: 'Menon', designation: 'Child psychologist', price: 1200 };
const HELD = { id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: { ...SINGLE, id: 'k-3', package_type: 'package_3', session_count: 3, price: 0 } };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = jest.fn();
  mockPlans = [SINGLE];
  mockTherapist = LEELA;
  jest.setSystemTime(new Date(Date.parse('2026-12-08T04:30:00Z') + 6 * 60 * 1000 * (tests += 1))); // past what the module keeps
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

const NONE = 'No plans published for this option yet.';
const THREE = { id: 'k-3', package_type: 'package_3', session_count: 3, price: 3300, is_active: true };
const toPlans = async (search = 'type=individual&step=date') => { await open(search); await press('10:00 AM'); };

test.each([0, '0.00', null, undefined])('a single session priced %p is left out; the package is offered', async (price) => {
  mockPlans = [{ ...SINGLE, price }, THREE];
  await toPlans();
  expect(await screen.findByRole('button', { name: /3 sessions.*3,300/ })).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/₹0(?![\d,])/);
  expect(screen.queryByText(NONE)).toBeNull();
});

test('none has a price: the sentence, no ₹0, no order', async () => {
  mockTherapist = { ...LEELA, price: 0 };
  mockPlans = [{ ...SINGLE, price: 0 }, { ...THREE, price: null }];
  await toPlans();
  expect(await screen.findByText(NONE)).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/₹/);
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
});

test('an old link to a plan that has no price now: back to the plans, never to Pay', async () => {
  mockPlans = [{ ...SINGLE, price: 0 }];
  await open(`type=individual&date=${DAY}&time=09:00:00&plan=k-one`);
  expect(await screen.findByText(NONE)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Pay/ })).toBeNull();
});

test('a session of a package that is paid stands at 0 and is booked as before', async () => {
  mockPlans = [{ ...SINGLE, price: 0 }];
  await open('package=cp-1');
  await press('10:00 AM');
  await press('Confirm booking');
  expect(clientApi.bookRemainingSession).toHaveBeenCalledWith(expect.objectContaining({ package_id: 'cp-1', scheduled_time: '10:00:00' }));
  expect(await screen.findByRole('heading', { name: 'Session booked' })).toBeInTheDocument();
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
});
