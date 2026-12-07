/** @jest-environment jsdom */
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockSessions = { getAllSessions: jest.fn() };
const mockAdmin = {
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
  getClientSummary: jest.fn(async () => ({ client: { id: 'c1', name: 'Asha Menon' } })),
  getRecordHistory: jest.fn(async () => []),
  downloadCsv: jest.fn(),
};
jest.mock('../../../../lib/backendApi.js', () => ({
  sessionsApi: { getAllSessions: (...a) => mockSessions.getAllSessions(...a) },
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
    useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  };
});

import AssessmentSessionsPage from '../AssessmentSessionsPage';
import useAssessmentSessions, { clearAssessmentCache } from '../useAssessmentSessions';
import { countsOf, filterGroups, findGroup, groupAssessments, progressOf } from '../assessmentFormat';

const asha = { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+911234', user: { email: 'asha@x.in' } };
const kiran = { id: 'c2', first_name: 'Meera', last_name: 'Iyer', child_name: 'Kiran', user: { email: 'meera@x.in' } };
const dr = { first_name: 'Ravi', last_name: 'Rao', email: 'ravi@x.in', area_of_expertise: 'Child psychology' };
const s = (over) => ({
  session_type: 'assessment',
  assessment_id: 'a1',
  assessment: { hero_title: 'ADHD assessment' },
  client_id: 'c1',
  client: asha,
  payment_id: 'pay1',
  psychologist: dr,
  status: 'booked',
  scheduled_date: '2099-01-10',
  scheduled_time: '10:00:00',
  ...over,
});
const SESSIONS = [
  s({ id: 's2', session_number: 2, status: 'booked', scheduled_date: '2099-01-12', session_summary: 'Second visit', session_notes: 'Bring reports', amount: 1500 }),
  s({ id: 's1', session_number: 1, status: 'completed' }),
  s({ id: 's9', client_id: 'c2', client: kiran, payment_id: null, session_number: 1, status: 'reserved', psychologist: null, scheduled_date: null, scheduled_time: null }),
  { id: 'x1', session_type: 'individual', client_id: 'c1' },
];
const answer = (sessions, total = sessions.length) => ({ success: true, data: { sessions, pagination: { total } } });

const go = (url) => window.history.replaceState(null, '', url);
const qs = () => new URLSearchParams(window.location.search);

beforeEach(() => {
  go('/admin/assessment-sessions');
  clearAssessmentCache();
  mockSessions.getAllSessions.mockReset().mockResolvedValue(answer(SESSIONS));
  mockAdmin.downloadCsv.mockReset().mockResolvedValue({ blob: new Blob(['x']), filename: 'a.csv' });
});

test('helpers: one package per assessment, client and payment; progress, counts, filters, lookup', () => {
  const groups = groupAssessments(SESSIONS);
  expect(groups.map((g) => g.key)).toEqual(['a1_c1_pay1', 'a1_c2_no-payment']);
  expect(groups[0].sessions.map((x) => x.id)).toEqual(['s1', 's2']);
  expect(groups[0]).toMatchObject({ completed: 1, total: 3, progress: 'in-progress', clientLabel: 'Asha Menon', title: 'ADHD assessment', therapists: ['Dr. Ravi Rao'] });
  expect(groups[0].next.id).toBe('s2');
  expect(groups[1]).toMatchObject({ progress: 'pending', clientLabel: 'Kiran', next: null });
  expect([progressOf(0), progressOf(2), progressOf(3)]).toEqual(['pending', 'in-progress', 'completed']);
  expect(countsOf(groups)).toEqual({ total: 2, completed: 0, 'in-progress': 1, pending: 1 });
  expect(filterGroups(groups, { progress: 'pending' }).map((g) => g.key)).toEqual(['a1_c2_no-payment']);
  expect(filterGroups(groups, { q: 'MEERA@' }).map((g) => g.clientLabel)).toEqual(['Kiran']);
  expect(filterGroups(groups, { q: 'kiran' })).toHaveLength(1);
  expect(findGroup(groups, 's2')).toMatchObject({ group: { key: 'a1_c1_pay1' }, sessionId: 's2' });
  expect(findGroup(groups, 'a1_c2_no-payment')).toMatchObject({ sessionId: null });
  expect(findGroup(groups, 'nope')).toBeNull();
});

test('useAssessmentSessions: one request for assessment sessions, kept 30 s; reload asks again', async () => {
  const { result } = renderHook(() => useAssessmentSessions());
  await waitFor(() => expect(result.current.groups).toHaveLength(2));
  expect(mockSessions.getAllSessions).toHaveBeenCalledWith({ session_type: 'assessment', limit: 500 });
  expect(result.current.sessionsCount).toBe(3);
  const again = renderHook(() => useAssessmentSessions());
  await waitFor(() => expect(again.result.current.groups).toHaveLength(2));
  expect(mockSessions.getAllSessions).toHaveBeenCalledTimes(1);
  act(() => result.current.reload());
  await waitFor(() => expect(mockSessions.getAllSessions).toHaveBeenCalledTimes(2));
});

test('useAssessmentSessions: a failed load reports the error and isn’t kept', async () => {
  mockSessions.getAllSessions.mockRejectedValueOnce(new Error('down'));
  const { result } = renderHook(() => useAssessmentSessions());
  await waitFor(() => expect(result.current.error?.message).toBe('down'));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.groups).toHaveLength(2));
});

test('lists packages with counts; a count tile filters through the URL', async () => {
  render(<AssessmentSessionsPage />);
  const table = await screen.findByRole('table', { name: 'Assessment sessions' });
  expect(await within(table).findByRole('button', { name: 'Open client Asha Menon' })).toBeInTheDocument();
  expect(within(table).getByText('1/3 sessions completed')).toBeInTheDocument();
  expect(within(table).getByText('Kiran')).toBeInTheDocument();
  const tiles = screen.getByRole('region', { name: 'Assessments by progress' });
  expect(within(tiles).getByRole('button', { name: /Total assessments\s*2/ })).toBeInTheDocument();
  fireEvent.click(within(tiles).getByRole('button', { name: /^Pending/ }));
  await waitFor(() => expect(qs().get('progress')).toBe('pending'));
  await waitFor(() => expect(within(table).queryByText('Asha Menon')).not.toBeInTheDocument());
  expect(mockSessions.getAllSessions).toHaveBeenCalledTimes(1);
});

test('a row opens the drawer with every session; ?open=<session id> outlines that session', async () => {
  go('/admin/assessment-sessions?open=s2');
  render(<AssessmentSessionsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(qs().get('open')).toBeNull();
  expect(qs().get('assessment')).toBe('s2');
  expect(within(dialog).getByText('Second visit')).toBeInTheDocument();
  expect(within(dialog).getByText('Bring reports')).toBeInTheDocument();
  expect(within(dialog).getByText('₹1500')).toBeInTheDocument();
  expect(within(dialog).getAllByText('Child psychology')).toHaveLength(2);
  expect(within(dialog).getByText('Session not created yet')).toBeInTheDocument();
  expect(dialog.querySelector('[data-focused]')).toHaveTextContent('s2');
  const links = within(dialog).getAllByRole('link', { name: /Open the booking/ });
  expect(links.map((a) => a.getAttribute('href'))).toEqual(['/admin/bookings?booking=s1', '/admin/bookings?booking=s2']);
});

test('CSV exports the assessment sessions with the search', async () => {
  go('/admin/assessment-sessions?q=asha');
  render(<AssessmentSessionsPage />);
  const table = await screen.findByRole('table', { name: 'Assessment sessions' });
  await within(table).findByText('ADHD assessment');
  const exportButton = screen.getByRole('button', { name: /Export/ });
  fireEvent.click(exportButton);
  await waitFor(() => expect(mockAdmin.downloadCsv).toHaveBeenCalled());
  const [url] = mockAdmin.downloadCsv.mock.calls[0];
  const u = new URL(url, 'http://x');
  expect(u.pathname).toBe('/admin/sessions/all');
  expect(u.searchParams.get('session_type')).toBe('assessment');
  expect(u.searchParams.get('search')).toBe('asha');
  expect(u.searchParams.get('format')).toBe('csv');
});
