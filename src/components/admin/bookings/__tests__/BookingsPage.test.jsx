/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// jsdom has neither; the form drawers' ComboBox and React Aria use them.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockSession = {
  id: 's1',
  status: 'booked',
  client_id: 'c1',
  psychologist_id: 'p1',
  client: { first_name: 'Asha', last_name: 'Menon', phone_number: '99999', user: { email: 'asha@example.com' } },
  psychologist: { first_name: 'Ravi', last_name: 'Rao' },
  scheduled_date: '2099-01-01',
  scheduled_time: '10:00:00',
  price: 1500,
  session_type: 'individual',
};
const mockApi = {
  getAllSessions: jest.fn(),
  getSessionDetails: jest.fn(),
  getPackagesWithRemaining: jest.fn(),
  getClientSummary: jest.fn(),
};
jest.mock('../../../../lib/api/staff', () => ({
  sessionsApi: {
    getAllSessions: (...a) => mockApi.getAllSessions(...a),
    getSessionDetails: (...a) => mockApi.getSessionDetails(...a),
  },
  adminApi: {
    listViews: async () => ({ success: true, data: { shared: [], mine: [] } }),
    getTherapistOptions: async () => ({ success: true, data: [{ id: 'p1', first_name: 'Ravi', last_name: 'Rao' }] }),
    getRecordHistory: async () => [],
    getPackagesWithRemaining: (...a) => mockApi.getPackagesWithRemaining(...a),
    getClientSummary: (...a) => mockApi.getClientSummary(...a),
  },
  refundsApi: { list: (...a) => mockRefunds.list(...a) },
}));

const mockRefunds = { list: jest.fn() };


jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'admin' } }) }));

jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());
  for (const name of ['replaceState', 'pushState']) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      original(...args);
      notify();
    };
  }
  window.addEventListener('popstate', notify);
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => React.useSyncExternalStore(subscribe, () => window.location.pathname),
  };
});

import { clearSavedViewsCache } from '@/components/admin/kit';
import BookingsPage from '../BookingsPage';
import { clearBookingCache } from '../BookingDrawer';
import { clearClientSummaryCache } from '../../clients/useClientSummary';

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/admin/bookings');
  clearSavedViewsCache();
  clearBookingCache();
  clearClientSummaryCache();
  mockApi.getClientSummary.mockReset().mockResolvedValue({
    client: { id: 'c1', userId: 'u9', name: 'Asha Menon', phone: '99999', email: 'asha@example.com', createdAt: '2026-01-01' },
    stats: { sessions: 1, completed: 0, paid: 0, paidAmount: 0, noShows: 0, cancelled: 0 },
    nextSession: null,
    packages: [],
    recentSessions: [{ id: 's2', scheduledAt: '2026-11-01T10:00:00+05:30', status: 'completed', therapistName: 'Ravi Rao', sessionType: 'individual' }],
    payments: [],
    notes: [],
    leadSource: null,
    timeline: [],
  });
  mockApi.getAllSessions.mockReset().mockResolvedValue({
    success: true,
    data: { sessions: [mockSession], pagination: { total: 1 } },
  });
  mockApi.getSessionDetails.mockReset().mockResolvedValue({ success: true, data: { session: mockSession } });
  mockApi.getPackagesWithRemaining.mockReset().mockResolvedValue({ success: true, data: { packages: [] } });
  mockRefunds.list.mockReset().mockResolvedValue({ requests: [{ id: 'r1', session_id: 's1', kind: 'cancel_request' }] });
});

test('lists Upcoming bookings by default, 50 at a time, newest first', async () => {
  render(<BookingsPage />);
  expect(await screen.findByText('Showing 1 of 1 bookings')).toBeInTheDocument();
  expect(mockApi.getAllSessions).toHaveBeenCalledWith({ status: 'booked', sort: 'created_at', order: 'desc', page: 1, limit: 50 });
  expect(screen.getAllByText('Asha Menon').length).toBeGreaterThan(0);
});

test('filters in the URL go to the endpoint; status=all sends none', async () => {
  go('/admin/bookings?status=all&source=admin_manual&session_type=couple&psychologist_id=p1&dateFrom=2026-12-01&dateTo=2026-12-31');
  render(<BookingsPage />);
  await waitFor(() => expect(mockApi.getAllSessions).toHaveBeenCalled());
  expect(mockApi.getAllSessions).toHaveBeenCalledWith({
    source: 'admin_manual',
    session_type: 'couple',
    psychologist_id: 'p1',
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    sort: 'created_at',
    order: 'desc',
    page: 1,
    limit: 50,
  });
});

test('?open=<id> opens the booking drawer and becomes ?booking=<id>', async () => {
  go('/admin/bookings?open=s1');
  render(<BookingsPage />);
  expect(await screen.findByRole('heading', { name: 'Details' })).toBeInTheDocument();
  expect(window.location.search).toBe('?booking=s1');
  expect(mockApi.getSessionDetails).toHaveBeenCalledWith('s1');
});

test('?refund=<refund request id> opens its session and asks Cancel + refund', async () => {
  go('/admin/bookings?refund=r1');
  render(<BookingsPage />);
  expect(await screen.findByText('Cancel and refund?')).toBeInTheDocument();
  expect(mockRefunds.list).toHaveBeenCalledWith('open');
  expect(window.location.search).toBe('?booking=s1');
  expect(mockApi.getSessionDetails).toHaveBeenCalledWith('s1');
});

test('?refund= for a cancelled booking says there is nothing to cancel', async () => {
  mockApi.getSessionDetails.mockResolvedValue({ success: true, data: { session: { ...mockSession, status: 'cancelled' } } });
  mockRefunds.list.mockRejectedValue(new Error('offline'));
  go('/admin/bookings?refund=s1'); // not a request id: taken as the session's
  render(<BookingsPage />);
  await waitFor(() => expect(mockToast.info).toHaveBeenCalled());
  expect(screen.queryByText('Cancel and refund?')).not.toBeInTheDocument();
  expect(window.location.search).toBe('?booking=s1');
});

test('a client name opens the client drawer; a session there opens its booking', async () => {
  render(<BookingsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Open client Asha Menon' }));
  expect(new URLSearchParams(window.location.search).get('client')).toBe('c1');
  const drawer = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(mockApi.getClientSummary).toHaveBeenCalledWith('c1');
  expect(mockApi.getSessionDetails).not.toHaveBeenCalled(); // the row click didn't fire
  fireEvent.click(within(drawer).getByRole('button', { name: /Open the booking/ }));
  await waitFor(() => expect(window.location.search).toBe('?booking=s2'));
  await waitFor(() => expect(mockApi.getSessionDetails).toHaveBeenCalledWith('s2'));
});

test('?new=1&client=<id> (⌘K "New booking for …") opens the form, not the client drawer', async () => {
  go('/admin/bookings?new=1&client=u9');
  render(<BookingsPage />);
  expect(await screen.findByRole('dialog', { name: 'New booking' })).toBeInTheDocument();
  expect(window.location.search).toBe('');
  expect(mockApi.getClientSummary).not.toHaveBeenCalled();
});

test('?new=1 opens the new-booking form drawer', async () => {
  go('/admin/bookings?new=1');
  render(<BookingsPage />);
  expect(await screen.findByRole('dialog', { name: 'New booking' })).toBeInTheDocument();
  expect(window.location.search).toBe('');
});

test('the packages view lists packages with sessions left', async () => {
  go('/admin/bookings?view=packages');
  render(<BookingsPage />);
  expect(await screen.findByText('No packages with sessions left.')).toBeInTheDocument();
  expect(mockApi.getPackagesWithRemaining).toHaveBeenCalledTimes(1);
  expect(mockApi.getAllSessions).not.toHaveBeenCalled();
});

test('the packages view: each package without a plan is a line with its own Book next', async () => {
  const line = (n, more) => ({
    client_id: 'c1', psychologist_id: 'p1', package_id: null, package_group_id: null, session_id: `s${n}`, client: { id: 'c1', first_name: 'Asha', last_name: 'Menon' },
    psychologist: { id: 'p1', first_name: 'Ravi', last_name: 'Rao' }, upcoming_sessions: [],
    package: { id: null, name: 'Package (7 sessions)', package_type: 'grouped', total_sessions: 7, completed_sessions: n, remaining_sessions: 7 - n, can_book_next: true, source: 'grouped' }, ...more,
  });
  const full = line(4);
  full.package = { ...full.package, total_sessions: 5, remaining_sessions: 0, can_book_next: false }; // its last place is booked, not held yet
  mockApi.getPackagesWithRemaining.mockResolvedValue({ success: true, data: { packages: [line(1), line(2), line(3, { session_id: undefined, package_group_id: 'g3' }), full] } });
  go('/admin/bookings?view=packages');
  render(<BookingsPage />);
  expect(await screen.findByText('1/7 completed · 6 left')).toBeInTheDocument();
  expect(screen.getByText('2/7 completed · 5 left')).toBeInTheDocument();
  // The third is from a koott-b that does not name a session yet.
  expect(screen.getAllByRole('button', { name: /Book next session/ })).toHaveLength(2);
  expect(screen.getByText('4/5 completed · 0 left')).toBeInTheDocument();
  expect(screen.getAllByText('Book from the client’s package')).toHaveLength(1);
});
