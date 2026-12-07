/** @jest-environment jsdom */
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// recharts can't measure in jsdom: it draws nothing and says so.
const warn = console.warn;
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation((...a) => (/width\(0\) and height\(0\)/.test(String(a[0])) ? undefined : warn(...a)));
});

const mockRequest = jest.fn();
jest.mock('../marketingApi', () => ({ marketingRequest: (...a) => mockRequest(...a) }));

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
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  };
});

import { clearCachedLoad } from '../../kit';
import HighlightsPage from '../HighlightsPage';
import TrafficPage from '../TrafficPage';
import useLivePulse, { LIVE_POLL_MS } from '../useLivePulse';

const STAT = (value) => ({ value, prev: value - 20, spark: [1, 3, 2, 4, value], today: 2, yesterday: 1 });
const HIGHLIGHTS = {
  keyStats: {
    sessions: STAT(120), contactClicks: STAT(28), totalSales: STAT(45000), totalOrders: STAT(30),
    uniqueVisitors: STAT(90), bookings: STAT(27), postViews: STAT(64),
  },
  sales: { topSelling: [{ name: 'Single session', itemsSold: 12, revenue: 24000, prevRevenue: 20000 }], bySource: [{ label: 'Instagram', revenue: 30000, prev: 20000 }] },
  visitors: {
    sessionsOverTime: [{ day: '2026-12-07', sessions: 40 }, { day: '2026-12-08', sessions: 80 }],
    topSources: [{ label: 'Google', sessions: 70, prev: 50 }],
    countries: [{ country: 'India', sessions: 110 }],
  },
  engagement: {
    topPages: [{ path: '/online-child-psychologist', sessions: 60, prev: 40 }],
    stats: { current: { pagesPerSession: 2.1, avgDuration: 95, bounceRate: 0.4 }, previous: { pagesPerSession: 1.9, avgDuration: 80, bounceRate: 0.45 } },
    buttons: [{ element: 'card_book_now', path: '/therapists', clicks: 14 }],
  },
  marketing: { search: { configured: false }, meta: { sending: false, prepared: 3, held: 1, sent: 0, holdReason: 'Not set up', pixelConfigured: false } },
  blog: {
    posts: [{ path: '/blog/sleep', title: 'Helping your child sleep', views: 50, prevViews: 40, clicks: 5, avgReadSeconds: 130, publishedAt: '2026-11-01T00:00:00Z' }],
    heatmap: Array.from({ length: 7 }, (_, d) => Array.from({ length: 12 }, (__, s) => (d === 2 && s === 10 ? 12 : 0))),
  },
};
const TRAFFIC = {
  sessions: 120, prevSessions: 100, visitors: 90, prevVisitors: 100,
  sessionsOverTime: [{ day: '2026-12-07', sessions: 40, previous: 30 }, { day: '2026-12-08', sessions: 80, previous: 70 }],
  sources: [{ label: 'Google', sessions: 70, prev: 50 }, { label: 'Direct', sessions: 50, prev: 50 }],
  avgByDay: Array.from({ length: 7 }, (_, i) => ({ dow: i, avg: i + 0.5 })),
  newVsReturning: { total: 90, new: 60, returning: 30 },
  devices: [{ device: 'mobile', sessions: 80 }, { device: 'desktop', sessions: 35 }, { device: 'tablet', sessions: 5 }],
  countries: ['India', 'United States', 'United Kingdom', 'Singapore', 'Canada', 'Australia', 'Germany'].map((country, i) => ({ country, sessions: 70 - i * 10 })),
  insights: [{ kind: 'drop', path: '/blog/old-post', before: 40, now: 10 }, { kind: 'rise', path: '/therapists', before: 10, now: 30 }],
};

function answer(path) {
  const name = path.split('?')[0];
  if (name === 'meta') return { success: true, data: { today: '2026-12-08', environments: { production: 10 } } };
  if (name === 'highlights') return { success: true, data: HIGHLIGHTS };
  if (name === 'traffic') return { success: true, data: TRAFFIC };
  if (name === 'live') return { success: true, data: { activeNow: 3, events: [{ id: 7, name: 'booking_started', at: '2026-12-08T10:00:00Z' }] } };
  throw new Error(`unexpected ${path}`);
}
const calls = (name) => mockRequest.mock.calls.map((c) => c[0]).filter((p) => p.split('?')[0] === name);

beforeEach(() => {
  clearCachedLoad();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/marketing');
  mockRequest.mockReset();
  mockRequest.mockImplementation(async (path) => answer(path));
});

describe('Highlights', () => {
  test('loads meta, then highlights for the URL range, and draws the cards', async () => {
    render(<HighlightsPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Highlights' })).toBeInTheDocument();
    expect(await screen.findByText('Key stats')).toBeInTheDocument();
    expect(calls('meta')).toEqual(['meta']);
    expect(calls('highlights')).toEqual(['highlights?from=2026-11-09&to=2026-12-08&compare=previous&env=production']);
    expect(window.location.search).toBe('?range=last30&compare=previous&env=production');

    expect(screen.getByText('Site sessions').closest('div')).toHaveTextContent('120');
    expect(within(screen.getByRole('list', { name: 'Sales by source and category' })).getByText('Instagram')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Top traffic sources' })).getByText('Google')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Blog posts by publish date' })).toHaveTextContent('Helping your child sleep');
    expect(screen.getByRole('img', { name: /Post views by time of day: busiest Tue 8 PM, 12 views/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Sessions over time, 7 Dec to 8 Dec 2026|Sessions over time, 7 Dec to 8 Dec/ })).toBeInTheDocument();

    // Live card: polled once on load.
    expect(await screen.findByText('3 live visitors')).toBeInTheDocument();
    expect(screen.getByText('A visitor started a booking.')).toBeInTheDocument();
    expect(calls('live')).toEqual(['live?env=production']);
  });

  test('links carry the range: Traffic, the reports (old dashboard) and the live feed', async () => {
    render(<HighlightsPage />);
    await screen.findByText('Key stats');
    const q = 'range=last30&compare=previous&env=production';
    expect(screen.getByRole('link', { name: 'Go to Traffic' })).toHaveAttribute('href', `/marketing/traffic?${q}`);
    const reports = screen.getAllByRole('link', { name: 'View report' }).map((a) => a.getAttribute('href'));
    expect(reports).toContain(`/marketing/sections?section=report%3Atraffic-sources&${q}`);
    expect(screen.getByRole('link', { name: 'View real-time activity' })).toHaveAttribute('href', `/marketing/sections?section=live&${q}`);
    expect(screen.getByRole('link', { name: 'Reports & more' })).toHaveAttribute('href', `/marketing/sections?${q}`);
  });

  test('changing the range writes the URL and asks again', async () => {
    render(<HighlightsPage />);
    await screen.findByText('Key stats');
    fireEvent.change(screen.getByRole('combobox', { name: 'Date range' }), { target: { value: 'last7' } });
    await waitFor(() => expect(calls('highlights')).toContain('highlights?from=2026-12-02&to=2026-12-08&compare=previous&env=production'));
    expect(window.location.search).toBe('?range=last7&compare=previous&env=production');
    expect(screen.getByRole('link', { name: 'Go to Traffic' })).toHaveAttribute('href', '/marketing/traffic?range=last7&compare=previous&env=production');
    expect(calls('meta')).toHaveLength(1);
  });

  test('NOT_MIGRATED: "Almost there"', async () => {
    mockRequest.mockImplementation(async (path) => {
      if (path === 'meta') throw Object.assign(new Error('Run migration 0031 first.'), { notReady: true });
      return answer(path);
    });
    render(<HighlightsPage />);
    expect(await screen.findByText('Almost there')).toBeInTheDocument();
    expect(screen.getByText('Run migration 0031 first.')).toBeInTheDocument();
    expect(calls('highlights')).toEqual([]);
    expect(calls('live')).toEqual([]);
  });
});

describe('Traffic', () => {
  test('draws the stats, sources, devices, countries and insights', async () => {
    window.history.replaceState(null, '', '/marketing/traffic?range=last7&compare=year&env=production');
    render(<TrafficPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Traffic' })).toBeInTheDocument();
    await screen.findByText('Sessions by device');
    expect(calls('traffic')).toEqual(['traffic?from=2026-12-02&to=2026-12-08&compare=year&env=production']);
    expect(calls('live')).toEqual([]);

    expect(screen.getAllByText('Site sessions')[0].closest('div')).toHaveTextContent('120');
    expect(within(screen.getByRole('list', { name: 'Sessions by source and category' })).getByText('Direct')).toBeInTheDocument();
    const devices = screen.getByRole('figure', { name: 'Sessions by device' });
    expect(devices).toHaveTextContent('Mobile');
    expect(devices).toHaveTextContent('67% · 80');
    expect(screen.getByRole('img', { name: /Average sessions by day of the week: Sun 1, Mon 2/ })).toBeInTheDocument();

    const countries = screen.getByRole('list', { name: 'Countries' });
    expect(within(countries).getByText('India')).toBeInTheDocument();
    expect(within(countries).queryByText('Germany')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next countries' }));
    expect(within(screen.getByRole('list', { name: 'Countries' })).getByText('Germany')).toBeInTheDocument();

    expect(screen.getByText(/dropped significantly/)).toHaveTextContent('/blog/old-post');
    fireEvent.click(screen.getByRole('button', { name: 'Next insights' }));
    expect(screen.getByText(/grew significantly/)).toHaveTextContent('/therapists');
  });

  test('meta is asked once across analytics pages, and the range carries over', async () => {
    const first = render(<HighlightsPage />);
    await screen.findByText('Key stats');
    fireEvent.change(screen.getByRole('combobox', { name: 'Comparison' }), { target: { value: 'year' } });
    await waitFor(() => expect(window.location.search).toContain('compare=year'));
    first.unmount();

    // A sidebar link: no query.
    window.history.replaceState(null, '', '/marketing/traffic');
    render(<TrafficPage />);
    await screen.findByText('Sessions by device');
    expect(calls('meta')).toHaveLength(1);
    expect(calls('traffic')).toEqual(['traffic?from=2026-11-09&to=2026-12-08&compare=year&env=production']);
    expect(window.location.search).toBe('?range=last30&compare=year&env=production');
  });
});

describe('useLivePulse', () => {
  let visibility = 'visible';
  beforeAll(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  });
  afterEach(() => {
    jest.useRealTimers();
    visibility = 'visible';
  });

  test('polls every 10 s while visible, and stops while the tab is hidden', async () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => useLivePulse('production'));
    await act(async () => {});
    expect(calls('live')).toHaveLength(1);
    expect(result.current.activeNow).toBe(3);

    await act(async () => { jest.advanceTimersByTime(LIVE_POLL_MS); });
    expect(calls('live')).toHaveLength(2);
    expect(calls('live')[1]).toBe('live?env=production&after=7');

    visibility = 'hidden';
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await act(async () => { jest.advanceTimersByTime(LIVE_POLL_MS * 5); });
    expect(calls('live')).toHaveLength(2);

    visibility = 'visible';
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(calls('live')).toHaveLength(3);
  });
});
