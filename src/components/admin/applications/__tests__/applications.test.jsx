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
const mockApps = { update: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockFetch(...a),
  applicationsApi: new Proxy({}, { get: (_t, k) => (...a) => mockApps[k](...a) }),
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
    usePathname: () => '/hr/applications',
  };
});

import { clearCachedLoad } from '../../kit/useCachedLoad';
import ApplicationsPage from '../ApplicationsPage';
import {
  apiParams,
  careerOptions,
  exportUrlFor,
  fetchApplicationsPage,
  interviewBody,
  interviewValues,
  joinIst,
  splitIst,
  upcomingInterviews,
  validateInterview,
} from '../applicationsData';

const future = new Date(Date.now() + 2 * 864e5).toISOString();
const APPS = [
  { id: 'a1', name: 'Asha Menon', email: 'asha@x.in', career_id: 'j1', career_title: 'Therapist', stage: 'applied', created_at: '2026-12-01T05:00:00Z' },
  { id: 'a2', name: 'Ravi Rao', email: 'ravi@x.in', career_id: 'j2', career_title: 'Designer', stage: 'interview', interview_at: future, interviewer: 'Hari', created_at: '2026-11-20T05:00:00Z' },
];
const OLD = { id: 'a9', name: 'Old Applicant', email: 'old@x.in', career_id: 'j1', career_title: 'Therapist', stage: 'rejected', created_at: '2026-01-01T05:00:00Z' };

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/hr/applications');
  clearCachedLoad();
  mockFetch.mockReset();
  mockApps.update.mockReset();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockFetch.mockImplementation(async (path, { query } = {}) => {
    if (path === '/careers/admin') return { careers: [{ id: 'j1', title: 'Therapist' }] };
    if (query?.page) return { applications: APPS, stages: [], pagination: { page: 1, limit: 50, total: 2 } };
    return { applications: [...APPS, OLD], stages: [] };
  });
});

/* ------------------------------------------------------------------ helpers */

test('apiParams, exportUrlFor and fetchApplicationsPage send the filters and paging', async () => {
  expect(apiParams({ stage: 'offer', career_id: '', other: 'x' })).toEqual({ stage: 'offer' });
  expect(exportUrlFor({})).toBe('/careers/admin/applications');
  expect(exportUrlFor({ stage: 'hired', career_id: 'j1' })).toBe('/careers/admin/applications?stage=hired&career_id=j1');
  await expect(fetchApplicationsPage({ page: 2, limit: 50, params: { stage: 'offer' } })).resolves.toEqual({ rows: APPS, total: 2 });
  expect(mockFetch).toHaveBeenCalledWith('/careers/admin/applications', { query: { stage: 'offer', page: 2, limit: 50 } });
});

test('careerOptions adds jobs seen only on applications; upcomingInterviews from an hour ago, soonest first', () => {
  expect(careerOptions([{ id: 'j1', title: 'Therapist' }], APPS)).toEqual([
    { value: 'j1', label: 'Therapist' },
    { value: 'j2', label: 'Designer' },
  ]);
  const now = Date.parse('2026-12-07T10:00:00Z');
  const rows = [
    { id: 1, interview_at: '2026-12-07T12:00:00Z' },
    { id: 2, interview_at: '2026-12-07T09:30:00Z' }, // half an hour ago: kept
    { id: 3, interview_at: '2026-12-07T08:00:00Z' }, // two hours ago: gone
    { id: 4 },
  ];
  expect(upcomingInterviews(rows, now).map((a) => a.id)).toEqual([2, 1]);
});

test('interview times are IST both ways; the form needs a date and a time together', () => {
  expect(splitIst('2026-12-08T04:30:00.000Z')).toEqual({ date: '2026-12-08', time: '10:00' });
  expect(joinIst('2026-12-08', '10:00')).toBe('2026-12-08T04:30:00.000Z');
  expect(interviewValues({ interview_at: '2026-12-08T04:30:00.000Z', interviewer: 'Hari', notes: 'n' })).toEqual({
    date: '2026-12-08', time: '10:00', interviewer: 'Hari', notes: 'n',
  });
  expect(interviewBody({ date: '', time: '', interviewer: ' ', notes: '' })).toEqual({ notes: '', interview_at: null, interviewer: '' });
  expect(validateInterview({ date: '2026-12-08', time: '' }).time).toBe('Pick a time.');
  expect(validateInterview({ date: '', time: '10:00' }).date).toBeTruthy();
});

/* --------------------------------------------------------------------- page */

test('loads page 1 with the URL filters and shows upcoming interviews', async () => {
  go('/hr/applications?stage=interview');
  render(<ApplicationsPage />);
  const table = await screen.findByRole('table', { name: 'Job applications' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/careers/admin/applications', { query: { stage: 'interview', page: 1, limit: 50 } });
  const upcoming = screen.getByRole('region', { name: 'Upcoming interviews' });
  expect(within(upcoming).getByText(/Ravi Rao/)).toBeInTheDocument();
});

test('?open=<id> of an application not on screen looks it up in the newest 500', async () => {
  go('/hr/applications?open=a9');
  render(<ApplicationsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Old Applicant' });
  expect(new URLSearchParams(window.location.search).get('application')).toBe('a9');
  expect(within(drawer).getByRole('link', { name: 'old@x.in' })).toHaveAttribute('href', 'mailto:old@x.in');
});

test('a stage button moves the application, and Undo puts the old stage back with the same call', async () => {
  mockApps.update.mockImplementation(async (id, body) => ({ application: { ...APPS[0], ...body } }));
  go('/hr/applications?application=a1');
  render(<ApplicationsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Interview' }));
  await waitFor(() => expect(mockApps.update).toHaveBeenCalledWith('a1', { stage: 'interview' }));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Asha Menon: Interview', expect.anything()));
  expect(within(drawer).getByRole('button', { name: 'Interview' })).toHaveAttribute('aria-pressed', 'true');
  const undo = mockToast.success.mock.calls.at(-1)[1].actions[0];
  await act(() => undo.onClick());
  expect(mockApps.update).toHaveBeenLastCalledWith('a1', { stage: 'applied' });
  expect(within(drawer).getByRole('button', { name: 'Applied' })).toHaveAttribute('aria-pressed', 'true');
});

test('Interview and notes saves notes, interviewer and the IST time', async () => {
  mockApps.update.mockImplementation(async (id, body) => ({ application: { ...APPS[1], ...body } }));
  go('/hr/applications?application=a2');
  render(<ApplicationsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Ravi Rao' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Interview and notes' }));
  const form = await screen.findByRole('dialog', { name: 'Interview and notes' });
  fireEvent.change(within(form).getByRole('textbox', { name: /Interview notes/ }), { target: { value: 'Strong' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mockApps.update).toHaveBeenCalledWith('a2', { notes: 'Strong', interview_at: new Date(future).toISOString().replace(/:\d\d\.\d{3}Z$/, ':00.000Z'), interviewer: 'Hari' }),
  );
  expect(await within(drawer).findByText('Strong')).toBeInTheDocument();
});
