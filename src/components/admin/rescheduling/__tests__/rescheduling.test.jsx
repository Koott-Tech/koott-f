/** @jest-environment jsdom */
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockApi = {
  getRescheduleRequests: jest.fn(),
  handleRescheduleRequest: jest.fn(),
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
  getClientSummary: jest.fn(async () => ({ client: { id: 'c1', name: 'Asha Menon' } })),
  getRecordHistory: jest.fn(async () => []),
};
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }),
}));

const mockPush = jest.fn();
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
    useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  };
});

import ReschedulingPage from '../ReschedulingPage';
import useRescheduleRequests, { clearRescheduleCache, findRequest } from '../useRescheduleRequests';
import { filterRows, parseRescheduleInfo, requestTypeOf, statusOf, toRow } from '../rescheduleFormat';

const session = (over) => ({
  id: 's1',
  client_id: 'c1',
  scheduled_date: '2099-01-10',
  scheduled_time: '10:00:00',
  reschedule_count: 0,
  client: { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+911234', user: { email: 'asha@x.in' } },
  psychologist: { id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@x.in' },
  ...over,
});
const request = (over = {}) => {
  const s = session(over.session);
  return {
    id: 'n1',
    related_id: s.id,
    related_type: 'session',
    is_read: false,
    created_at: '2026-12-01T10:00:00Z',
    message:
      'Asha Menon has requested to reschedule their session from 2099-01-10 at 10:00:00 to 2099-01-12 at 15:30:00.\n\nReason provided by client: Exams that week',
    session: s,
    client: s.client,
    psychologist: s.psychologist,
    ...over,
    ...(over.session ? { session: s } : {}),
  };
};
const REQUESTS = [
  request(),
  request({ id: 'n2', is_read: true, session: { id: 's2', client: { id: 'c2', child_name: 'Kiran' } } }),
];

const go = (url) => window.history.replaceState(null, '', url);
const qs = () => new URLSearchParams(window.location.search);

beforeEach(() => {
  go('/admin/rescheduling');
  clearRescheduleCache();
  mockApi.getRescheduleRequests.mockReset().mockImplementation(async (status) => ({
    success: true,
    data: status === 'pending' ? REQUESTS.filter((r) => !r.is_read) : REQUESTS,
  }));
  mockApi.handleRescheduleRequest.mockReset().mockResolvedValue({ success: true });
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockPush.mockReset();
});

test('helpers: message parsing, status, request type and search', () => {
  const info = parseRescheduleInfo(REQUESTS[0].message, REQUESTS[0].session);
  expect(info).toEqual({ originalDate: '2099-01-10', originalTime: '10:00', newDate: '2099-01-12', newTime: '15:30', reason: 'Exams that week' });
  expect(parseRescheduleInfo('', { scheduled_date: '2099-01-10', scheduled_time: '9:05:00' })).toMatchObject({ originalDate: '2099-01-10', originalTime: '09:05', newDate: null });
  expect(statusOf({ is_read: false })).toBe('pending');
  expect(statusOf({ is_read: true })).toBe('processed');
  expect(statusOf({ is_read: true, status: 'approved' })).toBe('approved');
  expect(statusOf({ is_read: true, status: 'rejected' })).toBe('rejected');
  const now = new Date('2099-01-10T00:00:00').getTime();
  expect(requestTypeOf(session(), now).value).toBe('within24');
  expect(requestTypeOf(session({ reschedule_count: 1 }), now).value).toBe('within24_repeat');
  expect(requestTypeOf(session({ reschedule_count: 2 }), now - 10 * 86_400_000).value).toBe('repeat');
  expect(requestTypeOf(session(), now - 10 * 86_400_000).value).toBe('standard');
  const rows = REQUESTS.map((r) => toRow(r));
  expect(rows[1].clientLabel).toBe('Kiran');
  expect(filterRows(rows, { q: 'ravi' })).toHaveLength(2);
  expect(filterRows(rows, { q: 'asha@x' }).map((r) => r.id)).toEqual(['n1']);
  expect(filterRows(rows, { type: ['repeat'] })).toHaveLength(0);
});

test('useRescheduleRequests: one request per status, kept 30 s; reload asks again', async () => {
  const { result, rerender } = renderHook(({ status }) => useRescheduleRequests(status), { initialProps: { status: '' } });
  await waitFor(() => expect(result.current.rows).toHaveLength(2));
  expect(mockApi.getRescheduleRequests).toHaveBeenCalledWith(undefined);
  rerender({ status: 'pending' });
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
  expect(mockApi.getRescheduleRequests).toHaveBeenLastCalledWith('pending');
  rerender({ status: '' });
  await waitFor(() => expect(result.current.rows).toHaveLength(2));
  expect(mockApi.getRescheduleRequests).toHaveBeenCalledTimes(2);
  act(() => result.current.reload());
  await waitFor(() => expect(mockApi.getRescheduleRequests).toHaveBeenCalledTimes(3));
  expect(await findRequest('n2')).toMatchObject({ id: 'n2', state: 'processed' });
  expect(await findRequest('nope')).toBeNull();
});

test('useRescheduleRequests: a failed load reports the error and isn’t kept', async () => {
  mockApi.getRescheduleRequests.mockRejectedValueOnce(new Error('down'));
  const { result } = renderHook(() => useRescheduleRequests(''));
  await waitFor(() => expect(result.current.error?.message).toBe('down'));
  expect(result.current.isLoading).toBe(false);
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.rows).toHaveLength(2));
});

test('lists requests; the status filter goes to the server through the URL', async () => {
  render(<ReschedulingPage />);
  const table = await screen.findByRole('table', { name: 'Reschedule requests' });
  expect(await within(table).findByRole('button', { name: 'Open client Asha Menon' })).toBeInTheDocument();
  expect(within(table).getByText('Kiran')).toBeInTheDocument();
  expect(within(table).getByText('Pending')).toBeInTheDocument();
  expect(within(table).getByText('Processed')).toBeInTheDocument();
  expect(mockApi.getRescheduleRequests).toHaveBeenCalledTimes(1);

  act(() => go('/admin/rescheduling?status=pending'));
  await waitFor(() => expect(mockApi.getRescheduleRequests).toHaveBeenLastCalledWith('pending'));
  await waitFor(() => expect(within(table).queryByText('Kiran')).not.toBeInTheDocument());
});

test('?open=<id> becomes ?request=<id> and shows the request in the drawer', async () => {
  go('/admin/rescheduling?open=n1');
  render(<ReschedulingPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(qs().get('open')).toBeNull();
  expect(qs().get('request')).toBe('n1');
  expect(within(dialog).getByText('“Exams that week”')).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: /Open the booking/ })).toHaveAttribute('href', '/admin/bookings?booking=s1');
  expect(within(dialog).getByText('ravi@x.in')).toBeInTheDocument();
});

test('a request outside the filtered list is found in the full list', async () => {
  go('/admin/rescheduling?status=pending&request=n2');
  render(<ReschedulingPage />);
  expect(await screen.findByRole('dialog', { name: 'Kiran' })).toBeInTheDocument();
  expect(mockApi.getRescheduleRequests).toHaveBeenCalledWith(undefined);
});

test('Approve asks first, then calls the same endpoint and reloads', async () => {
  render(<ReschedulingPage />);
  const table = await screen.findByRole('table', { name: 'Reschedule requests' });
  fireEvent.click(await within(table).findByRole('button', { name: /^Approve/ }));
  const confirm = await screen.findByRole('alertdialog');
  fireEvent.click(within(confirm).getByRole('button', { name: 'Approve' }));
  await waitFor(() => expect(mockApi.handleRescheduleRequest).toHaveBeenCalledWith('n1', 'approve', ''));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Reschedule request approved successfully!'));
  await waitFor(() => expect(mockApi.getRescheduleRequests).toHaveBeenCalledTimes(2));
});

test('Decline opens a form drawer and sends the reason', async () => {
  go('/admin/rescheduling?request=n1');
  render(<ReschedulingPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Decline' }));
  const form = await screen.findByRole('dialog', { name: 'Decline reschedule request' });
  fireEvent.change(within(form).getByRole('textbox', { name: 'Reason for declining' }), { target: { value: 'No slots' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Decline' }));
  await waitFor(() => expect(mockApi.handleRescheduleRequest).toHaveBeenCalledWith('n1', 'reject', 'No slots'));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Reschedule request declined successfully!'));
});
