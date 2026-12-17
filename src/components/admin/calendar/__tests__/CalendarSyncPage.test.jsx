/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockPeople = { list: jest.fn() };
const mockTasks = { create: jest.fn() };
jest.mock('../../../../lib/api/staff', () => ({
  peopleApi: { list: (...a) => mockPeople.list(...a) },
  tasksApi: { create: (...a) => mockTasks.create(...a) },
}));

const mockPush = jest.fn();
let mockPathname = '/admin/calendar';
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
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => mockPathname,
    useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  };
});

import CalendarSyncPage, { clearCalendarCache } from '../CalendarSyncPage';
import { connectTaskBody, countsOf, filterTherapists, therapistsOf } from '../calendarFormat';

const PEOPLE = [
  { key: 'psychologist:1', id: '1', type: 'psychologist', active: true, name: 'Zara Ali', email: 'zara@x.in', jobTitle: 'Psychologist', calendar: 'connected' },
  { key: 'psychologist:2', id: '2', type: 'psychologist', active: true, name: 'Asha Menon', email: 'asha@x.in', jobTitle: 'Psychologist', calendar: 'needs_reconnect' },
  { key: 'psychologist:3', id: '3', type: 'psychologist', active: true, name: 'Ravi Rao', email: 'ravi@x.in', jobTitle: '', calendar: 'not_connected' },
  { key: 'psychologist:4', id: '4', type: 'psychologist', active: false, name: 'Old One', email: 'o@x.in', calendar: 'not_connected' },
  { key: 'employee:9', id: '9', type: 'employee', active: true, name: 'Staff', email: 's@x.in', calendar: 'not_connected' },
];

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  mockPathname = '/admin/calendar';
  go('/admin/calendar');
  clearCalendarCache();
  mockPeople.list.mockReset().mockResolvedValue({ people: PEOPLE });
  mockTasks.create.mockReset().mockResolvedValue({ task: { id: 't1' } });
  mockToast.success.mockReset();
  mockPush.mockReset();
});

test('helpers: active therapists, unconnected first; counts; filters; task body', () => {
  const rows = therapistsOf(PEOPLE);
  expect(rows.map((p) => p.id)).toEqual(['2', '3', '1']);
  expect(countsOf(rows)).toEqual({ connected: 1, needs_reconnect: 1, not_connected: 1 });
  expect(filterTherapists(rows, { state: ['connected'] }).map((p) => p.id)).toEqual(['1']);
  expect(filterTherapists(rows, { q: 'RAVI' }).map((p) => p.id)).toEqual(['3']);
  const body = connectTaskBody(rows[1], Date.UTC(2026, 11, 7));
  expect(body).toMatchObject({ title: 'Connect your Google Calendar', assignee_type: 'psychologist', assignee_id: '3', priority: 'high', link_url: '/psychologist/settings' });
  expect(body.deadline).toBe('2026-12-09T00:00:00.000Z');
  expect(connectTaskBody(rows[0]).title).toBe('Reconnect your Google Calendar');
});

test('lists active therapists with their state and counts, in one request', async () => {
  render(<CalendarSyncPage />);
  const table = await screen.findByRole('table', { name: 'Calendar sync' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(table).getByText('Ravi Rao')).toBeInTheDocument();
  expect(within(table).queryByText('Old One')).not.toBeInTheDocument();
  expect(within(table).queryByText('Staff')).not.toBeInTheDocument();
  const strip = screen.getByRole('region', { name: 'Therapists by calendar state' });
  expect(within(strip).getByRole('button', { name: /Needs reconnecting\s*1/ })).toBeInTheDocument();
  expect(mockPeople.list).toHaveBeenCalledTimes(1);
});

test('a state count filters through the URL', async () => {
  render(<CalendarSyncPage />);
  const table = await screen.findByRole('table', { name: 'Calendar sync' });
  await within(table).findByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: /^Connected/ }));
  await waitFor(() => expect(new URLSearchParams(window.location.search).get('state')).toBe('connected'));
  await waitFor(() => expect(within(table).queryByText('Asha Menon')).not.toBeInTheDocument());
  expect(within(table).getByText('Zara Ali')).toBeInTheDocument();
});

test('Ask to connect sends the task once, then shows Task sent', async () => {
  render(<CalendarSyncPage />);
  const ask = await screen.findByRole('button', { name: /Ask to connect/ });
  fireEvent.click(ask);
  await waitFor(() => expect(mockTasks.create).toHaveBeenCalledWith(expect.objectContaining({ assignee_id: '3', title: 'Connect your Google Calendar' })));
  expect(await screen.findByRole('button', { name: /Task sent/ })).toBeDisabled();
  expect(mockToast.success).toHaveBeenCalledWith('Task sent to Ravi Rao.');
});

test('a row click opens the therapist on the Therapists page', async () => {
  render(<CalendarSyncPage />);
  const table = await screen.findByRole('table', { name: 'Calendar sync' });
  fireEvent.click(await within(table).findByText('Zara Ali'));
  expect(mockPush).toHaveBeenCalledWith('/admin/therapists?therapist=1');
});

test('on /hr/calendar a row click and Open therapist stay in the HR dashboard', async () => {
  mockPathname = '/hr/calendar';
  go('/hr/calendar');
  render(<CalendarSyncPage />);
  const table = await screen.findByRole('table', { name: 'Calendar sync' });
  fireEvent.click(await within(table).findByText('Zara Ali'));
  expect(mockPush).toHaveBeenCalledWith('/hr/therapists?therapist=1');
  expect(mockPush.mock.calls.every(([url]) => !url.startsWith('/admin'))).toBe(true);
  expect(mockPeople.list).toHaveBeenCalledTimes(1);
});
