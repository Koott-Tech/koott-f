/** @jest-environment jsdom */
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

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
};
jest.mock('../../../../lib/backendApi.js', () => ({
  sessionsApi: {
    getAllSessions: (...a) => mockApi.getAllSessions(...a),
    getSessionDetails: (...a) => mockApi.getSessionDetails(...a),
  },
  adminApi: {
    listViews: async () => ({ success: true, data: { shared: [], mine: [] } }),
    getTherapistOptions: async () => ({ success: true, data: [{ id: 'p1', first_name: 'Ravi', last_name: 'Rao' }] }),
    getRecordHistory: async () => [],
    getPackagesWithRemaining: (...a) => mockApi.getPackagesWithRemaining(...a),
  },
}));

const mockRefunds = { list: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  refundsApi: { list: (...a) => mockRefunds.list(...a) },
}));

// The old modals are mocked: they fetch on their own. Each renders its props.
function mockModal(name) {
  return function MockModal(props) {
    return props.isOpen ? <div data-testid={`${name}${props.recordOnly ? '-record' : ''}`}>{name}</div> : null;
  };
}
jest.mock('../../../AdminManualBookingModal', () => mockModal('manual'));
jest.mock('../../../AdminRescheduleModal', () => mockModal('reschedule'));
jest.mock('../../../AdminTransferSessionModal', () => mockModal('transfer'));
jest.mock('../../../AdminBookNextPackageSessionModal', () => mockModal('bookNext'));
jest.mock('../../../AdminEditSessionModal', () => mockModal('edit'));
jest.mock('../../../SessionCompletionModal', () => mockModal('complete'));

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
  };
});

import { clearSavedViewsCache } from '@/components/admin/kit';
import BookingsPage from '../BookingsPage';
import { clearBookingCache } from '../BookingDrawer';

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/admin/bookings');
  clearSavedViewsCache();
  clearBookingCache();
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

test('?new=1 opens the new-booking flow', async () => {
  go('/admin/bookings?new=1');
  render(<BookingsPage />);
  expect(await screen.findByTestId('manual')).toBeInTheDocument();
  expect(window.location.search).toBe('');
});

test('the packages view lists packages with sessions left', async () => {
  go('/admin/bookings?view=packages');
  render(<BookingsPage />);
  expect(await screen.findByText('No packages with sessions left.')).toBeInTheDocument();
  expect(mockApi.getPackagesWithRemaining).toHaveBeenCalledTimes(1);
  expect(mockApi.getAllSessions).not.toHaveBeenCalled();
});
