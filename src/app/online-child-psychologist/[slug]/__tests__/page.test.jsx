/** @jest-environment jsdom */
/**
 * Story 5.7: a psychiatrist's 15 and 30 minute consultations on the old therapist
 * page are sold from the therapist's own packages. Each test drives the real page and
 * looks at what it asks koott-b for: the times, the slot request and the order.
 *
 * Everyone here is made up. The rates on a record differ from the packages on purpose,
 * to show which price is used.
 */
import { Suspense } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@/lib/api/errors';
import TherapistProfilePage from '../page';

const mockAuth = { user: null, value: null };
const signedInAs = (user) => {
  mockAuth.user = user;
  mockAuth.value = { user, isAuthenticated: () => Boolean(user), hasRole: (r) => user?.role === r };
};
const mockNotify = { showError: jest.fn(), showWarning: jest.fn(), showSuccess: jest.fn() };

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('../../../../contexts/AuthContext', () => ({
  // One object per user, as the real context keeps it between renders.
  useAuth: () => mockAuth.value,
}));
jest.mock('../../../../contexts/NotificationContext', () => ({ useNotification: () => mockNotify }));
jest.mock('../../../../lib/api/session', () => ({
  ...jest.requireActual('../../../../lib/api/session'),
  loadAuthData: () => (mockAuth.user ? { user: mockAuth.user } : null),
}));
jest.mock('../../../../components/features/login/AuthModal', () => function AuthModal({ onAuthSuccess, onClose }) {
  // As the real one: it closes itself once the page has taken the saved booking.
  return <button type="button" onClick={async () => { await onAuthSuccess(); onClose(); }}>Sign in now</button>;
});
jest.mock('../../../../lib/api/public', () => ({
  publicApi: { therapists: { all: jest.fn(), detailsOf: jest.fn(), packagesOf: jest.fn() } },
}));
jest.mock('../../../../lib/api/client', () => ({
  availabilityApi: { getPsychologistAvailabilityRange: jest.fn() },
  bookingApi: { getGoogleCalendarBusyTimes: jest.fn() },
  checkoutApi: { confirm: jest.fn(), reportFailure: jest.fn() },
  clientApi: { getProfile: jest.fn(), getClientPackages: jest.fn(), reserveSlot: jest.fn(), bookRemainingSession: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn() },
  slotsApi: { answer: jest.fn() },
}));

const { publicApi } = require('../../../../lib/api/public');
const { availabilityApi, bookingApi, clientApi, paymentApi, slotsApi } = require('../../../../lib/api/client');

const CANNOT_BOOK = "This session can't be booked online right now. Chat with us to book.";
const TODAY = '2026-12-08';
/** 8:00 in India on that day, whatever zone the computer is in (GitHub's is UTC, not India). */
const NOW = new Date(`${TODAY}T08:00:00+05:30`);
const CLIENT = { id: 'u-1', role: 'client', email: 'client@example.invalid' };

const MEERA = {
  id: 't-meera', name: 'Dr Meera', designation: 'Psychiatrist', price: 1500, psychiatrist_15min_price: 850, psychiatrist_30min_price: 1500,
};
const M15 = { id: 'pkg-m15', name: '15-min consultation', package_type: 'psychiatry_15', session_count: 1, price: 900, is_active: true };
const M30 = { id: 'pkg-m30', name: '30-min consultation', package_type: 'psychiatry_30', session_count: 1, price: 1600, is_active: true };
const NIKHIL = {
  id: 't-nikhil', name: 'Dr Nikhil', designation: 'Psychiatrist', price: 1300, psychiatrist_15min_price: 700, psychiatrist_30min_price: 1300,
};
const N15_OFF = { id: 'pkg-n15', name: '15-min consultation', package_type: 'psychiatry_15', session_count: 1, price: 700, is_active: false };
const ASHA = { id: 't-asha', name: 'Asha', designation: 'Psychologist', price: 1200 };
const A3 = { id: 'pkg-a3', name: 'Three sessions', package_type: 'package_3', session_count: 3, price: 3300, is_active: true };
/** A child specialist whose title also says psychiatrist: she sells her own packages, not consultations. */
const LEELA = { id: 't-leela', name: 'Leela', designation: 'Neuropsychiatrist', price: 2000, specialist_category: 'child_specialist' };
const L_INIT = { id: 'pkg-l1', name: 'Initial session — Parent only', package_type: 'cs_init_parent', session_count: 1, price: 2500, is_active: true };

/** The starts koott-b cuts per kind: each length plus the 10-minute break. */
const CUT = { psychiatry_15: ['10:00 AM', '10:25 AM'], psychiatry_30: ['10:00 AM', '10:40 AM'], individual: ['10:00 AM', '11:00 AM'], couple: ['10:00 AM', '11:30 AM'] };
const HOURLY = ['10:00 AM', '11:00 AM', '12:00 PM'];
/** A child specialist's own starts and length, which koott-b cuts since story 5.8. */
const CHILD_CUT = { cs_init_parent: ['10:00 AM', '11:10 AM'], cs_init_child: ['10:00 AM', '11:40 AM'], cs_fu_1_child: ['10:00 AM', '11:10 AM'], cs_fu_1_family: ['10:00 AM', '11:40 AM'] };
const LENGTH = { psychiatry_15: 15, psychiatry_30: 30, individual: 50, couple: 80, cs_init_parent: 60, cs_init_child: 90, cs_fu_1_child: 60, cs_fu_1_family: 90 };
/** true: koott-b since 5.8; false: until then it answers any word it doesn't know with 50-minute starts. */
let cutsChild;

const deferred = () => { let settle; const promise = new Promise((resolve, reject) => { settle = { resolve, reject }; }); return { promise, ...settle }; };
const answer = (packages) => ({ success: true, data: { packages } });

/** What koott-b's reserve-slot answers: the price from the package row, else from the record. */
let rowOf;
let opened;

async function open(therapist, packages, { user = CLIENT, search = '', first = '10:00 AM' } = {}) {
  signedInAs(user);
  window.history.replaceState(null, '', `/online-child-psychologist/x${search}`);
  publicApi.therapists.all.mockResolvedValue({ success: true, data: { psychologists: [therapist] } });
  publicApi.therapists.detailsOf.mockResolvedValue({ success: true, data: { psychologist: therapist } });
  if (typeof packages === 'function') publicApi.therapists.packagesOf.mockImplementation(packages);
  else publicApi.therapists.packagesOf.mockResolvedValue(answer(packages));
  rowOf = (id) => (Array.isArray(packages) ? packages : [M15, M30]).find((p) => p.id === id) || null;
  const params = Promise.resolve({ slug: therapist.name.toLowerCase().replace(/ /g, '-') });
  await act(async () => { render(<TherapistProfilePage params={params} />); });
  await screen.findByRole('button', { name: first });
}

const option = (minutes) => screen.getByRole('button', { name: new RegExp(`^Individual Session \\(${minutes} min\\)`) });
const bookButton = () => screen.getByRole('button', { name: /^(Book |Booking)/ });
const click = (el) => act(async () => { fireEvent.click(el); });
const pickTime = async (time) => click(await screen.findByRole('button', { name: time }));

const reserved = () => clientApi.reserveSlot.mock.calls.map(([body]) => body);
const ordered = () => paymentApi.createPaymentOrder.mock.calls.map(([body]) => body);
const nothingAsked = () => { expect(reserved()).toEqual([]); expect(ordered()).toEqual([]); expect(opened).toEqual([]); };
const kindsAsked = () => slotsApi.answer.mock.calls.map(([, q]) => q.type);

beforeEach(() => {
  jest.useFakeTimers({
    now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  jest.clearAllMocks();
  localStorage.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  window.scrollTo = jest.fn();
  opened = [];
  window.Razorpay = function Razorpay(options) { return { on: jest.fn(), open: () => opened.push(options) }; };
  availabilityApi.getPsychologistAvailabilityRange.mockResolvedValue({
    success: true, data: { data: [{ date: TODAY, timeSlots: HOURLY.map((time) => ({ time, displayTime: time, available: true })), availableSlots: HOURLY.length }] },
  });
  cutsChild = false;
  slotsApi.answer.mockImplementation(async (id, { type }) => {
    const starts = CUT[type] || (cutsChild && CHILD_CUT[type]);
    return {
      ok: true,
      json: async () => ({ data: { type: starts ? type : 'individual', sessionMinutes: starts ? LENGTH[type] : 50, days: [{ date: TODAY, slots: (starts || CUT.individual).map((displayTime) => ({ displayTime })) }] } }),
    };
  });
  bookingApi.getGoogleCalendarBusyTimes.mockResolvedValue({ success: true, data: [] });
  clientApi.getProfile.mockResolvedValue({ data: { first_name: 'Test', last_name: 'Client', phone_number: '+12025550101' } });
  clientApi.reserveSlot.mockImplementation(async ({ package_id: id }) => {
    const row = rowOf(id);
    return { success: true, data: { clientId: 'c-1', price: row ? row.price : 1200, package: row } };
  });
  paymentApi.createPaymentOrder.mockImplementation(async (body) => ({
    success: true, data: { keyId: 'rzp_test_x', orderId: 'order_1', amountInPaise: body.amount * 100 },
  }));
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

// Run in New York, UTC and Auckland as well as in India (TZ=…): the browser's day is then another one at these moments.
describe('today is the day in India, wherever the client is', () => {
  const calendar = () => within(document.getElementById('calendar-section'));
  const dayTitle = (n) => calendar().getByText(String(n), { selector: 'div[title]' }).getAttribute('title');
  const months = () => availabilityApi.getPsychologistAvailabilityRange.mock.calls.map(([, from, to]) => [from, to]);
  const free = (date, ...times) => availabilityApi.getPsychologistAvailabilityRange.mockResolvedValue({
    success: true, data: { data: [{ date, timeSlots: times.map((time) => ({ time, displayTime: time, available: true })), availableSlots: times.length }] },
  });

  test.each([
    ['the evening before in New York', '2026-12-08T01:30:00+05:30', '2026-12-08', 'December 2026'],
    ['after midnight in Auckland', '2026-12-08T17:00:00+05:30', '2026-12-08', 'December 2026'],
    ['the last evening of the month in New York', '2027-01-01T01:30:00+05:30', '2027-01-01', 'January 2027'],
    ['the first night of the month in Auckland', '2026-12-31T17:00:00+05:30', '2026-12-31', 'December 2026'],
  ])('%s: today is chosen and can be booked, and the day before is over', async (_name, now, day, month) => {
    jest.setSystemTime(new Date(now));
    free(day, '6:00 PM');
    slotsApi.answer.mockResolvedValue({ ok: true, json: async () => ({ data: { type: 'psychiatry_15', sessionMinutes: 15, days: [{ date: day, slots: [{ displayTime: '6:00 PM' }] }] } }) });
    await open(MEERA, [M15, M30], { first: '6:00 PM' });
    const number = Number(day.slice(-2));
    expect(calendar().getByText(month)).toBeTruthy();
    expect(months()).toEqual([[`${day.slice(0, 7)}-01`, `${day.slice(0, 7)}-31`]]);
    expect(dayTitle(number)).toBe('Today - Available for booking');
    if (number > 1) expect(dayTitle(number - 1)).toBe('Past date');
    if (number < 31) expect(dayTitle(number + 1)).toBe('Click to check availability');

    await click(option(15));
    await pickTime('6:00 PM');
    await click(bookButton());
    await waitFor(() => expect(reserved()).toEqual([expect.objectContaining({ scheduled_date: day, scheduled_time: '18:00:00' })]));
  });

  test('times that have passed in India are not offered', async () => {
    jest.setSystemTime(new Date(`${TODAY}T11:00:00+05:30`));
    await open(MEERA, [M15, M30], { first: '12:00 PM' });
    expect(screen.queryByRole('button', { name: '10:00 AM' })).toBeNull();
    expect(screen.queryByRole('button', { name: '11:00 AM' })).toBeNull();
  });

  test("the server's HTML holds no day, so it cannot differ from the browser's", () => {
    const { renderToString } = require('react-dom/server');
    signedInAs(null);
    const params = Object.assign(Promise.resolve({ slug: 'dr-meera' }), { status: 'fulfilled', value: { slug: 'dr-meera' } }); // React has it already
    const html = (now) => {
      jest.setSystemTime(new Date(now));
      return renderToString(<Suspense fallback={null}><TherapistProfilePage params={params} /></Suspense>);
    };
    expect(html(NOW)).toContain('Loading...');
    expect(html('2026-12-31T23:59:00+05:30')).toBe(html('2027-01-01T00:01:00+05:30'));
  });
});

describe("criterion 1 and 2: Dr Meera's consultations", () => {
  test.each([
    [15, M15, '10:25 AM', '10:25:00'],
    [30, M30, '10:40 AM', '10:40:00'],
  ])('%i minutes: her own package, at the price shown, at a time cut for that length', async (minutes, pack, time, sent) => {
    await open(MEERA, [M15, M30]);
    expect(option(15).textContent).toContain('₹900');
    expect(option(30).textContent).toContain('₹1600');
    await click(option(minutes));
    await pickTime(time);
    expect(kindsAsked()).toEqual([pack.package_type]);
    expect(bookButton().textContent).toContain(`Book Individual Session (${minutes} min)`);
    await click(bookButton());

    await waitFor(() => expect(opened).toHaveLength(1));
    expect(reserved()).toEqual([{ psychologist_id: MEERA.id, scheduled_date: TODAY, scheduled_time: sent, package_id: pack.id }]);
    expect(ordered()).toEqual([expect.objectContaining({
      psychologistId: MEERA.id, scheduledDate: TODAY, scheduledTime: sent, packageId: pack.id, amount: pack.price, sessionType: 'Individual Session',
    })]);
    expect(opened[0].amount).toBe(pack.price * 100);
  });

  test('the price changed since the page was opened: the price shown is what is sent, and koott-b refuses it', async () => {
    await open(MEERA, [M15, M30]);
    rowOf = () => ({ ...M15, price: 950 });
    const message = 'Payment amount does not match selected package/session price. Please refresh and try again.';
    paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_MISMATCH' }));
    await click(option(15));
    await pickTime('10:25 AM');
    await click(bookButton());
    await waitFor(() => expect(mockNotify.showError).toHaveBeenCalledWith(message, 'Booking Error'));
    expect(ordered()).toEqual([expect.objectContaining({ packageId: M15.id, amount: 900 })]);
    expect(opened).toEqual([]);
  });

  test('a time that this length does not start at is asked for again, not sent', async () => {
    await open(MEERA, [M15, M30]);
    await pickTime('11:00 AM'); // offered before a length was chosen
    await click(option(15));
    await screen.findByRole('button', { name: '10:25 AM' });
    await click(bookButton());
    expect(screen.getByText('Please select: Time')).toBeTruthy();
    nothingAsked();
  });

  test('an hourly answer that comes late does not replace the times cut for the consultation', async () => {
    const late = deferred();
    const hourly = availabilityApi.getPsychologistAvailabilityRange.getMockImplementation();
    await open(MEERA, [M15, M30]);
    availabilityApi.getPsychologistAvailabilityRange.mockReturnValueOnce(late.promise);
    // Next month and back: the last hourly answer is still on its way when the length is chosen.
    const [, back, next] = [null, ...within(document.getElementById('calendar-section')).getAllByRole('button')];
    await click(next);
    availabilityApi.getPsychologistAvailabilityRange.mockReturnValueOnce(late.promise);
    await click(back);
    await click(option(15));
    await click(await screen.findByText('8'));
    await screen.findByRole('button', { name: '10:25 AM' });
    await act(async () => { late.resolve(await hourly()); });
    expect(screen.getByRole('button', { name: '10:25 AM' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '12:00 PM' })).toBeNull();
  });
});

describe('criterion 3: a consultation that cannot be sold', () => {
  const refused = () => {
    expect(mockNotify.showError).toHaveBeenCalledTimes(1);
    const [message, title, options] = mockNotify.showError.mock.calls[0];
    expect([message, title]).toEqual([CANNOT_BOOK, 'Booking Error']);
    render(options.actions);
    expect(screen.getByRole('link', { name: /Chat with us/ }).getAttribute('href')).toContain('wa.me');
    nothingAsked();
  };

  test.each([15, 30])('Dr Nikhil, %i minutes (one switched off, one missing): the message and chat, nothing asked', async (minutes) => {
    await open(NIKHIL, [N15_OFF]);
    expect(option(15).textContent).toContain('₹700');
    expect(option(30).textContent).toContain('₹1300');
    await click(option(minutes));
    await pickTime('11:00 AM');
    await click(bookButton());
    refused();
  });

  test('he is refused before a date and time are asked for', async () => {
    await open(NIKHIL, [N15_OFF]);
    await click(option(15));
    await click(bookButton());
    refused();
    expect(screen.queryByText(/Please select/)).toBeNull();
  });

  test('signed out: refused before an account is asked for', async () => {
    await open(NIKHIL, [N15_OFF], { user: null });
    await click(option(30));
    await pickTime('11:00 AM');
    await click(bookButton());
    refused();
    expect(screen.queryByRole('button', { name: 'Sign in now' })).toBeNull();
    expect(localStorage.getItem('pendingBookingDetails')).toBeNull();
  });

  test.each([
    ['the request failed', () => Promise.reject(new Error('offline'))],
    ['koott-b answered an error', () => Promise.resolve({ success: false })],
  ])('packages could not be read (%s): the prices of today, then the message', async (_, packagesOf) => {
    await open(MEERA, packagesOf);
    expect(option(15).textContent).toContain('₹850');
    expect(option(30).textContent).toContain('₹1500');
    await click(option(15));
    await pickTime('11:00 AM');
    await click(bookButton());
    refused();
  });

  test('switched off since the page was opened: the slot check says so, and no order is made', async () => {
    await open(MEERA, [M15, M30]);
    rowOf = () => ({ ...M15, is_active: false });
    await click(option(15));
    await pickTime('10:25 AM');
    await click(bookButton());
    await waitFor(() => expect(mockNotify.showError).toHaveBeenCalledTimes(1));
    expect(mockNotify.showError.mock.calls[0][0]).toBe(CANNOT_BOOK);
    expect(ordered()).toEqual([]);
  });
});

describe('packages still loading', () => {
  test('chosen while loading: sold as the package once it has come', async () => {
    const packages = deferred();
    await open(MEERA, () => packages.promise);
    await click(option(15));
    await act(async () => { packages.resolve(answer([M15, M30])); });
    expect(option(15).textContent).toContain('₹900');
    await pickTime('10:25 AM');
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(ordered()[0]).toMatchObject({ packageId: M15.id, amount: 900 });
  });

  test('Book pressed while loading waits, then books at the price that was shown', async () => {
    const packages = deferred();
    await open(MEERA, () => packages.promise);
    await click(option(15));
    await pickTime('10:00 AM');
    await click(bookButton());
    nothingAsked();
    expect(mockNotify.showError).not.toHaveBeenCalled();
    await act(async () => { packages.resolve(answer([{ ...M15, price: 850 }, M30])); });
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(ordered()[0]).toMatchObject({ packageId: M15.id, amount: 850 });
  });

  test('Book pressed while another price was shown: no order until the client has chosen at the real one', async () => {
    const packages = deferred();
    await open(MEERA, () => packages.promise);
    expect(option(15).textContent).toContain('₹850');
    await click(option(15));
    await pickTime('10:00 AM');
    await click(bookButton());
    await act(async () => { packages.resolve(answer([M15, M30])); });
    expect(await screen.findByText('Please select: Package')).toBeTruthy();
    expect(option(15).textContent).toContain('₹900');
    expect(mockNotify.showError).not.toHaveBeenCalled();
    nothingAsked();
    await click(option(15));
    await pickTime('10:25 AM');
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(ordered()[0]).toMatchObject({ packageId: M15.id, amount: 900 });
  });
});

describe('criterion 4: signing in', () => {
  const signIn = async () => {
    signedInAs(CLIENT);
    await click(screen.getByRole('button', { name: 'Sign in now' }));
  };
  const chooseSignedOut = async () => {
    await open(MEERA, [M15, M30], { user: null });
    await click(option(30));
    await pickTime('10:40 AM');
    await click(bookButton());
    nothingAsked();
    return JSON.parse(localStorage.getItem('pendingBookingDetails'));
  };
  const bought30 = async () => {
    await waitFor(() => expect(opened).toHaveLength(1), { timeout: 3000 });
    expect(reserved()).toEqual([{ psychologist_id: MEERA.id, scheduled_date: TODAY, scheduled_time: '10:40:00', package_id: M30.id }]);
    expect(ordered()).toEqual([expect.objectContaining({ packageId: M30.id, amount: 1600, scheduledTime: '10:40:00' })]);
    expect(option(30).className).toContain('bg-[#f2fff1]');
  };

  test('the same consultation, time and price go on to payment', async () => {
    const saved = await chooseSignedOut();
    expect(saved).toMatchObject({ time: '10:40 AM', package: { id: M30.id, price: 1600, package_type: 'psychiatry_30' } });
    await signIn();
    await bought30();
  });

  test.each([
    ['the old id and price', { id: 'individual-30', name: 'Individual Session (30 min)', price: 1500, session_count: 1, package_type: 'individual_30' }],
    ['a package id that is gone', { ...M30, id: 'pkg-gone', price: 1400 }],
  ])("saved with %s: matched to today's package", async (_, pack) => {
    const saved = await chooseSignedOut();
    localStorage.setItem('pendingBookingDetails', JSON.stringify({ ...saved, package: pack }));
    await signIn();
    await bought30();
  });

  test('a saved choice that matches nothing she offers must be made again', async () => {
    const saved = await chooseSignedOut();
    localStorage.setItem('pendingBookingDetails', JSON.stringify({ ...saved, package: { id: 'individual-45', price: 1, session_count: 1, package_type: 'individual_45' } }));
    await signIn();
    expect(await screen.findByText('Please select: Package', undefined, { timeout: 3000 })).toBeTruthy();
    nothingAsked();
  });
});

describe('criterion 5: everyone else as before', () => {
  test("Asha's single session keeps its own id and price", async () => {
    await open(ASHA, [A3]);
    await click(screen.getByRole('button', { name: /^Individual Session\s*₹1200$/ }));
    await pickTime('10:00 AM');
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(kindsAsked()).toEqual(['individual']);
    expect(reserved()[0].package_id).toBe('individual');
    expect(ordered()[0]).toMatchObject({ packageId: 'individual', amount: 1200, sessionType: 'Individual Session' });
  });

  test("Asha's single session costs more by now: the price shown is what is sent, and koott-b refuses it", async () => {
    await open(ASHA, [A3]);
    clientApi.reserveSlot.mockResolvedValue({ success: true, data: { clientId: 'c-1', price: 1500, package: null } });
    const message = 'Payment amount does not match selected package/session price. Please refresh and try again.';
    paymentApi.createPaymentOrder.mockRejectedValue(new ApiError(message, { status: 400, code: 'PRICE_MISMATCH' }));
    await click(screen.getByRole('button', { name: /^Individual Session\s*₹1200$/ }));
    await pickTime('10:00 AM');
    await click(bookButton());
    await waitFor(() => expect(mockNotify.showError).toHaveBeenCalledWith(message, 'Booking Error'));
    expect(ordered()).toEqual([expect.objectContaining({ packageId: 'individual', amount: 1200 })]);
    expect(opened).toEqual([]);
  });

  test("Asha's three sessions", async () => {
    await open(ASHA, [A3]);
    await click(screen.getByRole('button', { name: /^Three sessions/ }));
    await pickTime('10:00 AM');
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(reserved()[0].package_id).toBe(A3.id);
    expect(ordered()[0]).toMatchObject({ packageId: A3.id, amount: 3300, sessionType: 'Package Session' });
  });

  test('a child specialist whose title says psychiatrist sells her own packages', async () => {
    await open(LEELA, [L_INIT]);
    expect(screen.queryByRole('button', { name: /15 min|30 min/ })).toBeNull();
    await click(screen.getByRole('button', { name: /^Parent only/ }));
    await pickTime('11:00 AM');
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(kindsAsked()).toEqual(['cs_init_parent']); // cut for 50 minutes: the hourly times, as before
    expect(ordered()[0]).toMatchObject({ packageId: L_INIT.id, amount: 2500 });
  });

  test('her first session, once koott-b cuts its length: only times that have room for it', async () => {
    cutsChild = true;
    await open(LEELA, [L_INIT]);
    await click(screen.getByRole('button', { name: /^Parent only/ }));
    await pickTime('11:10 AM');
    expect(screen.queryByRole('button', { name: '12:00 PM' })).toBeNull();
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1));
    expect(reserved()[0]).toMatchObject({ scheduled_time: '11:10:00', package_id: L_INIT.id });
  });

  test.each([
    ['a child specialist’s 90 minutes', LEELA, { ...L_INIT, name: 'Initial session — Child', package_type: 'cs_init_child' }, /^Child/, true],
    ['three sessions of 50 minutes', ASHA, A3, /^Three sessions/, false],
  ])('the therapist’s calendar is checked for the whole session: %s', async (_label, therapist, pack, button, clash) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    bookingApi.getGoogleCalendarBusyTimes.mockResolvedValue({ success: true, data: [{ start: `${TODAY}T11:05:00`, end: `${TODAY}T12:00:00` }] });
    await open(therapist, [pack]);
    await click(screen.getByRole('button', { name: button }));
    await pickTime('10:00 AM');
    await click(bookButton());
    await waitFor(() => expect(ordered()).toHaveLength(1)); // it only warns: koott-b decides
    expect(warn.mock.calls.some(([m]) => String(m).includes('Calendar conflict'))).toBe(clash);
  });

  test.each([
    ['its code', { status: 409, code: 'SLOT_TAKEN' }],
    ['conflict: true', { status: 409, body: { success: false, conflict: true } }],
  ])('a time taken meanwhile, known by %s whatever the words: today’s notice, and the times again', async (_label, more) => {
    await open(ASHA, [A3]);
    clientApi.reserveSlot.mockRejectedValue(new ApiError('Kindly choose another start.', more));
    await click(screen.getByRole('button', { name: /^Three sessions/ }));
    await pickTime('10:00 AM');
    const before = kindsAsked().length;
    await click(bookButton());
    await waitFor(() => expect(mockNotify.showWarning).toHaveBeenCalledWith('That time slot was just booked by someone else. Please choose another available time.', 'Slot Unavailable'));
    expect(kindsAsked().length).toBe(before + 1);
  });

  test('a remaining session of a package already bought', async () => {
    clientApi.getClientPackages.mockResolvedValue({ success: true, data: { clientPackages: [{ id: 'cp-1', package_type: 'psychiatry_15_package_3', total_sessions: 3, remaining_sessions: 2, purchased_at: '2026-12-01' }] } });
    clientApi.bookRemainingSession.mockResolvedValue({ success: true });
    await open(NIKHIL, [N15_OFF], { search: '?package_id=cp-1' });
    await screen.findByText('Your Package');
    await pickTime('10:25 AM');
    await click(bookButton());
    await waitFor(() => expect(clientApi.bookRemainingSession).toHaveBeenCalledWith({ psychologist_id: NIKHIL.id, scheduled_date: TODAY, scheduled_time: '10:25:00', package_id: 'cp-1' }));
    nothingAsked();
  });

  // Story 5.8: koott-b's answer carries the type on the package itself, not on the purchase.
  const heldPackage = (package_type) => ({ success: true, data: { clientPackages: [{ id: 'cp-2', total_sessions: 3, remaining_sessions: 2, purchased_at: '2026-12-01', package: { id: 'k-2', package_type, session_count: 3 } }] } });

  test('the next session of a couple package is picked from the couple starts', async () => {
    clientApi.getClientPackages.mockResolvedValue(heldPackage('couple_package_3'));
    clientApi.bookRemainingSession.mockResolvedValue({ success: true });
    await open(ASHA, [A3], { search: '?package_id=cp-2' });
    await screen.findByText('Your Package');
    await pickTime('11:30 AM');
    await click(bookButton());
    await waitFor(() => expect(clientApi.bookRemainingSession).toHaveBeenCalledWith({ psychologist_id: ASHA.id, scheduled_date: TODAY, scheduled_time: '11:30:00', package_id: 'cp-2' }));
    expect(new Set(kindsAsked())).toEqual(new Set(['couple']));
  });

  // An older package does not say that it is a couple's; the length of its next session does.
  test.each([
    ['package_3', 80, ['couple']], ['package', 80, ['couple']], ['grouped', 80, ['couple']],
    ['package_3', 50, ['individual']], ['package_3', undefined, ['individual']], ['grouped', undefined, []],
  ])('the next session of a package named %s, %s minutes: the starts of %j', async (type, session_minutes, asked) => {
    const answer = heldPackage(type);
    Object.assign(answer.data.clientPackages[0], { session_minutes });
    clientApi.getClientPackages.mockResolvedValue(answer);
    await open(ASHA, [A3], { search: '?package_id=cp-2' });
    await screen.findByText('Your Package');
    await act(async () => {});
    expect([...new Set(kindsAsked())]).toEqual(asked);
  });

  test('the hourly times asked for before the package was read do not come back over its own', async () => {
    const late = deferred();
    const hourly = availabilityApi.getPsychologistAvailabilityRange.getMockImplementation();
    availabilityApi.getPsychologistAvailabilityRange.mockReturnValue(late.promise);
    const packages = deferred();
    clientApi.getClientPackages.mockReturnValue(packages.promise);
    const opening = open(ASHA, [A3], { search: '?package_id=cp-2' });
    await waitFor(() => expect(availabilityApi.getPsychologistAvailabilityRange).toHaveBeenCalled());
    await act(async () => { packages.resolve(heldPackage('package_3')); });
    await opening;
    await act(async () => { late.resolve(await hourly()); });
    expect(screen.getByRole('button', { name: '11:00 AM' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '12:00 PM' })).toBeNull();
  });

  test.each([['50-minute starts', undefined], ['an error', () => Promise.resolve({ ok: false, status: 500 })], ['nothing at all', () => Promise.reject(new Error('offline'))]])(
    'the next session of a child specialist\'s package keeps the hourly times when koott-b answers its type with %s',
    async (_l, answers) => {
      clientApi.getClientPackages.mockResolvedValue(heldPackage('cs_fu_1_child'));
      if (answers) slotsApi.answer.mockImplementation(answers);
      await open(LEELA, [L_INIT], { search: '?package_id=cp-2' });
      await screen.findByText('Your Package');
      expect(await screen.findByRole('button', { name: '12:00 PM' })).toBeTruthy();
      expect(new Set(kindsAsked())).toEqual(new Set(['cs_fu_1_child']));
    },
  );

  test.each([['cs_fu_1_child', '11:10 AM', '11:10:00'], ['cs_fu_1_family', '11:40 AM', '11:40:00']])(
    'the next session of %s is picked from its own starts, once koott-b cuts them',
    async (package_type, time, sent) => {
      cutsChild = true;
      clientApi.getClientPackages.mockResolvedValue(heldPackage(package_type));
      clientApi.bookRemainingSession.mockResolvedValue({ success: true });
      await open(LEELA, [L_INIT], { search: '?package_id=cp-2' });
      await screen.findByText('Your Package');
      await pickTime(time);
      expect(screen.queryByRole('button', { name: '12:00 PM' })).toBeNull();
      await click(bookButton());
      await waitFor(() => expect(clientApi.bookRemainingSession).toHaveBeenCalledWith({ psychologist_id: LEELA.id, scheduled_date: TODAY, scheduled_time: sent, package_id: 'cp-2' }));
    },
  );

  // One therapist, two packages: `late` was asked for first and answers last.
  describe('an answer asked for another package is dropped', () => {
    const PLAIN = { id: 'pkg-old', name: 'Old sessions', package_type: 'package', session_count: 3, price: 3000, is_active: true };
    const dropped = async (therapist, from, to, shownTime) => {
      const late = deferred();
      await open(therapist, [from, to].filter((p) => p.id));
      slotsApi.answer.mockReturnValueOnce(late.promise);
      await click(screen.getByRole('button', { name: from.button }));
      await click(screen.getByRole('button', { name: to.button }));
      expect(await screen.findByRole('button', { name: shownTime })).toBeTruthy();
      await act(async () => {
        late.resolve({ ok: true, json: async () => ({ data: { sessionMinutes: 50, days: [{ date: TODAY, slots: [{ displayTime: '10:20 AM' }] }] } }) });
      });
      expect(screen.queryByRole('button', { name: '10:20 AM' })).toBeNull();
      expect(screen.getByRole('button', { name: shownTime })).toBeTruthy();
    };
    const three = { ...A3, button: /^Three sessions/ };

    test('the newer one has a name nobody knows', () => dropped(ASHA, three, { ...PLAIN, button: /^Old sessions/ }, '12:00 PM'));
    test('the newer one is a child specialist\'s', async () => {
      cutsChild = true;
      await dropped(
        LEELA, { ...L_INIT, button: /^Parent only/ },
        { ...L_INIT, id: 'pkg-l2', name: 'Initial session — Child only', package_type: 'cs_init_child', price: 3000, button: /^Child only/ }, '11:40 AM',
      );
    });
    test('a psychiatrist\'s consultation, then her old therapy package: the hourly times', () => dropped(
      MEERA, { ...M15, button: /^Individual Session \(15 min\)/ }, { ...A3, button: /^Three sessions/ }, '12:00 PM',
    ));
  });

  test('an old therapy package of a psychiatrist keeps the hourly times, which koott-b takes for it', async () => {
    await open(MEERA, [M15, M30, A3]);
    await click(screen.getByRole('button', { name: /^Three sessions/ }));
    await pickTime('12:00 PM');
    expect(kindsAsked()).toEqual([]);
    await click(bookButton());
    await waitFor(() => expect(reserved()).toHaveLength(1));
    expect(reserved()[0]).toMatchObject({ scheduled_time: '12:00:00', package_id: A3.id });
  });

  describe('a time picked before the list was cut again', () => {
    test('is unpicked when the new list does not offer it', async () => {
      await open(ASHA, [A3]);
      await pickTime('12:00 PM');
      await click(screen.getByRole('button', { name: /^Three sessions/ }));
      await waitFor(() => expect(screen.queryByRole('button', { name: '12:00 PM' })).toBeNull());
      await click(bookButton());
      expect(screen.getByText('Please select: Time')).toBeTruthy();
      nothingAsked();
    });

    test('stays picked when it does', async () => {
      await open(ASHA, [A3]);
      await pickTime('11:00 AM');
      await click(screen.getByRole('button', { name: /^Three sessions/ }));
      await waitFor(() => expect(screen.queryByRole('button', { name: '12:00 PM' })).toBeNull());
      await click(bookButton());
      await waitFor(() => expect(reserved()).toEqual([expect.objectContaining({ scheduled_time: '11:00:00', package_id: A3.id })]));
    });
  });

  test('the order of the options, and their words', async () => {
    const pack = { id: 'pkg-m3', name: 'Three consultations', package_type: 'psychiatry_15_package_3', session_count: 3, price: 2400, is_active: true };
    await open(MEERA, [M15, M30, pack]);
    const words = within(document.getElementById('calendar-section')).getAllByRole('button').map((b) => b.textContent).filter((t) => t.includes('₹') || t.startsWith('Book'));
    expect(words).toEqual(['Individual Session (15 min)₹900', 'Individual Session (30 min)₹1600', 'Three consultations (3 × 15 min)₹2400', 'Book Session']);
  });

  test('a package staff has switched off is not offered; the others are', async () => {
    const off = { ...A3, id: 'pkg-off', name: 'Old six sessions', session_count: 6, price: 3900, is_active: false };
    await open(MEERA, [M15, M30, off, A3]);
    expect(screen.getByRole('button', { name: /^Three sessions/ })).toBeTruthy();
    expect(screen.queryByText(/Old six sessions/)).toBeNull();
    expect(screen.queryByText('₹3900')).toBeNull();
  });

  describe('a plan without a price (every new therapist has one at ₹0)', () => {
    const NONE = 'No plans published for this option yet.';
    const free = { ...A3, id: 'pkg-0', name: 'Six sessions', session_count: 6, price: 0 };

    test('is not offered; the others are', async () => {
      await open({ ...ASHA, price: null }, [free, { ...free, id: 'pkg-n', name: 'Nine sessions', price: null }, A3]);
      expect(screen.getByRole('button', { name: /^Three sessions/ })).toBeTruthy();
      expect(screen.queryByText(/Six sessions|Nine sessions|Individual Session/)).toBeNull();
      expect(screen.queryByText(NONE)).toBeNull();
    });

    test.each([['a therapist', ASHA], ['a psychiatrist', { ...MEERA, psychiatrist_15min_price: null, psychiatrist_30min_price: 0 }]])('%s with no other: the sentence, and nothing to choose or order', async (_, who) => {
      await open({ ...who, price: 0 }, [free]);
      expect(screen.getByText(NONE)).toBeTruthy();
      expect(within(document.getElementById('calendar-section')).queryByText(/₹/)).toBeNull();
      await pickTime('10:00 AM');
      await click(bookButton());
      expect(screen.getByText('Please select: Package')).toBeTruthy();
      nothingAsked();
    });

    test('a child specialist with no other: her own hint', async () => {
      await open(LEELA, [{ ...L_INIT, price: 0 }]);
      expect(screen.getByText(/^Child specialist packages are not available yet/)).toBeTruthy();
      expect(screen.queryByText(NONE)).toBeNull();
    });

    test('sessions already paid for, on a plan at ₹0 today, are booked as before', async () => {
      clientApi.getClientPackages.mockResolvedValue({ success: true, data: { clientPackages: [{ id: 'cp-0', total_sessions: 6, remaining_sessions: 2, purchased_at: '2026-12-01', package: { ...free, package_type: 'package_6' } }] } });
      clientApi.bookRemainingSession.mockResolvedValue({ success: true });
      await open({ ...ASHA, price: 0 }, [free], { search: '?package_id=cp-0' });
      await screen.findByText('Your Package');
      await pickTime('11:00 AM');
      await click(bookButton());
      await waitFor(() => expect(clientApi.bookRemainingSession).toHaveBeenCalledWith(expect.objectContaining({ package_id: 'cp-0', scheduled_time: '11:00:00' })));
      nothingAsked();
    });
  });

  test('a child specialist whose 3 follow-ups are switched off still sells the other sizes, and only those', async () => {
    const fu = (n, price, on = true) => ({ id: `pkg-fu${n}`, name: `Follow-up ${n}`, package_type: `cs_fu_${n}_child`, session_count: n, price, is_active: on });
    await open(LEELA, [L_INIT, fu(1, 1100), fu(3, 3100, false), fu(6, 6100)]);
    const size = screen.getByRole('combobox', { name: /^Sessions for Child only/ });
    expect(size.textContent).toMatch(/^1 session/);
    expect(screen.getByText('₹1100')).toBeTruthy();
    Element.prototype.scrollIntoView ??= () => {}; // jsdom has none
    await click(size);
    expect(within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent)).toEqual(['1 session', '6 sessions']);
    await click(screen.getByRole('option', { name: '6 sessions' }));
    expect(screen.getByText('₹6100')).toBeTruthy();
    expect(screen.queryByText('₹3100')).toBeNull();
  });

  describe('a child specialist, signing in midway', () => {
    const FU = [[1, 1100], [3, 3100], [6, 6100]].map(([n, price]) => ({ id: `pkg-fu${n}`, name: `Follow-up ${n}`, package_type: `cs_fu_${n}_child`, session_count: n, price, is_active: true }));
    const size = () => screen.getByRole('combobox', { name: /^Sessions for Child only/ });
    const chooseSix = async () => {
      Element.prototype.scrollIntoView ??= () => {};
      await open(LEELA, [L_INIT, ...FU], { user: null });
      await click(size());
      await click(screen.getByRole('option', { name: '6 sessions' }));
      await pickTime('10:00 AM');
      await click(bookButton());
      nothingAsked();
    };
    const signIn = async () => { signedInAs(CLIENT); await click(screen.getByRole('button', { name: 'Sign in now' })); };

    test('the row shows the 6 sessions that are ordered, at that price', async () => {
      await chooseSix();
      await signIn();
      await waitFor(() => expect(opened).toHaveLength(1), { timeout: 3000 });
      expect(ordered()[0]).toMatchObject({ packageId: 'pkg-fu6', amount: 6100 });
      expect(size().textContent).toMatch(/^6 sessions/);
      expect(screen.getByText('₹6100')).toBeTruthy();
      expect(screen.queryByText('₹3100')).toBeNull();
    });

    test('a saved choice that is off by now has to be made again', async () => {
      await chooseSix();
      const saved = JSON.parse(localStorage.getItem('pendingBookingDetails'));
      localStorage.setItem('pendingBookingDetails', JSON.stringify({ ...saved, package: { ...saved.package, id: 'pkg-off' } }));
      await signIn();
      expect(await screen.findByText('Please select: Package', undefined, { timeout: 3000 })).toBeTruthy();
      nothingAsked();
    });

    test('the price changed since the page was opened: the price shown is what is sent', async () => {
      await open(LEELA, [L_INIT, ...FU]);
      rowOf = () => ({ ...FU[1], price: 3500 });
      await click(size().closest('[role=button]'));
      await pickTime('10:00 AM');
      await click(bookButton());
      await waitFor(() => expect(ordered()).toHaveLength(1));
      expect(ordered()[0]).toMatchObject({ packageId: 'pkg-fu3', amount: 3100 });
    });

    test('all first sessions off: the follow-ups are still offered, without that heading', async () => {
      await open(LEELA, [{ ...L_INIT, is_active: false }, ...FU]);
      expect(size()).toBeTruthy();
      expect(screen.getByText('Follow-up package')).toBeTruthy();
      expect(screen.queryByText('Initial session')).toBeNull();
      expect(screen.queryByText('OR')).toBeNull();
    });

    test('nothing on sale: the hint to contact support', async () => {
      await open(LEELA, [{ ...L_INIT, is_active: false }]);
      expect(screen.getByText(/^Child specialist packages are not available yet/)).toBeTruthy();
    });
  });
});
