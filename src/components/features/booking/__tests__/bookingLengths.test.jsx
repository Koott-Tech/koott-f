/** @jest-environment jsdom */
// Story 5.8: /book's own page, from the plan to Review, with a child specialist's package:
// every read of the free times asks for her package's own length, the page says that length,
// and a time picked before the plan is kept only if a session of that length starts then.
// koott-b's answer is made up: 'now' cuts her types, 'before' (until 5.8) answers 50-minute
// starts for a word it doesn't know. Everyone here is made up.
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
jest.mock('../../../../lib/api/public', () => ({ publicApi: { tax: { setting: () => Promise.resolve({ data: null }) } } }));
let mockPlans;
jest.mock('../../../../lib/bookingData', () => ({
  loadBookingTherapist: () => Promise.resolve({ id: 't-1', first_name: 'Leela', last_name: 'Menon', designation: 'Child psychologist' }),
  loadBookingPackages: () => Promise.resolve(mockPlans),
}));

jest.mock('../../../primitives/Toast', () => ({ showToast: jest.fn(), ToastRegion: () => null }));
const { showToast } = require('../../../primitives/Toast');
const { clientApi, paymentApi, slotsApi } = require('../../../../lib/api/client');
const BookingFlow = require('../BookingFlow').default;

const DAY = '2026-12-10';
const CHILD = { id: 'k-child', package_type: 'cs_init_child', session_count: 1, price: 3000, is_active: true };
const SINGLE = { id: 'k-one', package_type: 'individual', session_count: 1, price: 1200, is_active: true };
const STARTS = { 50: ['09:00:00', '10:00:00', '11:00:00'], 90: ['09:00:00', '10:40:00', '12:20:00'] };

let api;
let taken;
beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = jest.fn();
  api = 'now';
  taken = [];
  mockPlans = [SINGLE, CHILD];
  slotsApi.answer.mockImplementation(async (id, { type }) => {
    const minutes = api === 'now' && type === 'cs_init_child' ? 90 : 50;
    const slots = STARTS[minutes].filter((t) => !taken.includes(t)).map((time) => ({ time, startsAt: new Date(`${DAY}T${time}+05:30`).toISOString() }));
    return { ok: true, json: async () => ({ data: { sessionMinutes: minutes, days: [{ date: DAY, slots }] } }) };
  });
});
afterEach(() => jest.useRealTimers());

const open = async (search) => {
  window.history.replaceState(null, '', `/book/leela?${search}`);
  render(<BookingFlow slug="leela" />);
  await act(async () => {});
  await act(async () => {});
};
const asked = () => slotsApi.answer.mock.calls.map(([, q]) => q.type);
const press = async (name) => { fireEvent.click(await screen.findByRole('button', { name })); await act(async () => {}); };

test('the next session of a held package: picked, reviewed and booked at 90 minutes; the repeat reads ask the same', async () => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [{
    id: 'cp-1', psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2, package: { ...CHILD, session_count: 3 },
  }] } });
  await open('package=cp-1');
  await screen.findByRole('button', { name: '10:40 AM' });
  const first = asked().length;
  // The tab comes back: the strip and the month are read again.
  await act(async () => { window.dispatchEvent(new Event('focus')); });
  await waitFor(() => expect(asked().length).toBe(first + 2));
  expect(new Set(asked())).toEqual(new Set(['cs_init_child']));
  expect(screen.getByRole('button', { name: '10:40 AM' })).toBeInTheDocument();
  await press('10:40 AM');
  expect(await screen.findByRole('heading', { name: 'Review and book' })).toBeInTheDocument(); // nothing to pay (story 2.4)
  expect(screen.getByRole('button', { name: /^When: .*10:40 AM, IST, 90 minutes/ })).toBeInTheDocument();
  await press('Confirm booking');
  expect(clientApi.bookRemainingSession).toHaveBeenCalledWith(expect.objectContaining({ scheduled_date: DAY, scheduled_time: '10:40:00' }));
});

describe('a first purchase', () => {
  const deepLink = (time) => `type=individual&date=${DAY}&time=${time}&plan=${CHILD.id}`;

  /** Back on the slot step. Nobody took the time picked, so nothing says that somebody did. */
  const askedAgain = async () => {
    expect(await screen.findByRole('heading', { name: 'Pick a time' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /just booked/i })).toBeNull();
    expect(showToast).not.toHaveBeenCalled();
  };

  test.each([['now', '10:40 AM'], ['before', '10:00 AM']])(
    'koott-b %s 5.8: her own type is asked for, its answer offered, and 90 minutes said',
    async (version, label) => {
      api = version;
      await open('type=individual&step=date');
      await press('10:00 AM'); // no plan yet: the 50-minute starts
      expect(new Set(asked())).toEqual(new Set(['individual']));
      expect(await screen.findByRole('button', { name: /50 min.*1,200/ })).toBeInTheDocument();
      await press(/90 min.*3,000/);
      expect(asked().slice(-2)).toEqual(['cs_init_child', 'cs_init_child']);
      if (version === 'now') {
        // Nothing of 90 minutes starts at 10:00: the times again, hers.
        await askedAgain();
        expect(screen.queryByRole('button', { name: '10:00 AM' })).toBeNull();
        expect(screen.getByText('Individual Therapy · 90 min')).toBeInTheDocument();
        // The plan still stands: with a new time, Review.
        await press(label);
        expect(await screen.findByText(/, 10:40 AM$/)).toBeInTheDocument();
        expect(screen.getByText('IST, 90 minutes')).toBeInTheDocument();
      } else {
        // These are the starts it books, so the time stays.
        expect(await screen.findByRole('heading', { name: 'Review and pay' })).toBeInTheDocument();
        expect(screen.getByText(/, 10:00 AM$/)).toBeInTheDocument();
        expect(screen.getByText('IST, 90 minutes')).toBeInTheDocument();
      }
    },
  );

  test('a time and a plan from a link: kept when her session starts then', async () => {
    await open(deepLink('09:00'));
    expect(await screen.findByRole('heading', { name: 'Review and pay' })).toBeInTheDocument();
    expect(asked().at(-1)).toBe('cs_init_child');
    expect(screen.queryByRole('heading', { name: 'Pick a time' })).toBeNull();
  });

  test('a time and a plan from a link: asked again when it does not', async () => {
    await open(deepLink('10:00'));
    await askedAgain();
  });

  test('a time and a plan from a link: one only the plan’s own times have waits for the plan, and is kept', async () => {
    const plans = mockPlans;
    let come;
    mockPlans = new Promise((resolve) => { come = () => resolve(plans); });
    await open(deepLink('10:40')); // no 50-minute session starts then
    await waitFor(() => expect(asked()).toContain('individual'));
    await act(async () => {});
    await act(async () => { come(); });
    expect(await screen.findByText(/, 10:40 AM$/)).toBeInTheDocument();
    expect(screen.getByText('IST, 90 minutes')).toBeInTheDocument();
  });

  test.each([['', true], [', with no plans to be had', false]])('a time from a link that somebody took: that is still said%s', async (_label, sold) => {
    if (!sold) mockPlans = [];
    taken = ['10:00:00'];
    await open(`type=individual&date=${DAY}&time=10:00&plan=${SINGLE.id}`);
    expect(await screen.findByRole('button', { name: /^10:00 AM ?, just booked$/ })).toBeDisabled();
    expect(showToast).toHaveBeenCalledWith('10:00 AM was just booked. Pick another', { icon: 'info-circle' });
    expect(screen.getByRole('heading', { name: 'Pick a time', hidden: true })).toBeInTheDocument();
  });

  /** The strip's fortnight is asked for from today, the month from its 1st; each a day before. */
  const isMonth = (q) => q.startDate === '2026-11-30';

  // Each of the two re-reads has its own list to keep: the month's shows where the strip has none.
  test.each([
    ['the strip', (q) => !isMonth(q), false],
    ['the month', isMonth, true],
  ])('a re-read of %s asked for before the plan was chosen comes late: dropped', async (_label, isLate, stripFails) => {
    await open('type=individual&step=date');
    await press('9:00 AM');
    const usual = slotsApi.answer.getMockImplementation();
    const late = [];
    slotsApi.answer.mockImplementation((id, q) => {
      if (q.type === 'individual' && isLate(q)) return new Promise((done) => { late.push(async () => done(await usual(id, q))); });
      return stripFails && !isMonth(q) ? Promise.reject(new Error('down')) : usual(id, q);
    });
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await waitFor(() => expect(late).toHaveLength(1));
    await press(/3,000/);
    expect(await screen.findByRole('heading', { name: 'Review and pay' })).toBeInTheDocument();
    await act(async () => { await late[0](); });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('button', { name: '10:40 AM' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '11:00 AM' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Thu 10 December 3 slots' })).toBeEnabled(); // the day, not "Checking…" for good
  });

  /* The plan is chosen after the time, and the times of its length cannot be read just then. */
  describe('the free times not read when the plan is chosen', () => {
    const pay = () => screen.getByRole('button', { name: /^Agree & pay / });
    /** To Review with a time and then a plan; `fails` says which reads fail from then on. Answers their end. */
    const reviewWith = async (time, planPrice, fails) => {
      await open('type=individual&step=date');
      await press(time);
      const usual = slotsApi.answer.getMockImplementation();
      slotsApi.answer.mockImplementation((id, q) => (fails(q) ? Promise.reject(new Error('down')) : usual(id, q)));
      await press(planPrice);
      await screen.findByRole('heading', { name: 'Review and pay' });
      return () => slotsApi.answer.mockImplementation(usual);
    };
    const NOT_READ = /We could not load the free times\./;

    test('a time of another length waits: nothing can be paid until it is checked, and it is kept when it fits', async () => {
      const back = await reviewWith('9:00 AM', /3,000/, () => true);
      expect(pay()).toBeDisabled();
      expect(screen.getByText(NOT_READ)).toBeInTheDocument();
      await press('Try again');
      expect(pay()).toBeDisabled();
      back();
      await press('Try again');
      await waitFor(() => expect(pay()).toBeEnabled());
      expect(screen.queryByText(NOT_READ)).toBeNull();
      expect(screen.getByRole('button', { name: /^When: .*9:00 AM, IST, 90 minutes/ })).toBeInTheDocument();
      await press(/^Agree & pay /);
      expect(paymentApi.createPaymentOrder).toHaveBeenCalledWith(expect.objectContaining({ scheduledTime: '09:00:00' }));
    });

    test('read again by itself, and it does not fit: asked again, and nobody is said to have taken it', async () => {
      const back = await reviewWith('10:00 AM', /3,000/, () => true);
      expect(pay()).toBeDisabled();
      back();
      await act(async () => { window.dispatchEvent(new Event('focus')); });
      await askedAgain();
      expect(screen.getByRole('button', { name: '10:40 AM' })).toBeInTheDocument();
      expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
    });

    test('"Continue to payment" on the way out does not go around it', async () => {
      await reviewWith('10:00 AM', /3,000/, () => true);
      const link = document.body.appendChild(Object.assign(document.createElement('a'), { href: '/faq', textContent: 'Elsewhere' }));
      fireEvent.click(link);
      await press('Continue to payment');
      link.remove();
      expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { name: 'Review and pay' })).toBeInTheDocument();
    });

    test('a time picked from the days that could be read needs no other check', async () => {
      await reviewWith('10:00 AM', /3,000/, isMonth);
      expect(pay()).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: /^When: / }));
      await press('10:40 AM');
      await waitFor(() => expect(pay()).toBeEnabled());
      expect(screen.getByRole('button', { name: /^When: .*10:40 AM, IST, 90 minutes/ })).toBeInTheDocument();
    });

    test('a time of the same length is kept, and can be paid', async () => {
      await reviewWith('10:00 AM', /1,200/, () => true);
      expect(pay()).toBeEnabled();
      expect(screen.queryByText(NOT_READ)).toBeNull();
    });
  });

  test('a single session of another plan stays at 50 minutes', async () => {
    await open(`type=individual&date=${DAY}&time=10:00&plan=${SINGLE.id}`);
    expect(await screen.findByText(/, 10:00 AM$/)).toBeInTheDocument();
    expect(screen.getByText('IST, 50 minutes')).toBeInTheDocument();
    expect(new Set(asked())).toEqual(new Set(['individual']));
  });
});
