/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
const mockAdmin = {
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
  getTherapistOptions: jest.fn(async () => ({ success: true, data: [{ id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@koott.in' }] })),
};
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
import { clearTherapistOptionsCache } from '../../bookings/useTherapistOptions';
import EventsPage from '../EventsPage';
import {
  apiParams,
  confirmTextOf,
  editBody,
  eventOptions,
  eventsFilterConfig,
  exportUrlFor,
  fetchRegistrationsPage,
  flattenEvents,
  registerBody,
  totalsOf,
  validateEdit,
  validateRegister,
  whatsappLink,
} from '../eventsData';

const R1 = { id: 'r1', event_slug: 'calm-kids', event_title: 'Calm kids', full_name: 'Asha Menon', email: 'asha@x.in', country_code: '+91', phone: '9876543210', whatsapp_e164: '+919876543210', session_join_url: 'https://meet/x', attendance_status: 'pending', created_at: '2026-12-01T05:00:00Z' };
const R2 = { id: 'r2', event_slug: 'calm-kids', event_title: 'Calm kids', full_name: 'Ravi Rao', email: 'ravi@x.in', attendance_status: 'attended', created_at: '2026-11-30T05:00:00Z' };
const OLD = { id: 'r9', full_name: 'Old Person', email: 'old@x.in', attendance_status: 'pending', created_at: '2026-01-01T05:00:00Z' };
const strip = ({ event_slug, event_title, ...r }) => r;
const EVENTS = [
  { event_slug: 'calm-kids', event_title: 'Calm kids', registrations: [strip(R1), strip(R2)] },
  { event_slug: 'teen-talk', event_title: 'Teen talk', registrations: [strip(OLD)] },
  { event_slug: 'empty-one', event_title: 'Empty one', registrations: [] },
];

const go = (url) => window.history.replaceState(null, '', url);
const calls = (method) => mockFetch.mock.calls.filter(([, o]) => (o?.method || 'GET') === method);

beforeEach(() => {
  go('/admin/events');
  clearCachedLoad();
  clearTherapistOptionsCache();
  mockFetch.mockReset();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockFetch.mockImplementation(async (path, { method = 'GET', query } = {}) => {
    if (method !== 'GET') return { registration: {} };
    if (query?.page) return { registrations: [{ ...R1 }, { ...R2 }], pagination: { page: 1, limit: 50, total: 2 } };
    return { events: EVENTS };
  });
});

/* ------------------------------------------------------------------ helpers */

test('apiParams, exportUrlFor and fetchRegistrationsPage send the filters and paging', async () => {
  expect(apiParams({ q: ' asha ', event: '', status: 'attended', other: 1 })).toEqual({ q: 'asha', status: 'attended' });
  expect(exportUrlFor({})).toBe('/admin/event-registrations');
  expect(exportUrlFor({ event: 'calm-kids', status: 'pending', q: 'a' })).toBe('/admin/event-registrations?q=a&event=calm-kids&status=pending');
  await expect(fetchRegistrationsPage({ page: 2, limit: 50, params: { event: 'calm-kids' } })).resolves.toEqual({ rows: [R1, R2], total: 2 });
  expect(mockFetch).toHaveBeenCalledWith('/admin/event-registrations', { query: { event: 'calm-kids', page: 2, limit: 50 } });
});

test('the grouped answer gives the event options with counts, totals and flat rows', () => {
  const options = eventOptions(EVENTS, [{ event_slug: 'gone', event_title: 'Gone' }]);
  expect(options.map((o) => [o.value, o.count, o.attended])).toEqual([
    ['calm-kids', 2, 1],
    ['teen-talk', 1, 0],
    ['empty-one', 0, 0],
    ['gone', null, null],
  ]);
  expect(eventsFilterConfig(options)[0].options[0]).toEqual({ value: 'calm-kids', label: 'Calm kids (2)' });
  expect(totalsOf(EVENTS)).toEqual({ events: 3, registrations: 3, attended: 1 });
  expect(flattenEvents(EVENTS).find((r) => r.id === 'r9')).toMatchObject({ event_slug: 'teen-talk', event_title: 'Teen talk' });
});

test('the forms: validation, the edit body (no blank phone), the therapist body', () => {
  expect(validateEdit({ full_name: 'A', email: 'x', phone: '12', event_slug: '' })).toEqual({
    full_name: 'Enter the full name.', email: 'Enter a valid email.', phone: 'Enter at least 6 digits, or leave it blank.', event_slug: 'Pick the event.',
  });
  const options = eventOptions(EVENTS);
  expect(editBody({ full_name: ' Asha ', email: 'a@x.in', country_code: '+91', phone: '', event_slug: 'teen-talk' }, options)).toEqual({
    full_name: 'Asha', email: 'a@x.in', country_code: '+91', event_slug: 'teen-talk', event_title: 'Teen talk',
  });
  const therapists = [{ value: 'p1', label: 'Ravi Rao', email: 'ravi@koott.in' }, { value: 'p2', label: 'No Mail', email: '' }];
  expect(registerBody({ event_slug: 'calm-kids', therapist_id: 'p1' }, options, therapists)).toEqual({
    event_slug: 'calm-kids', event_title: 'Calm kids', full_name: 'Ravi Rao', email: 'ravi@koott.in',
  });
  expect(validateRegister({ event_slug: 'calm-kids', therapist_id: 'p2' }, therapists).therapist_id).toBe('This therapist has no email on file.');
  expect(whatsappLink(R1)).toBe('https://wa.me/919876543210');
  expect(confirmTextOf({ full_name: '', email: 'a@x.in' })).toBe('a@x.in');
});

/* --------------------------------------------------------------------- page */

test('loads page 1 with the URL filters and shows the counts by event', async () => {
  go('/admin/events?event=calm-kids&status=pending');
  render(<EventsPage />);
  const table = await screen.findByRole('table', { name: 'Event registrations' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/admin/event-registrations', { query: { event: 'calm-kids', status: 'pending', page: 1, limit: 50 } });
  const byEvent = await screen.findByRole('region', { name: 'By event' });
  expect(within(byEvent).getByRole('button', { name: /Calm kids/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(byEvent).getByRole('button', { name: /Teen talk/ }));
  await waitFor(() => expect(new URLSearchParams(window.location.search).get('event')).toBe('teen-talk'));
});

test('?open=<id> of a registration not on screen finds it in the grouped answer', async () => {
  go('/admin/events?open=r9');
  render(<EventsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Old Person' });
  expect(new URLSearchParams(window.location.search).get('registration')).toBe('r9');
  expect(within(drawer).getByText('Teen talk', { selector: 'dd' })).toBeInTheDocument();
});

test('Mark attended runs at once, and Undo sets the old status back with the same call', async () => {
  go('/admin/events?registration=r1');
  render(<EventsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Mark attended' }));
  await waitFor(() => expect(calls('PUT')).toEqual([['/admin/event-registrations/r1', { method: 'PUT', body: { attendance_status: 'attended' } }]]));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Asha Menon is marked attended.', expect.anything()));
  expect(within(drawer).queryByRole('button', { name: 'Mark attended' })).not.toBeInTheDocument();
  const undo = mockToast.success.mock.calls.at(-1)[1].actions[0];
  await act(() => undo.onClick());
  expect(calls('PUT').at(-1)).toEqual(['/admin/event-registrations/r1', { method: 'PUT', body: { attendance_status: 'pending' } }]);
  expect(within(drawer).getByRole('button', { name: 'Mark attended' })).toBeInTheDocument();
});

test('Delete needs the name typed', async () => {
  go('/admin/events?registration=r2');
  render(<EventsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Ravi Rao' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Delete…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'Ravi Rao' } });
  fireEvent.click(button);
  await waitFor(() => expect(calls('DELETE').map(([p]) => p)).toEqual(['/admin/event-registrations/r2']));
  const table = screen.getByRole('table', { name: 'Event registrations' });
  await waitFor(() => expect(within(table).queryByText('Ravi Rao')).not.toBeInTheDocument());
});

test('Edit saves through the same update call with the event title', async () => {
  go('/admin/events?registration=r1');
  render(<EventsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Edit' }));
  const form = await screen.findByRole('dialog', { name: 'Edit registration' });
  fireEvent.change(within(form).getByRole('textbox', { name: /Full name/ }), { target: { value: 'Asha M' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(calls('PUT')[0]).toEqual([
      '/admin/event-registrations/r1',
      { method: 'PUT', body: { full_name: 'Asha M', email: 'asha@x.in', country_code: '+91', phone: '9876543210', event_slug: 'calm-kids', event_title: 'Calm kids' } },
    ]),
  );
  expect(await screen.findByRole('dialog', { name: 'Asha M' })).toBeInTheDocument();
});

test('Register a therapist loads the therapist list only when opened; the marketing route leaves it out', async () => {
  const { unmount } = render(<EventsPage />);
  await screen.findByRole('table', { name: 'Event registrations' });
  expect(mockAdmin.getTherapistOptions).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Register a therapist' }));
  expect(await screen.findByRole('dialog', { name: 'Register a therapist' })).toBeInTheDocument();
  await waitFor(() => expect(mockAdmin.getTherapistOptions).toHaveBeenCalledTimes(1));
  unmount();
  render(<EventsPage registerTherapists={false} />);
  await screen.findByRole('table', { name: 'Event registrations' });
  expect(screen.queryByRole('button', { name: 'Register a therapist' })).not.toBeInTheDocument();
});
