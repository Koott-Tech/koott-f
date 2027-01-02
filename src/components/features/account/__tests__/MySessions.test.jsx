/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// My sessions (Figma 10946:9917, 10947:9915, 10904:11208). A failed read is StateBlock's
// error with Try again (story 5.1), never the empty screen. The clock is pinned (Tue 8 Dec
// 2026, 10:00 IST); times are India's.

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }) }));
const api = { getSessions: jest.fn(), getRefunds: jest.fn(), getClientPackages: jest.fn(), getSessionRefund: jest.fn(), submitSessionFeedback: jest.fn() };
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import MySessions from '@/components/features/account/MySessions';

const MEERA = { id: 'p1', first_name: 'Meera', last_name: 'Nair', designation: 'Clinical Psychologist' };
const at = (id, date, more) => ({ id, status: 'booked', scheduled_date: date, scheduled_time: '18:00:00', psychologist_id: 'p1', psychologist: MEERA, session_type: 'individual', google_meet_link: 'https://meet.google.com/abc-defg-hij', ...more });
const show = async (sessions, { refunds = [], packs = [] } = {}) => {
  if (sessions) api.getSessions.mockResolvedValue({ data: { sessions } });
  api.getRefunds.mockResolvedValue({ data: { refunds } });
  api.getClientPackages.mockResolvedValue({ data: { clientPackages: packs } });
  api.getSessionRefund.mockResolvedValue({ data: { refund: 'automatic' } });
  let view;
  await act(async () => { view = render(<MySessions />); });
  return view;
};
const toPast = () => act(async () => { fireEvent.click(screen.getByRole('tab', { name: 'Past' })); });
const openMenu = async () => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Session options' })); });
  return screen.getByRole('menu', { name: 'Session options' });
};

// The visitor is in India, whatever zone the computer running this is in (GitHub's is UTC).
const realResolved = Intl.DateTimeFormat.prototype.resolvedOptions;
beforeAll(() => {
  jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockImplementation(function resolvedOptions() { return { ...realResolved.call(this), timeZone: 'Asia/Kolkata' }; });
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00.000Z'), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
});
afterAll(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); mockPush.mockReset(); });

test('a failed sessions read: the error block, not "Nothing booked yet"; Try again reads again', async () => {
  api.getSessions.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 })).mockResolvedValueOnce({ data: { sessions: [] } });
  await show();
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us.");
  expect(screen.queryByText('Nothing booked yet')).not.toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(api.getSessions).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Nothing booked yet')).toBeInTheDocument();
});

test('failed refunds and packs reads stay quiet (both are extras)', async () => {
  api.getSessions.mockResolvedValue({ data: { sessions: [] } });
  api.getRefunds.mockRejectedValue(new Error('down'));
  api.getClientPackages.mockRejectedValue(new Error('down'));
  await act(async () => { render(<MySessions />); });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('Nothing booked yet')).toBeInTheDocument();
});

test('nothing booked: the first one starts with a hello, and Find a therapist', async () => {
  await show([]);
  expect(screen.getByText('Your first one starts with a hello')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Find a therapist' })).toHaveAttribute('href', '/book-malayali-psychologists');
  expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/profile/help');
  await toPast();
  expect(screen.getByText('Nothing here yet.')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Find a therapist' })).not.toBeInTheDocument();
});

test('a client who has been before is not told of a first one', async () => {
  await show([at('s0', '2026-11-26', { status: 'completed' })]);
  expect(screen.getByText('Nothing booked yet')).toBeInTheDocument();
  expect(screen.queryByText(/Your first one/)).not.toBeInTheDocument();
});

test('every session ahead, soonest first, then the pack; Book next goes to the packages', async () => {
  await show([at('s2', '2026-12-17'), at('s1', '2026-12-10')], { packs: [{ id: 'k1', total_sessions: 6, remaining_sessions: 4, remaining_sessions_for_booking: 4 }] });
  const cards = screen.getAllByRole('article');
  expect(cards.map((c) => c.querySelector('[data-session-clock]').textContent.slice(0, 11))).toEqual(['Thu, 10 Dec', 'Thu, 17 Dec']);
  expect(within(cards[0]).getByText('Join opens at 5:50 PM', { exact: false })).toBeInTheDocument();
  expect(screen.getByText('4 left')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Book next/ }));
  expect(mockPush).toHaveBeenCalledWith('/profile/packages');
});

test('the ⋮ menu: four rows; Reschedule opens the sheet over the page', async () => {
  await show([at('s1', '2026-12-10')]);
  const menu = await openMenu();
  expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Add to calendar', 'Reschedule', 'Change therapist', 'Cancel booking']);
  await act(async () => { fireEvent.click(within(menu).getByRole('menuitem', { name: 'Reschedule' })); });
  await act(async () => { jest.advanceTimersByTime(20); });
  const sheet = screen.getByRole('dialog');
  expect(within(sheet).getByRole('heading', { name: 'Move to' })).toBeInTheDocument();
  expect(within(sheet).getByText('Now on Thu, 10 Dec, 6:00 PM')).toBeInTheDocument();
  expect(mockPush).not.toHaveBeenCalled();
});

test('under 24 hours: the three changes are grey and still open the reason (Figma 7.6, 7.16)', async () => {
  await show([at('s1', '2026-12-08')]);
  const menu = await openMenu();
  expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
    'Add to calendar', 'Reschedule, not possible now, see why', 'Change therapist, not possible now, see why', 'Cancel booking, not possible now, see why',
  ]);
  await act(async () => { fireEvent.click(within(menu).getByRole('menuitem', { name: /^Cancel booking/ })); });
  await act(async () => { jest.advanceTimersByTime(20); });
  expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'It’s too close to cancel' })).toBeInTheDocument();
});

// Figma 7.2, 7.6b, 7.4 and 7.4b: the card by the clock (it is 10:00 here).
test.each([
  ['more than an hour away', '16:00:00', null, 'Join opens at 3:50 PM'],
  ['inside the last hour', '10:40:00', 'Starts in 40 min', 'Join opens in 30 min'],
  ['10 minutes before', '10:10:00', 'Starts in 10 min', 'Join session'],
  ['started', '09:58:00', 'Started 2 min ago', 'Join now'],
])('%s', async (_l, scheduled_time, strip, foot) => {
  await show([at('s1', '2026-12-08', { scheduled_time })]);
  const card = screen.getByRole('article');
  if (strip) expect(within(card).getByText(strip)).toBeInTheDocument();
  else expect(card).not.toHaveTextContent(/Start/);
  expect(within(card).getByText(foot)).toBeInTheDocument();
  expect(Boolean(within(card).queryByRole('button', { name: /^Join/ }))).toBe(!foot.startsWith('Join opens'));
});

test('inside the join window: Join session; in person: the place, Directions, and the day', async () => {
  const view = await show([at('s1', '2026-12-08', { scheduled_time: '10:10:00' })]);
  expect(screen.getByRole('button', { name: 'Join session' })).toBeInTheDocument();
  view.unmount();
  await show([at('s1', '2026-12-10', { google_meet_link: null, session_place: 'in_person', location: { address: 'Koott Clinic, Kochi', maps_url: 'https://maps.example/k' } })]);
  expect(screen.getByText('Koott Clinic, Kochi')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Directions' })).toHaveAttribute('href', 'https://maps.example/k');
  expect(screen.getByText('See you on Thursday')).toBeInTheDocument();
  expect(screen.queryByText(/Join/)).not.toBeInTheDocument();
});

test('a moved session shows the time it was moved from', async () => {
  await show([at('s1', '2026-12-10', { status: 'rescheduled', original_scheduled_date: '2026-12-09', original_scheduled_time: '18:00:00' })]);
  expect(document.querySelector('s')).toHaveTextContent('Moved from Wed, 9 Dec, 6:00 PM');
});

test('only its first day is kept (every booking has one): nothing is said of a move', async () => {
  await show([at('s1', '2026-12-10', { original_scheduled_date: '2026-12-10', original_scheduled_time: null })]);
  expect(document.querySelector('s')).toBeNull();
});

test('past: the chips, one tap rates, Details opens the session', async () => {
  api.submitSessionFeedback.mockResolvedValue({ success: true });
  await show([at('s7', '2026-11-26', { status: 'completed' }), at('s8', '2026-11-20', { status: 'no_show' })]);
  await toPast();
  const [doneCard, missed] = screen.getAllByRole('article');
  expect(within(doneCard).getByText('Done')).toBeInTheDocument();
  expect(within(missed).getByText('Missed')).toBeInTheDocument();
  expect(within(missed).queryByRole('radio')).toBeNull();
  await act(async () => { fireEvent.click(within(doneCard).getByRole('radio', { name: '5 stars' })); });
  expect(api.submitSessionFeedback).toHaveBeenCalledWith('s7', { rating: 5 });
  fireEvent.click(within(doneCard).getByRole('button', { name: /^Details/ }));
  expect(mockPush).toHaveBeenCalledWith('/profile/sessions/s7');
});

// Story 5.8: koott-b lists a package session's refund only once staff have started it.
const PACKED = at('s9', '2026-11-10', { status: 'canceled', price: 0, amount: null, package_id: 'k1', package_group_id: 'g1', package: { package_type: 'package_3' } });
test('a cancelled package session without a refund: cancelled, and no word of a refund', async () => {
  await show([PACKED]);
  await toPast();
  expect(screen.getByText('Cancelled')).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/refund|null|undefined|₹/i);
});

test('once staff have started its refund: the banner on Past; a stuck one is only in progress; the amount once back', async () => {
  const refund = { id: 'r9', session_id: 's9', status: 'approved', currency: 'INR', amount_paid: null, amount_suggested: 1300, amount_refunded: null, reason: null, refunded_at: null };
  let view = await show([PACKED], { refunds: [refund] });
  await toPast();
  fireEvent.click(screen.getByRole('button', { name: '1 refund on its way' }));
  expect(mockPush).toHaveBeenCalledWith('/profile/refunds');
  expect(document.body.textContent).not.toMatch(/null|undefined|NaN/i);
  view.unmount();
  // One that Razorpay failed is still open: staff have to settle it.
  view = await show([PACKED], { refunds: [{ ...refund, status: 'failed' }] });
  await toPast();
  expect(screen.getByRole('button', { name: '1 refund in progress' })).toBeInTheDocument();
  view.unmount();
  await show([PACKED], { refunds: [{ ...refund, status: 'refunded', amount_refunded: 1300, refunded_at: '2026-11-15T09:00:00.000Z' }] });
  await toPast();
  expect(screen.queryByRole('button', { name: /1 refund/ })).not.toBeInTheDocument();
  expect(screen.getByText('₹1,300 refunded')).toBeInTheDocument();
});

// koott-b's word for a session once its money is back; 'refund_request' is one staff can set.
test.each(['refunded', 'refund_request'])('a session that is %s reads as cancelled, on the Past tab, with nothing to do to it', async (status) => {
  await show([at('s9', '2099-11-10', { status, price: 1300, amount: 1300 })]);
  expect(screen.getByText('Nothing booked yet')).toBeInTheDocument();
  await toPast();
  expect(screen.getByText('Cancelled')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Session options' })).toBeNull();
  expect(screen.queryByRole('radio')).toBeNull();
});
