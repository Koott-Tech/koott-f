/** @jest-environment jsdom */
import { render, screen, waitFor, within } from '@testing-library/react';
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
jest.mock('../../../../lib/staffApi.js', () => ({ staffFetch: (...a) => mockFetch(...a) }));
const mockAdmin = { listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })) };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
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
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => '/hr/applications',
  };
});
import { clearCachedLoad } from '../../kit/useCachedLoad';
import LeadSourcesPage from '../LeadSourcesPage';
import {
  bookingChannelRows,
  chartData,
  daysIn,
  effectiveRange,
  exportUrlFor,
  fetchLeadSources,
  leadSourcesFilterConfig,
  pct,
  previousRange,
  rangeLabel,
  sourceRows,
  statCards,
  totalsOf,
} from '../leadSourcesData';

const NOW = {
  sources: [
    { source: 'booking', leads: 10, contacted: 6, converted: 3, lost: 2, paying: 2 },
    { source: 'ad', leads: 30, contacted: 20, converted: 9, lost: 5, paying: 6 },
  ],
  lostReasons: [{ reason: 'Too expensive', count: 4 }],
  channels: [{ label: 'Instagram ads', channel: 'paid_social', leads: 30, contacted: 20, converted: 9, paying: 6 }],
  bookingChannels: [
    { label: 'Instagram ads', channel: 'paid_social', bookings: 8, clients: 6, revenue: 12000 },
    { label: 'Not tracked', channel: null, bookings: 2, clients: 2, revenue: 3000 },
  ],
};
const BEFORE = { sources: [{ source: 'booking', leads: 20, contacted: 10, converted: 4, lost: 1, paying: 4 }], lostReasons: [], channels: [], bookingChannels: [] };

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/admin/lead-sources');
  clearCachedLoad();
  mockFetch.mockReset();
});

/* ------------------------------------------------------------------ helpers */

test('effectiveRange: presets end today (IST), custom dates need period=custom, the default is 90 days', () => {
  const today = '2026-12-07';
  expect(effectiveRange({}, today)).toEqual({ from: '2026-09-09', to: today });
  expect(effectiveRange({ period: '30' }, today)).toEqual({ from: '2026-11-08', to: today });
  expect(effectiveRange({ period: '365' }, today)).toEqual({ from: '2025-12-08', to: today });
  expect(effectiveRange({ period: 'custom', from: '2026-11-01', to: '2026-11-30' }, today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  expect(effectiveRange({ period: 'custom', from: '2026-11-05' }, today)).toEqual({ from: '2026-11-05', to: '2026-11-05' });
  expect(effectiveRange({ period: 'custom' }, today)).toEqual({ from: '2026-09-09', to: today });
  // Dates without Custom are ignored.
  expect(effectiveRange({ from: '2026-11-01', to: '2026-11-30' }, today)).toEqual({ from: '2026-09-09', to: today });
});

test('previousRange is the same number of days just before; exportUrlFor and the filter config', () => {
  const r = { from: '2026-11-01', to: '2026-11-30' };
  expect(daysIn(r)).toBe(30);
  expect(previousRange(r)).toEqual({ from: '2026-10-02', to: '2026-10-31' });
  expect(exportUrlFor(r)).toBe('/leads/sources?from=2026-11-01&to=2026-11-30');
  expect(leadSourcesFilterConfig({}).map((g) => g.key)).toEqual(['period']);
  expect(leadSourcesFilterConfig({ period: 'custom' }).map((g) => g.key)).toEqual(['period', 'range']);
  expect(rangeLabel({ period: '30' }, { from: '2026-11-08', to: '2026-12-07' })).toBe('Last 30 days · 8 Nov – 7 Dec');
});

test('totals, stat cards with the change, rows, chart data and booking shares', () => {
  expect(totalsOf(NOW.sources)).toEqual({ leads: 40, contacted: 26, converted: 12, lost: 7, paying: 8 });
  const cards = statCards(NOW, BEFORE);
  expect(cards.map((c) => [c.key, c.value, c.change])).toEqual([
    ['leads', '40', 100],
    ['contacted', '26', 160],
    ['converted', '12', 200],
    ['paying', '8', 100],
    ['rate', '20%', 0],
  ]);
  expect(statCards(NOW, null)[0].change).toBeNull();
  expect(statCards({ sources: [] }, null)[4].value).toBe('—');
  expect(sourceRows(NOW.sources).map((r) => [r.id, r.rate])).toEqual([
    ['ad', '20%'],
    ['booking', '20%'],
  ]);
  const many = Array.from({ length: 10 }, (_, i) => ({ source: `s${i}`, leads: 10 - i, paying: 1 }));
  const chart = chartData(many, 8);
  expect(chart).toHaveLength(9);
  expect(chart[8]).toEqual({ label: 'Other (2)', leads: 3, paying: 2 });
  const b = bookingChannelRows(NOW.bookingChannels);
  expect(b.totals).toEqual({ bookings: 10, revenue: 15000 });
  expect(b.rows.map((r) => [r.share, r.bar])).toEqual([
    ['80%', 1],
    ['20%', 0.25],
  ]);
  expect(pct(1, 0)).toBe('—');
});

test('fetchLeadSources sends the range and fills in missing lists', async () => {
  mockFetch.mockResolvedValue({ sources: [{ source: 'ad', leads: 1 }] });
  const d = await fetchLeadSources({ from: '2026-11-01', to: '2026-11-30' });
  expect(mockFetch).toHaveBeenCalledWith('/leads/sources', { query: { from: '2026-11-01', to: '2026-11-30' } });
  expect(d.lostReasons).toEqual([]);
  expect(d.bookingChannels).toEqual([]);
});

/* --------------------------------------------------------------------- page */

test('the page loads the URL range, then the period before, and shows the cards and tables', async () => {
  go('/admin/lead-sources?period=custom&from=2026-11-01&to=2026-11-30');
  mockFetch.mockImplementation(async (_p, { query }) => (query.from === '2026-11-01' ? NOW : BEFORE));
  render(<LeadSourcesPage />);
  const table = await screen.findByRole('table', { name: 'Leads by source' });
  expect(within(table).getByText('Ad')).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/leads/sources', { query: { from: '2026-11-01', to: '2026-11-30' } });
  await waitFor(() => expect(mockFetch).toHaveBeenCalledWith('/leads/sources', { query: { from: '2026-10-02', to: '2026-10-31' } }));
  const totals = screen.getByRole('region', { name: 'Totals' });
  expect(within(totals).getByText('40')).toBeInTheDocument();
  expect(await within(totals).findAllByText('+100%', { exact: false })).toHaveLength(2);
  expect(screen.getByRole('heading', { name: 'Why leads were lost' })).toBeInTheDocument();
  expect(screen.getByText('Too expensive')).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'Paid bookings by channel' })).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'Leads by channel' })).toBeInTheDocument();
  expect(screen.getByText('Custom dates · 1 Nov – 30 Nov')).toBeInTheDocument();
});

test('a failed load says so with Try again', async () => {
  mockFetch.mockRejectedValue(new Error('Your role does not have access to this.'));
  render(<LeadSourcesPage />);
  expect(await screen.findByText('Your role does not have access to this.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
});
