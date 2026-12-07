/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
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

const mockFetch = jest.fn();
jest.mock('../../../../lib/staffApi.js', () => ({ staffFetch: (...a) => mockFetch(...a) }));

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
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => window.location.pathname,
    useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  };
});

import { clearCachedLoad } from '../../kit/useCachedLoad';
import EventResultsPage from '../EventResultsPage';
import { dayRange, pct } from '../eventResultsData';

// koott-b leadsController.eventResults
const EVENTS = [
  { slug: 'mindful-parenting', title: 'Mindful parenting', registrations: 10, attended: 6, converted: 3, paying: 2, first: '2026-11-01T05:00:00Z', last: '2026-11-20T05:00:00Z' },
  { slug: 'unknown', title: 'unknown', registrations: 2, attended: 0, converted: 0, paying: 0, first: '2026-10-01T05:00:00Z', last: '2026-10-01T05:00:00Z' },
];

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  clearCachedLoad();
  mockFetch.mockReset();
  mockPush.mockReset();
  mockFetch.mockImplementation(async () => ({ events: EVENTS.map((e) => ({ ...e })) }));
});

test('helpers', () => {
  expect(pct(2, 10)).toBe('20%');
  expect(pct(1, 0)).toBe('—');
  expect(dayRange('2026-10-01T05:00:00Z', '2026-10-01T09:00:00Z')).toBe('1 Oct 2026');
  expect(dayRange('2026-11-01T05:00:00Z', '2026-11-20T05:00:00Z')).toBe('1 Nov 2026 – 20 Nov 2026');
});

test('one request; the table, totals, and Registrations opens the event’s registrations', async () => {
  go('/marketing/event-results');
  render(<EventResultsPage />);
  expect(screen.getByRole('heading', { level: 1, name: 'Event results' })).toBeInTheDocument();
  const table = await screen.findByRole('table', { name: 'Event results' });
  const row = (await within(table).findByText('Mindful parenting')).closest('tr');
  expect(within(row).getByText('20%')).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(mockFetch).toHaveBeenCalledWith('/leads/event-results');
  expect(screen.getByText('12')).toBeInTheDocument(); // registered, both events
  expect(screen.getByText('2 events')).toBeInTheDocument();
  fireEvent.click(within(row).getByRole('button', { name: 'Registrations' }));
  expect(mockPush).toHaveBeenCalledWith('/marketing/event-registrations?event=mindful-parenting');
  // The "unknown" bucket has nowhere to go.
  const unknown = within(table).getByText('unknown').closest('tr');
  expect(within(unknown).queryByRole('button', { name: 'Registrations' })).not.toBeInTheDocument();
});

test('search from the URL narrows the rows and the totals', async () => {
  go('/marketing/event-results?q=mindful');
  render(<EventResultsPage />);
  const table = await screen.findByRole('table', { name: 'Event results' });
  await within(table).findByText('Mindful parenting');
  expect(within(table).queryByText('unknown')).not.toBeInTheDocument();
  expect(screen.getByText('1 event')).toBeInTheDocument();
});

test('no events: the empty state', async () => {
  mockFetch.mockImplementation(async () => ({ events: [] }));
  go('/marketing/event-results');
  render(<EventResultsPage />);
  expect(await screen.findByText('No event registrations yet.')).toBeInTheDocument();
});
