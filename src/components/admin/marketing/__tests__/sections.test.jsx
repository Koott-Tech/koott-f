/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

// SitePageEditor pulls in the whole public site; Edit pages only opens it.
jest.mock('../../../staff/SitePageEditor', () => function SitePageEditor({ pageId }) {
  return <p>Content editor for {pageId}</p>;
});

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
import { OPS_SAMPLES, SAMPLES } from '../__fixtures__/sampleReports';
import BookingsPage from '../BookingsPage';
import EditPagesPage from '../EditPagesPage';
import LiveFeedPage from '../LiveFeedPage';
import RealTimePage, { perMinute, REALTIME_REFRESH_MS } from '../RealTimePage';
import ReportPage from '../ReportPage';
import { REPORTS } from '../reports';
import ReportsPage from '../ReportsPage';
import { LIVE_POLL_MS } from '../useLivePulse';

const Q = 'range=last30&compare=previous&env=production';
const LIVE = {
  activeNow: 2,
  events: [
    { id: 9, name: 'booking_completed', at: '2026-12-08T10:00:00Z', value: 1800, region: 'India', device: 'mobile' },
    { id: 8, name: 'contact_clicked', at: '2026-12-08T09:59:00Z', method: 'phone' },
  ],
};

function answer(path, opts) {
  const [name, query = ''] = path.split('?');
  const qs = new URLSearchParams(query);
  if (name === 'meta') return { success: true, data: { today: '2026-12-08', environments: { production: 10 } } };
  if (name === 'live') return { success: true, data: qs.get('after') ? { activeNow: 2, events: [] } : LIVE };
  if (name === 'saved') {
    if (opts?.method === 'POST') return { success: true, data: { report: { id: 'r2', ...opts.body } } };
    return { success: true, data: SAMPLES.saved };
  }
  if (name === 'report/journeys' && qs.get('session')) {
    return {
      success: true,
      data: {
        session: {
          id: qs.get('session'),
          channel: 'paid_social',
          device: 'mobile',
          rows: [
            { at: '2026-09-23T04:12:00Z', event: 'page_view', path: '/therapists' },
            { at: '2026-09-23T04:14:00Z', event: 'booking_started', step: 'Started booking' },
          ],
        },
      },
    };
  }
  if (name.startsWith('report/')) return { success: true, data: SAMPLES[name.slice(7)] };
  if (name === 'ops/overview') {
    const team = /^team:/.test(qs.get('scope') || '');
    return { success: true, data: { ...OPS_SAMPLES['ops/overview'], comparison: team ? OPS_SAMPLES['ops/comparison:team'] : OPS_SAMPLES['ops/comparison'] } };
  }
  if (OPS_SAMPLES[name]) return { success: true, data: OPS_SAMPLES[name] };
  throw new Error(`unexpected ${path}`);
}
const calls = (name) => mockRequest.mock.calls.map((c) => c[0]).filter((p) => p.split('?')[0] === name);

let visibility = 'visible';
beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});

beforeEach(() => {
  clearCachedLoad();
  sessionStorage.clear();
  visibility = 'visible';
  window.history.replaceState(null, '', '/marketing/reports');
  mockRequest.mockReset();
  mockRequest.mockImplementation(async (path, opts) => answer(path, opts));
});
afterEach(() => {
  jest.useRealTimers();
});

describe('Reports list', () => {
  test('every report, by group, links to its page and carries the range in the URL', () => {
    window.history.replaceState(null, '', `/marketing/reports?range=last7&compare=previous&env=production`);
    render(<ReportsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    for (const g of ['Traffic', 'Behavior', 'Blog', 'Marketing', 'Bookings', 'Visitors', 'Technical', 'Custom']) {
      expect(screen.getByRole('heading', { level: 2, name: g })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: /Booking Funnel/ })).toHaveAttribute('href', '/marketing/reports/booking-funnel?range=last7&compare=previous&env=production');
    expect(screen.getByRole('link', { name: /Real-Time Activity/ })).toHaveAttribute('href', '/marketing/real-time?range=last7&compare=previous&env=production');
    expect(screen.getAllByRole('link')).toHaveLength(REPORTS.length);
    expect(mockRequest).not.toHaveBeenCalled();
  });
});

describe('One report', () => {
  const drawn = REPORTS.map((r) => r.k).filter((k) => k !== 'realtime');

  test.each(drawn)('%s draws from its answer', async (name) => {
    window.history.replaceState(null, '', `/marketing/reports/${name}`);
    render(<ReportPage name={name} />);
    const title = REPORTS.find((r) => r.k === name).t;
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    await waitFor(() => expect(calls(`report/${name}`)).toHaveLength(1));
    expect(calls(`report/${name}`)[0]).toMatch(/^report\/[a-z-]+\?from=2026-11-09&to=2026-12-08&compare=previous&env=production/);
    expect(await screen.findByRole('table', { name: title })).toBeInTheDocument();
    expect(screen.queryByText('Couldn’t show this report')).toBeNull();
    expect(screen.getByRole('link', { name: 'All reports' })).toHaveAttribute('href', `/marketing/reports?${Q}`);
  });

  test('options and the measure change the request and the chart; the table sorts and exports', async () => {
    window.history.replaceState(null, '', '/marketing/reports/traffic-over-time');
    render(<ReportPage name="traffic-over-time" />);
    const table = await screen.findByRole('table', { name: 'Traffic over Time' });
    expect(calls('report/traffic-over-time')[0]).toContain('&grain=day');
    // Summary first, then the rows.
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Summary');

    fireEvent.change(screen.getByRole('combobox', { name: 'Group by' }), { target: { value: 'week' } });
    await waitFor(() => expect(calls('report/traffic-over-time').at(-1)).toContain('&grain=week'));

    fireEvent.change(screen.getByRole('combobox', { name: 'Measure' }), { target: { value: 'visitors' } });
    expect(screen.getByRole('img', { name: /Unique visitors over time/ })).toBeInTheDocument();

    const header = within(table).getByRole('button', { name: 'Page views' });
    header.focus();
    fireEvent.click(header);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'descending');
    fireEvent.click(header);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    // Same button: sorting doesn't throw the focus away.
    expect(header).toHaveFocus();

    URL.createObjectURL = jest.fn(() => 'blob:csv');
    URL.revokeObjectURL = jest.fn();
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  test('Traffic by Location shows countries, and nothing about a city', async () => {
    render(<ReportPage name="location" />);
    const table = await screen.findByRole('table', { name: 'Traffic by Location' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Country', 'Page views', 'Site sessions', 'Unique visitors']);
    expect(within(table).getByText('United Arab Emirates')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/city/i);
  });

  test('definitions open in a drawer', async () => {
    render(<ReportPage name="booking-funnel" />);
    await screen.findByRole('table', { name: 'Booking Funnel' });
    fireEvent.click(screen.getByRole('button', { name: 'View report definitions' }));
    const dialog = await screen.findByRole('dialog', { name: 'Report definitions' });
    expect(within(dialog).getAllByRole('term').length).toBeGreaterThan(0);
  });

  test('Visitor Journeys: a row opens the session timeline', async () => {
    render(<ReportPage name="journeys" />);
    const table = await screen.findByRole('table', { name: 'Visitor Journeys' });
    fireEvent.click(within(table).getByText('c0ffee00'));
    const dialog = await screen.findByRole('dialog', { name: 'Session c0ffee00' });
    expect(await within(dialog).findByText('Started booking')).toBeInTheDocument();
    expect(calls('report/journeys').some((p) => p.includes('session=c0ffee00-1111'))).toBe(true);
  });

  test('custom report: pick dimensions, open and save a question', async () => {
    render(<ReportPage name="custom" />);
    await screen.findByRole('table', { name: 'Custom Report' });
    expect(calls('report/custom')[0]).toContain('&dims=page_group&events=');
    fireEvent.click(within(screen.getByRole('group', { name: 'Group by' })).getByRole('button', { name: 'Device' }));
    await waitFor(() => expect(calls('report/custom').at(-1)).toContain('&dims=page_group,device_class'));

    const saved = await screen.findByRole('option', { name: 'Mobile listing traffic' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Open a saved report' }), { target: { value: saved.value } });
    await waitFor(() => expect(calls('report/custom').at(-1)).toContain('&events=page_view'));

    fireEvent.change(screen.getByRole('textbox', { name: 'Report name' }), { target: { value: 'Phones' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved “Phones”.')).toBeInTheDocument();
    const post = mockRequest.mock.calls.find((c) => c[0] === 'saved' && c[1]?.method === 'POST');
    expect(post[1].body).toEqual({ name: 'Phones', config: { dims: ['page_group', 'device_class'], events: ['page_view'] } });
  });

  test('an unknown report is a kit "not found" state, with no request', () => {
    render(<ReportPage name="nope" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Report not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All reports' })).toHaveAttribute('href', '/marketing/reports');
    expect(mockRequest).not.toHaveBeenCalled();
  });
});

describe('Real-time', () => {
  test('active now from /live, the window report, per-minute chart, pages and sources', async () => {
    window.history.replaceState(null, '', '/marketing/real-time');
    render(<RealTimePage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Real-time' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Date range' })).toBeNull();
    expect(await screen.findByText('2 live visitors in the last 5 minutes')).toBeInTheDocument();
    expect(calls('report/realtime')[0]).toContain('&minutes=15');
    expect(await screen.findByRole('table', { name: 'Sessions right now' })).toHaveTextContent('Chose a date and time');
    expect(screen.getByRole('list', { name: 'Where they came from' })).toHaveTextContent('paid_social');
    expect(screen.getByRole('img', { name: /Active sessions per minute/ })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Window' }), { target: { value: '60' } });
    await waitFor(() => expect(calls('report/realtime').at(-1)).toContain('&minutes=60'));
  });

  test('refreshes every 20 s only while the tab is visible', async () => {
    jest.useFakeTimers();
    window.history.replaceState(null, '', '/marketing/real-time');
    render(<RealTimePage />);
    await act(async () => {});
    await act(async () => {});
    await act(async () => {});
    expect(calls('report/realtime')).toHaveLength(1);
    await act(async () => { jest.advanceTimersByTime(REALTIME_REFRESH_MS); });
    expect(calls('report/realtime')).toHaveLength(2);

    visibility = 'hidden';
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    const live = calls('live').length;
    await act(async () => { jest.advanceTimersByTime(REALTIME_REFRESH_MS * 5); });
    expect(calls('report/realtime')).toHaveLength(2);
    expect(calls('live')).toHaveLength(live);
  });

  test('perMinute counts a session in every minute it was active', () => {
    const rows = [
      { startedAt: '2026-09-23T05:50:10Z', lastAt: '2026-09-23T05:52:40Z' },
      { startedAt: '2026-09-23T05:30:00Z', lastAt: '2026-09-23T05:54:59Z' },
    ];
    const out = perMinute(rows, 5, '2026-09-23T05:55:00Z');
    // 05:51 … 05:55; the minute that has only just begun has nobody yet.
    expect(out.map((m) => m.value)).toEqual([2, 2, 1, 1, 0]);
  });
});

describe('Live feed', () => {
  test('lists events politely, and Pause stops asking', async () => {
    jest.useFakeTimers();
    window.history.replaceState(null, '', '/marketing/live');
    render(<LiveFeedPage />);
    await act(async () => {});
    await act(async () => {});
    await act(async () => {});
    const list = screen.getByRole('list', { name: 'Live activity' });
    expect(list).toHaveAttribute('aria-live', 'polite');
    expect(within(list).getByText('New paid booking · ₹1,800.')).toBeInTheDocument();
    expect(within(list).getByText('A visitor tapped call.')).toBeInTheDocument();
    expect(screen.getByText('2 live visitors')).toBeInTheDocument();
    expect(calls('live')).toEqual(['live?env=production']);

    await act(async () => { jest.advanceTimersByTime(LIVE_POLL_MS); });
    expect(calls('live')).toEqual(['live?env=production', 'live?env=production&after=9']);

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveAttribute('aria-pressed', 'true');
    await act(async () => { jest.advanceTimersByTime(LIVE_POLL_MS * 5); });
    expect(calls('live')).toHaveLength(2);
    expect(screen.getByText('New paid booking · ₹1,800.')).toBeInTheDocument();
  });
});

describe('Bookings & slots', () => {
  test('teams, therapists and the overview for the dates; drill into a team', async () => {
    window.history.replaceState(null, '', '/marketing/bookings?range=last7&compare=previous&env=production');
    render(<BookingsPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Bookings & slots' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Comparison' })).toBeNull();
    expect(await screen.findByText('At a glance')).toBeInTheDocument();
    expect(calls('ops/teams')).toEqual(['ops/teams']);
    expect(calls('ops/therapists')).toEqual(['ops/therapists?scope=all']);
    expect(calls('ops/overview')).toEqual(['ops/overview?from=2026-12-02&to=2026-12-08&scope=all']);
    expect(screen.getByText('Peak booking hour').closest('div')).toHaveTextContent('2 PM–4 PM');
    expect(screen.getByRole('img', { name: /Bookings made by time of day/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Slot opening history' })).toBeInTheDocument();

    const teams = screen.getByRole('table', { name: 'Teams' });
    fireEvent.click(within(teams).getByRole('button', { name: 'View more: Group A' }));
    await waitFor(() => expect(calls('ops/overview').at(-1)).toBe('ops/overview?from=2026-12-02&to=2026-12-08&scope=team%3At1'));
    expect(calls('ops/therapists').at(-1)).toBe('ops/therapists?scope=team%3At1');
    expect(await screen.findByRole('table', { name: 'Therapists' })).toHaveTextContent('Rahul K');
    expect(screen.getByRole('navigation', { name: 'Report level' })).toHaveTextContent('All of Koott');
  });

  test('works when the analytics tables are not set up (ops reads bookings)', async () => {
    mockRequest.mockImplementation(async (path, opts) => {
      if (path === 'meta') throw Object.assign(new Error('Run migration 0011 first.'), { notReady: true });
      return answer(path, opts);
    });
    render(<BookingsPage />);
    expect(await screen.findByText('At a glance')).toBeInTheDocument();
    expect(screen.queryByText('Almost there')).toBeNull();
  });
});

describe('Edit pages', () => {
  const PAGES = {
    summary: { total: 2, good: 1, needsAttention: 1, critical: 0, missingTitle: 1, noindex: 0 },
    pages: [
      { key: 'site_home', name: 'Home', path: '/', pageType: 'static', seoStatus: 'good', seoScore: 92, indexable: true, seo: { title: 'Koott', description: 'Therapy' } },
      { key: 'site_about', name: 'About', path: '/about-us', pageType: 'static', seoStatus: 'needs_attention', seoScore: 61, indexable: true, seo: {} },
    ],
  };
  const PAGE = {
    key: 'site_about', name: 'About', path: '/about-us', seo: { title: '', description: '' },
    analysis: { status: 'needs_attention', score: 61, checks: [{ key: 'title', status: 'fail', message: 'Add an SEO title.' }] },
  };
  let fetchMock;
  beforeEach(() => {
    fetchMock = jest.fn(async (url, init = {}) => {
      const path = String(url).replace(/^.*\/pages/, '');
      let data;
      if (path === '') data = PAGES;
      else if (path === '/site_about' && (init.method || 'GET') === 'GET') data = PAGE;
      else if (path === '/site_about/seo') data = { ok: true };
      else if (path === '/score') data = PAGE.analysis;
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    });
    global.fetch = fetchMock;
  });

  test('lists the pages with their SEO, filters them, and opens the SEO editor', async () => {
    render(<EditPagesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Edit pages' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Site pages' });
    expect(await within(table).findByText('Home')).toBeInTheDocument();
    expect(within(table).getByText('Needs attention')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Needs work' }));
    expect(within(table).queryByText('Home')).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search pages' }), { target: { value: 'zzz' } });
    expect(await screen.findByText('No pages match this search.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search pages' }), { target: { value: '' } });

    fireEvent.click(await screen.findByRole('button', { name: 'Edit SEO: About' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'About' })).toBeInTheDocument();
    expect(screen.getByText('Add an SEO title.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: /SEO title/ }), { target: { value: 'About Koott' } });
    expect(screen.getAllByText('About Koott').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Save SEO settings' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u, i]) => String(u).endsWith('/pages/site_about/seo') && i.method === 'PATCH')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'All pages' }));
    expect(await screen.findByRole('table', { name: 'Site pages' })).toBeInTheDocument();
  });

  test('Content opens the page editor', async () => {
    render(<EditPagesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit content: Home' }));
    expect(screen.getByText('Content editor for home')).toBeInTheDocument();
  });
});
