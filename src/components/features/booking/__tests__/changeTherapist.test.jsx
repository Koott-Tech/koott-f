/** @jest-environment jsdom */
// Change therapist on Review (Figma 11001:10342, 10440): the same time and the new therapist's
// own plan, and what is charged is always the bill shown. Everyone here is made up.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const mockUser = { role: 'client', email: 'client@example.test', profile: { first_name: 'Test', last_name: 'Client', phone_number: '+919999999999' } };
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
// As Next's router: a history.replaceState is seen by usePathname.
const mockPath = { now: '' };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, usePathname: () => mockPath.now }));
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ isLoading: false, login: jest.fn(), logout: jest.fn(), user: mockUser, isAuthenticated: () => true }) }));
jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), trackPopup: jest.fn(), reportPayment: jest.fn() }));
jest.mock('../../login/AuthModal', () => function AuthModal() { return null; });
jest.mock('../../login/PhoneOtpFlow', () => function PhoneOtpFlow() { return null; });
jest.mock('../../../composites/VoiceRing', () => ({ ...jest.requireActual('../../../composites/VoiceRing'), useIntroAudio: () => ({ play: async () => true, pause: () => {} }) }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { holdSlot: jest.fn(), checkCoupon: jest.fn() }, clientReads: { packages: 'packages' }, slotsApi: { answer: jest.fn() }, clientApi: {},
  paymentApi: { createPaymentOrder: jest.fn(() => Promise.reject(new Error('No order in this test.'))) },
}));
jest.mock('../../../../lib/api/useApi', () => ({ useApi: () => ({ data: null }), clearClientReads: jest.fn() }));
jest.mock('../../../../lib/api/public', () => ({ publicApi: { tax: { setting: () => Promise.resolve({ data: null }) } } }));
const mockOrder = jest.fn();
jest.mock('../../../../lib/therapistOrder', () => ({ fetchTherapistOrder: (...a) => mockOrder(...a) }));
const LEELA = { id: 't-1', first_name: 'Leela', last_name: 'Menon', designation: 'Psychologist', individual_session_price: 1299 };
const ASHA = { id: 't-2', first_name: 'Asha', last_name: 'Nair', designation: 'Psychologist', individual_session_price: 1500 };
const RAVI = { id: 't-3', first_name: 'Ravi', last_name: 'Varma', designation: 'Psychologist', individual_session_price: 999 };
const mockList = [LEELA, ASHA, RAVI];
let mockPlans;
jest.mock('../../../../lib/bookingData', () => ({
  loadBookingTherapist: async () => mockList[0], loadBookingTherapists: async () => mockList, loadBookingPackages: async (id) => mockPlans[id],
}));

const { checkoutApi, paymentApi, slotsApi } = require('../../../../lib/api/client');
const { track } = require('../../../../analytics');
const BookPageClient = require('../BookPageClient').default;

let view;
const openPage = () => { mockPath.now = window.location.pathname; view = render(<BookPageClient />); };
const followAddress = async () => { mockPath.now = window.location.pathname; view.rerender(<BookPageClient />); await settle(); };

const DAY = '2026-12-10';
const at = (time) => new Date(`${DAY}T${time}+05:30`).toISOString();
const plan = (id, package_type, session_count, price) => ({ id, package_type, session_count, price, is_active: true });
let starts;
let down;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.scrollTo = jest.fn();
  down = null;
  starts = { 't-1': ['10:00:00', '19:00:00'], 't-2': ['19:00:00'], 't-3': ['10:00:00'] };
  mockPlans = {
    't-1': [plan('l1', 'individual', 1, 1299), plan('l3', 'package_3', 3, 3499)],
    't-2': [plan('a1', 'individual', 1, 1500), plan('a3', 'package_3', 3, 4200)],
    't-3': [plan('r1', 'individual', 1, 999)],
  };
  slotsApi.answer.mockImplementation(async (id, { startDate, endDate }) => {
    if (down === id) throw new Error('down');
    return { ok: true, json: async () => ({ data: { days: DAY >= startDate && DAY <= endDate ? [{ date: DAY, slots: starts[id].map((time) => ({ time, startsAt: at(time) })) }] : [] } }) };
  });
  mockOrder.mockImplementation(async () => ({
    rank: new Map(mockList.map((t, i) => [t.id, i])), nextAt: new Map(mockList.map((t) => [t.id, at(starts[t.id][0])])),
    slotsOnDay: new Map(mockList.map((t) => [t.id, starts[t.id].length])), availability: new Map(),
  }));
  checkoutApi.holdSlot.mockImplementation(async () => ({ ok: true, json: async () => ({ success: true, data: { slotHeldUntil: new Date(Date.now() + 6e5).toISOString() } }) }));
});
afterEach(() => jest.useRealTimers());

const settle = async () => { for (let i = 0; i < 4; i += 1) await act(async () => {}); };
const press = async (name) => { fireEvent.click(await screen.findByRole('button', { name })); await settle(); };
const heading = (name) => screen.findByRole('heading', { level: 1, name });
const names = () => within(screen.getByRole('list', { name: 'Therapists' })).getAllByRole('listitem').map((li) => li.getAttribute('data-therapist'));
const bill = () => screen.getByRole('region', { name: 'The bill' }).textContent;
/** To Review with Leela at 7:00 PM and the plan `planName`, then the pencil by the name. */
const openList = async (planName = /^3 sessions/) => {
  window.history.replaceState(null, '', '/book/leela-menon?type=individual&step=date');
  openPage();
  await press('7:00 PM');
  await press(planName);
  await heading('Review and pay');
  await settle();
  slotsApi.answer.mockClear();
  await press('Change therapist');
  await heading('Change therapist');
  await settle();
};

test('someone free then: the same time, her own plan and price; the bill, the hold and the order are hers', async () => {
  const entries = window.history.length;
  await openList();
  expect(names()).toEqual(['t-1', 't-2']); // the one booked now first; Ravi is not free then
  expect(slotsApi.answer).not.toHaveBeenCalled(); // the one order read settled both
  expect(screen.queryByText('Held', { exact: false })).toBeNull();
  await press(/^Asha Nair/);
  await followAddress();
  expect(await heading('Review and pay')).toBeInTheDocument();
  expect(screen.getByText('Asha Nair')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^When: Thu, 10 Dec, 7:00 PM/ })).toBeInTheDocument();
  expect(bill()).toContain('3 sessions₹4,500Plan saving− ₹300To pay₹4,200');
  expect(checkoutApi.holdSlot.mock.calls.map(([b]) => [b.psychologistId, b.packageId, b.scheduledTime])).toEqual([['t-1', 'l3', '19:00'], ['t-2', 'a3', '19:00']]);
  await press('Agree & pay ₹4,200');
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledTimes(1);
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledWith(expect.objectContaining({
    psychologistId: 't-2', packageId: 'a3', amount: 4200, scheduledDate: DAY, scheduledTime: '19:00:00',
  }));
  // The address is hers, over the old one; the kept booking too; and it was started once.
  expect(window.location.pathname + window.location.search).toBe('/book/asha-nair');
  expect(window.history.length).toBe(entries);
  expect(JSON.parse(localStorage.getItem('koott_booking_draft'))).toMatchObject({ slug: 'asha-nair', therapistId: 't-2', planId: 'a3', price: 4200 });
  expect(track.mock.calls.filter(([e]) => e === 'booking_started')).toHaveLength(1);
});

test('a kept coupon is checked again for her price before anything can be paid', async () => {
  checkoutApi.checkCoupon.mockImplementation(async ({ code, amount }) => ({ ok: true, json: async () => ({ success: true, data: { code, originalAmount: amount, discountAmount: amount / 10, finalAmount: amount * 0.9 } }) }));
  window.history.replaceState(null, '', '/book/leela-menon?type=individual&step=date');
  openPage();
  await press('7:00 PM');
  await press(/^1 session/);
  await heading('Review and pay');
  await press('Add a coupon');
  fireEvent.change(screen.getByLabelText('Coupon code'), { target: { value: 'TEN' } });
  await press('Apply');
  await waitFor(() => expect(bill()).toContain('To pay₹1,169'));
  await press('Change therapist');
  await press(/^Asha Nair/);
  await followAddress();
  await waitFor(() => expect(bill()).toContain('To pay₹1,350'));
  expect(checkoutApi.checkCoupon.mock.calls.map(([b]) => b.amount)).toEqual([1299, 1500]);
  await press('Agree & pay ₹1,350');
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledWith(expect.objectContaining({ amount: 1500, packageId: 'a1', couponCode: 'TEN' }));
});

test('from Everyone, not free then: another time is asked for, and the plan that matches stays chosen', async () => {
  await openList(/^1 session/);
  fireEvent.click(screen.getByRole('tab', { name: 'Everyone' }));
  await settle();
  expect(names()).toEqual(['t-1', 't-2', 't-3']);
  await press(/^Ravi Varma/);
  await followAddress();
  expect(await heading('Pick a time')).toBeInTheDocument();
  expect(screen.queryByText(/just booked/)).toBeNull(); // nobody took it
  // Ravi's times, never Leela's.
  await screen.findByRole('button', { name: '10:00 AM' });
  expect(screen.queryByRole('button', { name: '7:00 PM' })).toBeNull();
  await press('10:00 AM');
  expect(await heading('Review and pay')).toBeInTheDocument();
  expect(bill()).toContain('To pay₹999');
  await press('Agree & pay ₹999');
  expect(paymentApi.createPaymentOrder).toHaveBeenCalledWith(expect.objectContaining({ psychologistId: 't-3', packageId: 'r1', amount: 999, scheduledTime: '10:00:00' }));
});

test('no such plan with the new therapist: the plans, with the time kept and nothing chosen', async () => {
  starts['t-3'] = ['19:00:00'];
  await openList();
  await press(/^Ravi Varma/);
  await followAddress();
  expect(await heading('Choose a plan')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Thu, 10 Dec, 7:00 PM/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^3 sessions/ })).toBeNull();
  await press(/^1 session/);
  expect(await heading('Review and pay')).toBeInTheDocument();
  expect(bill()).toContain('To pay₹999');
});

test('the list is minutes old and she was booked meanwhile: asked again on the tap', async () => {
  await openList();
  starts['t-2'] = ['18:00:00'];
  await press(/^Asha Nair/);
  await followAddress();
  expect(await heading('Pick a time')).toBeInTheDocument();
});

test('her times cannot be read: said on the list, and nothing has changed', async () => {
  await openList();
  down = 't-2';
  await press(/^Asha Nair/);
  await followAddress();
  expect(screen.getByText('We could not check Asha’s times and plans just now. Please try again.')).toBeInTheDocument();
  await press('Back');
  expect(await heading('Review and pay')).toBeInTheDocument();
  expect(bill()).toContain('To pay₹3,499');
  expect(window.location.pathname).toBe('/book/leela-menon');
  expect(checkoutApi.holdSlot).toHaveBeenCalledTimes(1);
});

test('the one booked now, Back or Esc: Review as it was', async () => {
  await openList();
  await press(/^Leela Menon/);
  expect(await heading('Review and pay')).toBeInTheDocument();
  await press('Change therapist');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(await heading('Review and pay')).toBeInTheDocument();
  expect(bill()).toContain('To pay₹3,499');
  expect(checkoutApi.holdSlot).toHaveBeenCalledTimes(1);
});
