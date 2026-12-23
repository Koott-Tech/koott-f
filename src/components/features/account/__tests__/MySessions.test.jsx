/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 5.1: My sessions' failed read is StateBlock's error with Try again (it said
// "Please refresh to try again"), never the empty "No session booked yet.".

jest.mock('next/font/google', () => ({ Gochi_Hand: () => ({ className: 'hand' }) }));
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }) }));
const api = { getSessions: jest.fn(), getRefunds: jest.fn() };
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import MySessions from '@/components/features/account/MySessions';

test('a failed sessions read: the error block on both tabs, not "No session booked yet"; Try again reads again', async () => {
  api.getSessions.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 })).mockResolvedValueOnce({ data: { sessions: [] } });
  api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
  await act(async () => { render(<MySessions />); });
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us.");
  expect(screen.queryByText('No session booked yet.')).not.toBeInTheDocument();
  expect(screen.queryByText(/Please refresh/)).not.toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(api.getSessions).toHaveBeenCalledTimes(2);
  expect(screen.getByText('No session booked yet.')).toBeInTheDocument();
});

test('a failed refunds read alone stays quiet (the banner is an extra)', async () => {
  api.getSessions.mockResolvedValue({ data: { sessions: [] } });
  api.getRefunds.mockRejectedValue(new Error('down'));
  await act(async () => { render(<MySessions />); });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('No session booked yet.')).toBeInTheDocument();
});

// H98: the Tele MANAS line (ClientDashboard's "Find a specialist", gone with /dashboard)
// is back under Upcoming's empty state, word for word, the number a tel: link.
test('no session booked: the Tele MANAS helpline line, its number a tel: link; not on the Past tab', async () => {
  api.getSessions.mockResolvedValue({ data: { sessions: [] } });
  api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
  await act(async () => { render(<MySessions />); });
  const line = screen.getByText(/For emergency mental health support/);
  expect(line).toHaveTextContent('For emergency mental health support, please call the national Tele MANAS helpline at 1800 891 4416.');
  expect(within(line).getByRole('link', { name: '1800 891 4416' })).toHaveAttribute('href', 'tel:18008914416');
  expect(screen.getAllByText(/Tele MANAS/)).toHaveLength(1);
});

// Story 5.2: the ⋮ menu on the next card only (8064:26300; A4 keeps View Details); its
// Reschedule opens the change sheet over My sessions, the URL staying.
describe('the next card\'s ⋮ menu', () => {
  const MEERA = { id: 'p1', first_name: 'Meera', last_name: 'Nair', designation: 'Clinical Psychologist' };
  const at = (id, date) => ({ id, status: 'booked', scheduled_date: date, scheduled_time: '18:00:00', psychologist_id: 'p1', psychologist: MEERA, session_type: 'individual' });
  beforeAll(() => {
    jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00.000Z'), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
  });
  afterAll(() => jest.useRealTimers());

  test('one menu, on the next card; View Details stays; Reschedule opens the sheet here', async () => {
    api.getSessions.mockResolvedValue({ data: { sessions: [at('s2', '2026-12-17'), at('s1', '2026-12-10')] } });
    api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
    mockPush.mockClear();
    await act(async () => { render(<MySessions />); });
    expect(screen.getAllByRole('button', { name: 'Session options' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /View Details/ }).length).toBeGreaterThanOrEqual(2);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Session options' })); });
    const menu = screen.getByRole('menu', { name: 'Session options' });
    expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Add to calendar', 'Reschedule', 'Change therapist', 'Cancel Booking']);
    await act(async () => { fireEvent.click(within(menu).getByRole('menuitem', { name: 'Reschedule' })); });
    await act(async () => { jest.advanceTimersByTime(20); });
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Reschedule Session' })).toBeInTheDocument();
    expect(within(sheet).getByText('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

// Story 5.8: koott-b lists a package session's refund only once staff have started it.
test('a cancelled package session without a refund: cancelled, and no word of a refund', async () => {
  api.getSessions.mockResolvedValue({ data: { sessions: [{
    id: 's9', status: 'canceled', scheduled_date: '2026-11-10', scheduled_time: '18:00:00', price: 0, amount: 0, package_id: 'k1', package_group_id: 'g1',
    package: { package_type: 'package_3' }, psychologist: { id: 'p1', first_name: 'Meera', last_name: 'Nair' },
  }] } });
  api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
  await act(async () => { render(<MySessions />); });
  await act(async () => { fireEvent.click(screen.getByRole('tab', { name: /Past/ })); });
  expect(screen.getByText('Cancelled')).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/refund|null|undefined|₹/i);
});

test('once staff have started its refund (no reason sent): the banner, and the amount when it is back', async () => {
  const refund = { id: 'r9', session_id: 's9', status: 'approved', currency: 'INR', amount_paid: null, amount_suggested: 1300, amount_refunded: null, reason: null, refunded_at: null };
  api.getSessions.mockResolvedValue({ data: { sessions: [{
    id: 's9', status: 'cancelled', scheduled_date: '2026-11-10', scheduled_time: '18:00:00', price: 0, amount: null, package_id: 'k1', package_group_id: 'g1',
    package: { package_type: 'package_3' }, psychologist: { id: 'p1', first_name: 'Meera', last_name: 'Nair' },
  }] } });
  api.getRefunds.mockResolvedValue({ data: { refunds: [refund] } });
  let view;
  await act(async () => { view = render(<MySessions />); });
  expect(screen.getByRole('button', { name: /Active refunds: 1/ })).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/null|undefined|NaN/i);
  view.unmount();
  // One that Razorpay failed is still open: staff have to settle it.
  api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...refund, status: 'failed' }] } });
  await act(async () => { view = render(<MySessions />); });
  expect(screen.getByRole('button', { name: /Active refunds: 1/ })).toBeInTheDocument();
  view.unmount();
  api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...refund, status: 'refunded', amount_refunded: 1300, refunded_at: '2026-11-15T09:00:00.000Z' }] } });
  await act(async () => { render(<MySessions />); });
  expect(screen.queryByText(/Active refunds/)).not.toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('tab', { name: /Past/ })); });
  expect(screen.getByText('₹1,300 refunded')).toBeInTheDocument();
});

// koott-b's word for a session once its money is back; 'refund_request' is one staff can set.
test.each(['refunded', 'refund_request'])('a session that is %s reads as cancelled, on the Past tab, with nothing to do to it', async (status) => {
  api.getSessions.mockResolvedValue({ data: { sessions: [{
    id: 's9', status, scheduled_date: '2099-11-10', scheduled_time: '18:00:00', price: 1300, amount: 1300, session_type: 'individual',
    psychologist: { id: 'p1', first_name: 'Meera', last_name: 'Nair' },
  }] } });
  api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
  await act(async () => { render(<MySessions />); });
  expect(screen.getByText('No session booked yet.')).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('tab', { name: /Past/ })); });
  expect(screen.getByText('Cancelled')).toBeInTheDocument();
  expect(screen.queryByText('Booked')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Session options' })).toBeNull();
  expect(screen.queryByRole('radio')).toBeNull();
});
