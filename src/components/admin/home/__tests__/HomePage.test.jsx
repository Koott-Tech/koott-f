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

const mockApi = { getMetrics: jest.fn(), getClientSummary: jest.fn() };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: {
    getMetrics: (...a) => mockApi.getMetrics(...a),
    getClientSummary: (...a) => mockApi.getClientSummary(...a),
    getRecordHistory: async () => [],
  },
}));

const mockStaff = { fetch: jest.fn(), leads: jest.fn(), tasks: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockStaff.fetch(...a),
  leadsApi: { list: (...a) => mockStaff.leads(...a) },
  tasksApi: { list: (...a) => mockStaff.tasks(...a) },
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

import HomePage from '../HomePage';
import { clearMetricsCache } from '../useMetrics';
import { istYmd, periodRange } from '../homeFormat';
import { NavCountsContext } from '../../../../lib/admin/useNavCounts';
import { clearClientSummaryCache } from '../../clients/useClientSummary';

const today = istYmd();
const session = (id, extra) => ({
  id,
  client_id: `c-${id}`,
  client: { id: `c-${id}`, first_name: 'Asha', last_name: 'Menon' },
  psychologist: { first_name: 'Ravi', last_name: 'Rao' },
  status: 'booked',
  scheduled_date: today,
  scheduled_time: '23:59:00',
  ...extra,
});
const metrics = (range) => ({
  success: true,
  data: {
    period: { ...range, days: 30 },
    previous: { from: '2026-10-09', to: '2026-11-07', days: 30 },
    kpis: {
      current: { bookings: 120, completed: 90, noShows: 4, cancelled: 6, revenue: 245000, newClients: 30, newLeads: 40 },
      previous: { bookings: 100, completed: 90, noShows: 8, cancelled: 3, revenue: 200000, newClients: 25, newLeads: 40 },
    },
    funnel: { leads: 40, booked: 50, completed: 25, bookedAgain: 10 },
    utilisation: [
      { therapistId: 'p1', name: 'Ravi Rao', bookedHours: 30, openHours: 40, rate: 0.75 },
      { therapistId: 'p2', name: 'Meera Iyer', bookedHours: 0, openHours: 0, rate: null },
    ],
  },
});

const go = (url) => window.history.replaceState(null, '', url);
const renderHome = (counts = { rescheduleRequests: 2 }) =>
  render(
    <NavCountsContext.Provider value={{ counts, refresh: () => {} }}>
      <HomePage />
    </NavCountsContext.Provider>,
  );

beforeEach(() => {
  go('/admin');
  clearMetricsCache();
  clearClientSummaryCache();
  mockApi.getMetrics.mockReset().mockImplementation(async (range) => metrics(range));
  mockApi.getClientSummary.mockReset().mockResolvedValue(null);
  mockStaff.fetch.mockReset().mockImplementation(async (path, { query }) => {
    if (query.status === 'pending') {
      return { sessions: [session('s-late', { scheduled_date: '2026-11-30', scheduled_time: '10:00:00' })], pagination: { total: 7 } };
    }
    return { sessions: [session('s1'), session('s-tomorrow', { scheduled_date: '2099-01-01' })], pagination: { total: 2 } };
  });
  mockStaff.leads.mockReset().mockResolvedValue({
    leads: [
      { id: 'l1', name: 'Priya', stage: 'new', source: 'instagram', waitingTooLong: true },
      { id: 'l2', name: 'Won lead', stage: 'won' },
    ],
  });
  mockStaff.tasks.mockReset().mockResolvedValue({
    tasks: [{ id: 't1', title: 'Call back Priya', deadline: '2026-12-01T10:00:00Z', assignee: { name: 'Hari' } }],
  });
});

test('the queue: sessions today, needs marking, leads, requests and overdue tasks, each actionable', async () => {
  renderHome();
  expect(screen.getByRole('heading', { name: 'Home', level: 1 })).toBeInTheDocument();

  const sessions = await screen.findByRole('region', { name: /Sessions today/ });
  await within(sessions).findByText('Ravi Rao');
  // Only today's session (the backend's date filter is kept as Operations had it).
  expect(within(sessions).getAllByRole('link', { name: /Open the booking/ })).toHaveLength(1);
  expect(within(sessions).getByRole('link', { name: /Open the booking/ })).toHaveAttribute('href', '/admin/bookings?booking=s1');
  expect(within(sessions).getByRole('button', { name: 'Open client Asha Menon' })).toBeInTheDocument();
  expect(mockStaff.fetch).toHaveBeenCalledWith('/admin/sessions/all', { query: { date: today, limit: 100, page: 1 } });

  const marking = screen.getByRole('region', { name: /Needs marking/ });
  expect(await within(marking).findByText('7')).toBeInTheDocument();
  expect(within(marking).getByRole('link', { name: /Open the booking/ })).toHaveAttribute('href', '/admin/bookings?booking=s-late');
  expect(within(marking).getByRole('link', { name: /All/ })).toHaveAttribute('href', '/admin/bookings?status=pending');
  expect(mockStaff.fetch).toHaveBeenCalledWith('/admin/sessions/all', { query: { status: 'pending', limit: 5, page: 1 } });

  const leads = screen.getByRole('region', { name: /Leads to call/ });
  const lead = await within(leads).findByRole('link', { name: /Priya/ });
  expect(lead).toHaveAttribute('href', '/admin/leads?open=l1');
  expect(within(leads).queryByText('Won lead')).not.toBeInTheDocument();
  expect(within(leads).getByText('Waiting 2h+')).toBeInTheDocument();

  const requests = screen.getByRole('region', { name: 'Requests' });
  const reschedules = within(requests).getByRole('link', { name: /Reschedule requests/ });
  expect(reschedules).toHaveAttribute('href', '/admin/rescheduling');
  expect(within(reschedules).getByText('2')).toBeInTheDocument();

  const tasks = screen.getByRole('region', { name: /Overdue tasks/ });
  expect(await within(tasks).findByRole('link', { name: /Call back Priya/ })).toHaveAttribute('href', '/admin/tasks?task=t1');
});

test('a client name opens the client drawer on Home (?client=)', async () => {
  renderHome();
  const sessions = await screen.findByRole('region', { name: /Sessions today/ });
  fireEvent.click(await within(sessions).findByRole('button', { name: 'Open client Asha Menon' }));
  expect(new URLSearchParams(window.location.search).get('client')).toBe('c-s1');
  await waitFor(() => expect(mockApi.getClientSummary).toHaveBeenCalledWith('c-s1'));
});

test('requests without shell counts still link to Rescheduling', async () => {
  render(<HomePage />);
  const requests = screen.getByRole('region', { name: 'Requests' });
  expect(within(requests).getByRole('link', { name: /Reschedule requests/ })).toHaveAttribute('href', '/admin/rescheduling');
  expect(within(requests).getByText('Open Rescheduling to see them')).toBeInTheDocument();
  await screen.findByRole('link', { name: /Call back Priya/ });
});

test('the numbers: KPIs with change, the funnel and utilisation for the last 30 days', async () => {
  renderHome();
  const numbers = screen.getByRole('region', { name: 'Numbers' });
  expect(await within(numbers).findByText('₹2,45,000')).toBeInTheDocument();
  expect(mockApi.getMetrics).toHaveBeenCalledTimes(1);
  expect(mockApi.getMetrics).toHaveBeenCalledWith(periodRange('30d', today));

  expect(within(numbers).getByText('Revenue')).toBeInTheDocument();
  expect(within(numbers).getByText('+22.5%')).toBeInTheDocument();
  expect(within(numbers).getAllByText('vs 9 Oct – 7 Nov').length).toBeGreaterThan(0);

  const details = screen.getByRole('region', { name: 'Funnel and utilisation' });
  const funnel = within(details).getByRole('region', { name: 'Lead → repeat' });
  expect(within(funnel).getByText('Booked again')).toBeInTheDocument();
  expect(within(funnel).getByText('40% of completed a session')).toBeInTheDocument();
  expect(within(funnel).getByText(/can still grow/)).toBeInTheDocument();

  const util = within(details).getByRole('region', { name: 'Therapist utilisation' });
  expect(within(util).getByRole('meter', { name: 'Ravi Rao' })).toHaveAttribute('aria-valuenow', '75');
  expect(within(util).getByText('75%')).toBeInTheDocument();
  expect(within(util).getByText('Meera Iyer')).toBeInTheDocument();
  expect(within(util).getByText('—')).toBeInTheDocument();
});

test('the period picker writes ?period= and reuses a period it already loaded', async () => {
  renderHome();
  const numbers = screen.getByRole('region', { name: 'Numbers' });
  await within(numbers).findByText('₹2,45,000');

  fireEvent.click(screen.getByRole('radio', { name: '7 days' }));
  expect(new URLSearchParams(window.location.search).get('period')).toBe('7d');
  await waitFor(() => expect(mockApi.getMetrics).toHaveBeenLastCalledWith(periodRange('7d', today)));
  await within(numbers).findByText('₹2,45,000');

  fireEvent.click(screen.getByRole('radio', { name: '30 days' }));
  expect(window.location.search).toBe('');
  await within(numbers).findByText('₹2,45,000');
  expect(mockApi.getMetrics).toHaveBeenCalledTimes(2);
});

test('?period=month in the URL loads this month', async () => {
  go('/admin?period=month');
  renderHome();
  await waitFor(() => expect(mockApi.getMetrics).toHaveBeenCalledWith(periodRange('month', today)));
  expect(screen.getByRole('radio', { name: 'This month' })).toBeChecked();
});

test('when the numbers fail, Try again asks once more', async () => {
  mockApi.getMetrics.mockReset().mockRejectedValueOnce(new Error('Too many requests')).mockImplementation(async (r) => metrics(r));
  renderHome();
  const numbers = screen.getByRole('region', { name: 'Numbers' });
  expect(await within(numbers).findByText(/The numbers didn’t load. Too many requests/)).toBeInTheDocument();
  fireEvent.click(within(numbers).getByRole('button', { name: 'Try again' }));
  expect(await within(numbers).findByText('₹2,45,000')).toBeInTheDocument();
  expect(mockApi.getMetrics).toHaveBeenCalledTimes(2);
});

test('the KPIs come first, as one row above the day’s queue', async () => {
  renderHome();
  const numbers = screen.getByRole('region', { name: 'Numbers' });
  await within(numbers).findByText('₹2,45,000');
  expect(within(numbers).getAllByRole('term').map((el) => el.textContent)).toEqual([
    'Bookings',
    'Completed',
    'Revenue',
    'New clients',
    'New leads',
    'No-shows',
    'Cancelled',
  ]);
  const sessions = screen.getByRole('region', { name: /Sessions today/ });
  expect(numbers.compareDocumentPosition(sessions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
