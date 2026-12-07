/** @jest-environment jsdom */
// Assessment pages and Better Parenting (admin redesign S7.3): both are
// cms/HeroPagesList over their own kind.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import AssessmentPagesPage from '../AssessmentPagesPage';
import BetterParentingPage from '../../betterParenting/BetterParentingPage';

// The backend's rows (select('*') on assessments / better_parenting).
const ASSESSMENTS = [
  { id: 'a1', slug: 'adhd', hero_title: 'ADHD assessment', seo_title: 'ADHD test', status: 'published', category: 'Child', menu_order: 1, created_at: '2026-12-01T05:00:00Z', updated_at: '2026-12-02T05:00:00Z' },
  { id: 'a2', slug: 'basc-3', hero_title: 'BASC-3', status: 'draft', created_at: '2026-11-01T05:00:00Z' },
];
const PARENTING = [
  { id: 'p1', slug: 'toddlers', hero_title: 'Parenting toddlers', hero_subtext: 'Calm mornings', status: 'published', menu_order: 0, created_at: '2026-12-01T05:00:00Z' },
];

const go = (url) => window.history.replaceState(null, '', url);
const calls = (method) => mockFetch.mock.calls.filter(([, o]) => (o?.method || 'GET') === method);

beforeEach(() => {
  clearCachedLoad();
  mockFetch.mockReset();
  mockPush.mockReset();
  mockToast.success.mockReset();
  mockFetch.mockImplementation(async (path, { method = 'GET' } = {}) => {
    if (method === 'DELETE') return {};
    if (path === '/assessments/admin') return { assessments: ASSESSMENTS.map((a) => ({ ...a })), pagination: { page: 1, limit: 200, total: 2, totalPages: 1 } };
    if (path === '/better-parenting/admin') return { pages: PARENTING.map((p) => ({ ...p })), pagination: { page: 1, limit: 200, total: 1, totalPages: 1 } };
    return {};
  });
});

test('Assessment pages: one request for 200, the status filter, search in the browser', async () => {
  go('/superadmin/assessments?status=draft');
  render(<AssessmentPagesPage />);
  const table = await screen.findByRole('table', { name: 'Assessment pages' });
  expect(await within(table).findByText('BASC-3')).toBeInTheDocument();
  expect(within(table).queryByText('ADHD assessment')).not.toBeInTheDocument();
  expect(calls('GET')).toEqual([['/assessments/admin', { query: { limit: 200 } }]]);
  expect(screen.getByRole('heading', { level: 1, name: 'Assessment pages' })).toBeInTheDocument();
});

test('Assessment pages: New and Edit open the builder under /admin from /superadmin, under /marketing from /marketing', async () => {
  go('/superadmin/assessments');
  const { unmount } = render(<AssessmentPagesPage />);
  const table = await screen.findByRole('table', { name: 'Assessment pages' });
  await within(table).findByText('ADHD assessment');
  fireEvent.click(within(table).getAllByRole('button', { name: 'Edit' })[0]);
  expect(mockPush).toHaveBeenLastCalledWith('/admin/assessments/edit/a1');
  fireEvent.click(screen.getByRole('button', { name: 'New assessment page' }));
  expect(mockPush).toHaveBeenLastCalledWith('/admin/assessments/create');
  expect(document.getElementById('views-assessment-pages')).not.toBeNull();
  unmount();

  go('/marketing/assessments');
  render(<AssessmentPagesPage />);
  const t2 = await screen.findByRole('table', { name: 'Assessment pages' });
  await within(t2).findByText('ADHD assessment');
  fireEvent.click(within(t2).getAllByRole('button', { name: 'Edit' })[0]);
  expect(mockPush).toHaveBeenLastCalledWith('/marketing/assessments/edit/a1');
  // koott-b lets marketing use /admin/views: saved views show on Marketing's page too.
  expect(document.getElementById('views-assessment-pages')).not.toBeNull();
});

test('Assessment pages: ?open= opens the drawer, and Delete needs the title typed', async () => {
  go('/admin/assessments?open=a1');
  render(<AssessmentPagesPage />);
  const drawer = await screen.findByRole('dialog', { name: 'ADHD assessment' });
  expect(new URLSearchParams(window.location.search).get('assessmentPage')).toBe('a1');
  expect(within(drawer).getByText('Child')).toBeInTheDocument();
  expect(within(drawer).getByRole('button', { name: 'View on site' })).toBeInTheDocument();
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Delete…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'ADHD assessment' } });
  fireEvent.click(button);
  await waitFor(() => expect(calls('DELETE').map(([p]) => p)).toEqual(['/assessments/admin/a1']));
  await waitFor(() => expect(within(screen.getByRole('table', { name: 'Assessment pages' })).queryByText('ADHD assessment')).not.toBeInTheDocument());
  expect(mockToast.success).toHaveBeenCalledWith('/assessments/adhd is deleted.');
});

test('Better Parenting: the list, the drawer from ?parentingPage=, the builder under /admin', async () => {
  go('/superadmin/better-parenting?parentingPage=p1');
  render(<BetterParentingPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Parenting toddlers' });
  expect(within(drawer).getByText('Calm mornings')).toBeInTheDocument();
  expect(within(drawer).getAllByText('/better-parenting/toddlers').length).toBeGreaterThan(0);
  fireEvent.click(within(drawer).getByRole('button', { name: 'Edit' }));
  expect(mockPush).toHaveBeenLastCalledWith('/admin/better-parenting/edit/p1');
  expect(calls('GET')).toEqual([['/better-parenting/admin', { query: { limit: 200 } }]]);
  expect(screen.getByRole('heading', { level: 1, name: 'Better Parenting' })).toBeInTheDocument();
});

test('Better Parenting: an empty list offers a new page', async () => {
  mockFetch.mockImplementation(async () => ({ pages: [], pagination: { total: 0 } }));
  go('/admin/better-parenting');
  render(<BetterParentingPage />);
  expect(await screen.findByText('No Better Parenting pages yet.')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'New page' }).at(-1));
  expect(mockPush).toHaveBeenLastCalledWith('/admin/better-parenting/create');
});
