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

const mockFetch = jest.fn();
const mockPush = jest.fn();
const mockTasks = { create: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockFetch(...a),
  tasksApi: new Proxy({}, { get: (_t, k) => (...a) => mockTasks[k](...a) }),
}));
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
    usePathname: () => '/hr/onboarding',
    useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  };
});

import TherapistOnboardingPage from '../TherapistOnboardingPage';
import { calendarTask, checklistTask, clearOnboardingCache, filterOnboarding, stepLink } from '../onboardingData';

const steps = (open) =>
  ['login', 'profile', 'pricing', 'availability', 'calendar', 'group'].map((key) => ({ key, label: `Step ${key}`, done: !open.includes(key) }));
const ROWS = [
  { id: 'p1', name: 'Asha Menon', email: 'asha@x.in', designation: 'Psychologist', steps: steps(['calendar', 'group']), done: 4, total: 6, createdAt: '2026-11-01T10:00:00Z' },
  { id: 'p2', name: 'Ravi Rao', email: 'ravi@x.in', designation: '', steps: steps(['group']), done: 5, total: 6 },
  { id: 'p3', name: 'Dr Meera', email: 'meera@x.in', designation: 'Psychiatrist', steps: steps([]), done: 6, total: 6 },
];

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/hr/onboarding');
  clearOnboardingCache();
  mockFetch.mockReset().mockResolvedValue({ therapists: ROWS });
  mockTasks.create.mockReset().mockResolvedValue({ task: { id: 'k1' } });
  mockToast.success.mockReset();
  mockToast.error.mockReset();
});

/* ------------------------------------------------------------------ helpers */

test('filterOnboarding: progress, every chosen missing step, search', () => {
  const ids = (p) => filterOnboarding(ROWS, p).map((t) => t.id);
  expect(ids({ progress: ['complete'] })).toEqual(['p3']);
  expect(ids({ progress: ['incomplete'] })).toEqual(['p1', 'p2']);
  expect(ids({ missing: ['group'] })).toEqual(['p1', 'p2']);
  expect(ids({ missing: ['group', 'calendar'] })).toEqual(['p1']);
  expect(ids({ q: 'psychiatrist' })).toEqual(['p3']);
});

test('step links point at this dashboard; the task bodies are the old ones', () => {
  expect(stepLink('pricing', '/hr', 'p1')).toEqual({ label: 'Set pricing', href: '/hr/therapists?therapist=p1' });
  expect(stepLink('group', '/admin', 'p1')).toEqual({ label: 'Add to a group', href: '/admin/therapist-groups' });
  expect(stepLink('calendar', '/hr', 'p1')).toBeNull();
  const now = Date.UTC(2026, 11, 7);
  expect(calendarTask(ROWS[0], now)).toMatchObject({ assignee_type: 'psychologist', assignee_id: 'p1', priority: 'high', deadline: new Date(now + 2 * 864e5).toISOString(), link_url: '/psychologist/settings' });
  expect(checklistTask(ROWS[0], now)).toEqual({
    template_key: 'therapist_onboarding', assignee_type: 'psychologist', assignee_id: 'p1', title: 'Your Koott onboarding, Asha', deadline: new Date(now + 14 * 864e5).toISOString(),
  });
});

/* --------------------------------------------------------------------- page */

test('lists every therapist with one request; Send checklist sends the task once', async () => {
  render(<TherapistOnboardingPage base="/hr" />);
  const table = await screen.findByRole('table', { name: 'Therapist onboarding' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(table).getByText('6/6')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Add a therapist' })).toHaveAttribute('href', '/hr/therapists');
  expect(mockFetch).toHaveBeenCalledWith('/people/therapist-onboarding');
  expect(mockFetch).toHaveBeenCalledTimes(1);

  const send = within(table).getAllByRole('button', { name: 'Send checklist' });
  expect(send).toHaveLength(2); // not for the therapist who is done
  fireEvent.click(send[0]);
  await waitFor(() => expect(mockTasks.create).toHaveBeenCalledWith(expect.objectContaining({ template_key: 'therapist_onboarding', assignee_id: 'p1' })));
  expect(await within(table).findByRole('button', { name: 'Checklist sent' })).toBeDisabled();
});

test('?open=<id> opens the drawer with each missing step’s link and Ask to connect', async () => {
  go('/hr/onboarding?open=p1');
  render(<TherapistOnboardingPage base="/hr" />);
  const drawer = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(new URLSearchParams(window.location.search).get('onboarding')).toBe('p1');
  expect(within(drawer).getByRole('link', { name: 'Add to a group' })).toHaveAttribute('href', '/hr/therapist-groups');
  fireEvent.click(within(drawer).getByRole('button', { name: 'Ask to connect' }));
  await waitFor(() => expect(mockTasks.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Connect your Google Calendar', assignee_id: 'p1' })));
  expect(await within(drawer).findByText('Task sent')).toBeInTheDocument();
  fireEvent.click(within(drawer).getByRole('button', { name: 'Open in Therapists' }));
  expect(mockPush).toHaveBeenCalledWith('/hr/therapists?therapist=p1');
});

test('the Still to do filter narrows the table through the URL', async () => {
  go('/hr/onboarding?missing=calendar');
  render(<TherapistOnboardingPage base="/hr" />);
  const table = await screen.findByRole('table', { name: 'Therapist onboarding' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(table).queryByText('Ravi Rao')).not.toBeInTheDocument();
});
