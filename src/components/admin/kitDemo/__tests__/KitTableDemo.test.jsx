/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

// Every adminApi method is a spy; only listViews (saved views) may be called.
const mockCalls = [];
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: new Proxy(
    {},
    {
      get: (_, name) => async (...args) => {
        mockCalls.push(String(name));
        if (name === 'listViews') return { success: true, data: { shared: [], mine: [] } };
        throw new Error(`unexpected adminApi.${String(name)}(${JSON.stringify(args)})`);
      },
    },
  ),
}));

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

import BoardRoot from '@/components/admin/BoardRoot';
import { clearSavedViewsCache } from '@/components/admin/kit';
import KitTableDemo from '../KitTableDemo';

// Each step filters and redraws 1,000 rows: CPU work, so the wait is the work's own
// time on a loaded machine (a full run under load passed 3 s), not a speed check.
const WAIT = 10000;

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/kit/table');
  clearSavedViewsCache();
  mockCalls.length = 0;
});

test('loads 50 of 1,000 fake bookings; search narrows to nothing and shows the empty state', async () => {
  render(<BoardRoot><KitTableDemo /></BoardRoot>);
  expect(await screen.findByText('Showing 50 of 1,000 bookings', {}, { timeout: WAIT })).toBeInTheDocument();
  expect(document.querySelectorAll('tr[data-row-index]')).toHaveLength(50);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search bookings' }), { target: { value: 'nobody-matches-this' } });
  expect(await screen.findByText('No bookings match these filters.', {}, { timeout: WAIT })).toBeInTheDocument();
  expect(window.location.search).toContain('search=nobody-matches-this');

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByText('Showing 50 of 1,000 bookings', {}, { timeout: WAIT })).toBeInTheDocument();
  expect(screen.getByRole('searchbox', { name: 'Search bookings' })).toHaveValue('');

  // No admin calls but the saved views list.
  expect(mockCalls.every((name) => name === 'listViews')).toBe(true);
}, 30000); // renders 1,000 rows: slow on a busy machine

test('?booking= opens the drawer with details and fixture history', async () => {
  window.history.replaceState(null, '', '/admin/kit/table?booking=BK-0042');
  render(<BoardRoot><KitTableDemo /></BoardRoot>);
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('BK-0042')).toBeInTheDocument();
  expect(within(dialog).getByText('History')).toBeInTheDocument();
  expect(within(dialog).getByText('Created')).toBeInTheDocument();
  await waitFor(() => expect(mockCalls.every((name) => name === 'listViews')).toBe(true));
});
