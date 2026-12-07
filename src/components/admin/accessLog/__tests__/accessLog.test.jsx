/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockFetch = jest.fn();
jest.mock('../../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockFetch(...a),
}));
const mockAdmin = {
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
  getClientSummary: jest.fn(async () => ({ success: true, data: null })),
  getRecordHistory: jest.fn(async () => []),
};
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => (mockAdmin[k] ? mockAdmin[k](...a) : Promise.resolve({ success: true, data: {} })) }),
}));
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'me', role: 'admin' } }) }));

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
    usePathname: () => '/admin/access-log',
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  };
});

import { clearCachedLoad } from '../../kit/useCachedLoad';
import AccessLogPage from '../AccessLogPage';
import {
  apiParams,
  describeEntry,
  exportUrlFor,
  fetchEntriesPage,
  otherDetails,
  recordTarget,
  verbOf,
  whoOf,
} from '../accessLogData';

const actor = { id: 'u9', email: 'ops@koott.in', name: 'Asha Ops', role: 'operations' };
const ENTRIES = [
  { id: 1, verb: 'viewed', resource: 'client', resource_id: 'c1', record: 'Ravi Client', user_email: 'ops@koott.in', user_role: 'operations', at: '2026-12-07T04:30:00Z', actor, details: null },
  {
    id: 2, verb: 'changed', resource: 'session', resource_id: 's1', record: 'Session 2026-12-08 10:00', user_email: 'ops@koott.in', user_role: 'operations',
    at: '2026-12-07T05:00:00Z', actor, details: { field: 'status', from: 'booked', to: 'no_show', via: 'admin', undoable: true },
  },
  { id: 3, verb: 'viewed', resource: 'lead', resource_id: 'l1', record: 'Lead (deleted)', user_email: 'x@koott.in', at: '2026-12-07T05:00:00Z', actor: { email: 'x@koott.in' } },
];
const OLD = { id: 9, verb: 'created', resource: 'lead', resource_id: 'l2', record: 'Meera', user_email: 'old@koott.in', at: '2026-01-01T05:00:00Z', actor: { email: 'old@koott.in', name: 'Old Hand', role: 'admin' } };

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/admin/access-log');
  clearCachedLoad();
  mockFetch.mockReset();
  mockFetch.mockImplementation(async (path, { query } = {}) => {
    if (query?.page) return { entries: ENTRIES, pagination: { page: 1, limit: 50, total: 3 } };
    return { entries: [...ENTRIES, OLD] };
  });
});

/* ------------------------------------------------------------------ helpers */

test('apiParams sends every filter; from is the start of the day in India time', () => {
  expect(apiParams({ resource: 'lead', who: ' ops ', record: ' c1 ', from: '2026-12-01', other: 'x' })).toEqual({
    resource: 'lead', who: 'ops', record: 'c1', from: '2026-12-01T00:00:00+05:30',
  });
  expect(apiParams({ resource: 'nope', who: '  ', from: '1 Dec' })).toEqual({});
  expect(exportUrlFor({})).toBe('/leads/access-log');
  expect(exportUrlFor({ resource: 'client', from: '2026-12-01' })).toBe('/leads/access-log?resource=client&from=2026-12-01T00%3A00%3A00%2B05%3A30');
});

test('fetchEntriesPage pages with the filters', async () => {
  await expect(fetchEntriesPage({ page: 2, limit: 50, params: { who: 'ops' } })).resolves.toEqual({ rows: ENTRIES, total: 3 });
  expect(mockFetch).toHaveBeenCalledWith('/leads/access-log', { query: { who: 'ops', page: 2, limit: 50 } });
});

test('recordTarget: client drawer, lead and booking pages, nothing for staff or deleted leads', () => {
  expect(recordTarget(ENTRIES[0])).toEqual({ kind: 'client', id: 'c1' });
  expect(recordTarget(ENTRIES[1])).toEqual({ kind: 'href', href: '/admin/bookings?booking=s1' });
  expect(recordTarget({ resource: 'lead', resource_id: 'l2', record: 'Meera' })).toEqual({ kind: 'href', href: '/admin/leads?lead=l2' });
  expect(recordTarget(ENTRIES[2])).toBeNull();
  expect(recordTarget({ resource: 'staff', resource_id: 'u1' })).toBeNull();
  expect(recordTarget({ resource: 'client' })).toBeNull();
});

test('describeEntry, whoOf, verbOf and otherDetails', () => {
  expect(describeEntry(ENTRIES[0]).title).toBe('Viewed client');
  const change = describeEntry(ENTRIES[1]);
  expect(change.kind).toBe('change');
  expect(change.title).toBe('Status changed Upcoming → No-show');
  expect(whoOf(ENTRIES[0])).toEqual({ name: 'Asha Ops', email: 'ops@koott.in', role: 'operations' });
  expect(whoOf({ user_email: 'a@b.in', user_role: 'admin' })).toEqual({ name: 'a@b.in', email: 'a@b.in', role: 'admin' });
  expect(verbOf('converted').label).toBe('Converted');
  expect(verbOf('archived').label).toBe('Archived');
  expect(otherDetails(ENTRIES[1].details)).toEqual([
    { key: 'via', label: 'Via', value: 'admin' },
    { key: 'undoable', label: 'Undoable', value: 'Yes' },
  ]);
  expect(otherDetails(null)).toEqual([]);
});

/* --------------------------------------------------------------------- page */

test('loads page 1 with the URL filters; records link to their drawers', async () => {
  go('/admin/access-log?resource=session&from=2026-12-01');
  render(<AccessLogPage />);
  const table = await screen.findByRole('table', { name: 'Access log' });
  expect(await within(table).findByText('Status changed Upcoming → No-show')).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/leads/access-log', {
    query: { resource: 'session', from: '2026-12-01T00:00:00+05:30', page: 1, limit: 50 },
  });
  expect(within(table).getByRole('link', { name: /Session 2026-12-08/ })).toHaveAttribute('href', '/admin/bookings?booking=s1');
  fireEvent.click(within(table).getByRole('button', { name: 'Open client Ravi Client' }));
  expect(new URLSearchParams(window.location.search).get('client')).toBe('c1');
});

test('the entry drawer shows the change, and can filter the log to its record', async () => {
  go('/admin/access-log?entry=2');
  render(<AccessLogPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Status changed Upcoming → No-show' });
  expect(within(drawer).getByText('No-show')).toBeInTheDocument();
  expect(within(drawer).getByText('Undoable')).toBeInTheDocument();
  fireEvent.click(within(drawer).getByRole('button', { name: 'Show every entry for this record' }));
  await waitFor(() => {
    const qs = new URLSearchParams(window.location.search);
    expect(qs.get('record')).toBe('s1');
    expect(qs.get('resource')).toBe('session');
    expect(qs.get('entry')).toBeNull();
  });
  await waitFor(() =>
    expect(mockFetch).toHaveBeenCalledWith('/leads/access-log', { query: { resource: 'session', record: 's1', page: 1, limit: 50 } }),
  );
});

test('?open=<id> of an entry not on screen looks it up in the newest 300', async () => {
  go('/admin/access-log?open=9');
  render(<AccessLogPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Created lead' });
  expect(new URLSearchParams(window.location.search).get('entry')).toBe('9');
  expect(within(drawer).getByRole('link', { name: /Meera/ })).toHaveAttribute('href', '/admin/leads?lead=l2');
});

test('asks for page 1 once on load, even when the effect runs twice (StrictMode)', async () => {
  const { StrictMode } = require('react');
  render(<StrictMode><AccessLogPage /></StrictMode>);
  await screen.findByRole('table', { name: 'Access log' });
  const pageOnes = () => mockFetch.mock.calls.filter(([path, o]) => path === '/leads/access-log' && o?.query?.page === 1);
  await waitFor(() => expect(pageOnes()).toHaveLength(1));
  // Refresh still asks again once the first request has settled.
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(pageOnes()).toHaveLength(2));
});
