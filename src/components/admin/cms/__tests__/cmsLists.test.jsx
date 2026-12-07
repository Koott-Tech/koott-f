/** @jest-environment jsdom */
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
import BlogsPage from '../../blogs/BlogsPage';
import CareersPage from '../../careers/CareersPage';
import EventPagesPage from '../../eventPages/EventPagesPage';

const BLOGS = [
  { id: 1, slug: 'calm-kids', title: 'Calm kids', excerpt: 'Breathing games', author_name: 'Asha', status: 'published', created_at: '2026-12-01T05:00:00Z', featured_image_url: 'https://img/x.jpg' },
  { id: 2, slug: 'sleep', title: 'Sleep and teens', author_name: 'Ravi', status: 'draft', created_at: '2026-11-01T05:00:00Z' },
];
const JOBS = [
  { id: 'j1', slug: 'child-psychologist', title: 'Child psychologist', department: 'Clinical', location: 'Kochi', status: 'open' },
  { id: 'j2', slug: 'ops', title: 'Operations lead', status: 'draft' },
];
const PAGES = [
  { id: 'e1', slug: 'summer', status: 'published', seo_title: 'Summer workshop' },
  { id: 'e2', slug: 'talk', status: 'draft', seo_title: null },
];

const go = (url) => window.history.replaceState(null, '', url);
const calls = (method) => mockFetch.mock.calls.filter(([, o]) => (o?.method || 'GET') === method);

beforeEach(() => {
  clearCachedLoad();
  mockFetch.mockReset();
  mockPush.mockReset();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockFetch.mockImplementation(async (path, { method = 'GET' } = {}) => {
    if (method === 'DELETE') return {};
    if (path === '/blogs/admin') return { blogs: BLOGS.map((b) => ({ ...b })), pagination: { total: 2 } };
    if (path === '/careers/admin') return { careers: JOBS.map((j) => ({ ...j })) };
    if (path === '/event-pages/admin') return { pages: PAGES.map((p) => ({ ...p })), pagination: { total: 2 } };
    return {};
  });
});

test('Blogs: one request, status filter from the URL, Edit goes to the editor under the dashboard', async () => {
  go('/marketing/blogs?status=draft');
  render(<BlogsPage />);
  const table = await screen.findByRole('table', { name: 'Blog posts' });
  expect(await within(table).findByText('Sleep and teens')).toBeInTheDocument();
  expect(within(table).queryByText('Calm kids')).not.toBeInTheDocument();
  expect(calls('GET')).toHaveLength(1);
  fireEvent.click(within(table).getByRole('button', { name: 'Edit' }));
  expect(mockPush).toHaveBeenCalledWith('/marketing/blogs/2/edit');
});

test('Blogs: ?open= opens the drawer, and Delete needs the title typed', async () => {
  go('/admin/blogs?open=1');
  render(<BlogsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Calm kids' });
  expect(new URLSearchParams(window.location.search).get('blog')).toBe('1');
  expect(within(drawer).getByRole('button', { name: 'View on site' })).toBeInTheDocument();
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Delete…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'Calm kids' } });
  fireEvent.click(button);
  await waitFor(() => expect(calls('DELETE').map(([p]) => p)).toEqual(['/blogs/admin/1']));
  await waitFor(() => expect(within(screen.getByRole('table', { name: 'Blog posts' })).queryByText('Calm kids')).not.toBeInTheDocument());
});

test('Careers: the drawer from ?career=, New goes to the HR editor', async () => {
  go('/hr/careers?career=j1');
  render(<CareersPage />);
  expect(await screen.findByRole('dialog', { name: 'Child psychologist' })).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/careers/admin', { query: { status: 'all', limit: 500 } });
  fireEvent.click(screen.getAllByRole('button', { name: 'New job' })[0]);
  expect(mockPush).toHaveBeenCalledWith('/hr/careers/new');
});

test('Event pages: search from the URL, an untitled page confirms with its slug', async () => {
  go('/admin/events-cms?q=talk&eventPage=e2');
  render(<EventPagesPage />);
  const table = await screen.findByRole('table', { name: 'Event pages' });
  expect((await within(table).findAllByText('/events/talk')).length).toBeGreaterThan(0);
  expect(within(table).queryByText('Summer workshop')).not.toBeInTheDocument();
  const drawer = await screen.findByRole('dialog', { name: 'Untitled page' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Delete…'));
  const confirm = await screen.findByRole('alertdialog');
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'talk' } });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(calls('DELETE').map(([p]) => p)).toEqual(['/event-pages/admin/e2']));
});
