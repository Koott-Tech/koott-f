/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockFetch = jest.fn();
jest.mock('../../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockFetch(...a),
  tasksApi: { people: () => mockFetch('/tasks/people') },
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
    usePathname: () => window.location.pathname,
    useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  };
});

import { clearCachedLoad } from '../../kit/useCachedLoad';
import BlogCalendarPage from '../BlogCalendarPage';
import { addMonths, itemLine, monthOrNow, monthWeeks } from '../blogCalendarData';

// koott-b blogCalendarController.calendar
const ITEMS = [
  { kind: 'plan', stage: 'planned', id: 't1', title: 'Screen time', date: '2026-12-10T04:30:00.000Z', taskId: 't1' },
  { kind: 'post', stage: 'drafted', id: 'b1', slug: 'sleep', title: 'Sleep and teens', status: 'draft', date: '2026-12-05T05:00:00Z', reviewer: null, reviewTaskId: null },
  { kind: 'post', stage: 'with_therapist', id: 'b2', slug: 'anger', title: 'Anger in kids', status: 'draft', date: '2026-12-12T05:00:00Z', reviewer: 'Ravi Rao', reviewTaskId: 't9' },
  { kind: 'post', stage: 'published', id: 'b3', slug: 'calm', title: 'Calm kids', status: 'published', date: '2026-11-20T05:00:00Z' },
];
const PEOPLE = {
  people: [
    { key: 'psychologist:p1', type: 'psychologist', name: 'Ravi Rao', roleLabel: 'Therapist', teams: [] },
    { key: 'user:u1', type: 'user', name: 'Anu Joseph', roleLabel: 'HR', teams: [] },
  ],
  teams: [],
};

const go = (url) => window.history.replaceState(null, '', url);
const calls = (path) => mockFetch.mock.calls.filter(([p]) => p === path);

beforeEach(() => {
  clearCachedLoad();
  mockFetch.mockReset();
  mockToast.success.mockReset();
  mockFetch.mockImplementation(async (path, { method = 'GET' } = {}) => {
    if (method === 'POST') return { task: { id: 'new' } };
    if (path === '/blog-calendar') return { items: ITEMS.map((i) => ({ ...i })) };
    if (path === '/tasks/people') return PEOPLE;
    return {};
  });
});

test('helpers: months, weeks and card lines', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2026-01', -1)).toBe('2025-12');
  expect(monthOrNow('2026-13', Date.UTC(2026, 11, 8))).toBe('2026-12');
  const weeks = monthWeeks('2026-12'); // 1 Dec 2026 is a Tuesday
  expect(weeks[0].slice(0, 2)).toEqual([null, null]);
  expect(weeks[0][2]).toEqual({ ymd: '2026-12-01', day: 1 });
  expect(weeks.every((w) => w.length === 7)).toBe(true);
  expect(itemLine(ITEMS[0])).toBe('Target 10 Dec');
  expect(itemLine(ITEMS[2])).toBe('With Ravi Rao');
  expect(itemLine({ stage: 'planned' })).toBe('No date yet');
});

test('board: one request, five stages, links under /marketing; people load only for the review form', async () => {
  go('/marketing/blog-calendar');
  render(<BlogCalendarPage />);
  expect(screen.getByRole('heading', { level: 1, name: 'Blog calendar' })).toBeInTheDocument();
  const drafted = await screen.findByRole('region', { name: /Drafted/ });
  expect(within(drafted).getAllByText('Sleep and teens').length).toBeGreaterThan(0);
  for (const name of ['Planned', 'With a therapist', 'Checked', 'Published']) expect(screen.getByRole('region', { name: new RegExp(name) })).toBeInTheDocument();
  expect(within(drafted).getByRole('link', { name: 'Edit Sleep and teens' })).toHaveAttribute('href', '/marketing/blogs/b1/edit');
  const planned = screen.getByRole('region', { name: /Planned/ });
  expect(within(planned).getByRole('link', { name: 'Task for Screen time' })).toHaveAttribute('href', '/marketing/tasks?task=t1');
  expect(screen.getByRole('link', { name: 'Review task for Anger in kids' })).toHaveAttribute('href', '/marketing/tasks?task=t9');
  expect(calls('/blog-calendar')).toHaveLength(1);
  expect(calls('/tasks/people')).toHaveLength(0);
});

test('Send to a therapist: picks a therapist and posts the review, then reloads', async () => {
  go('/marketing/blog-calendar');
  render(<BlogCalendarPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Send to a therapist (Sleep and teens)' }));
  const drawer = await screen.findByRole('dialog', { name: 'Send for a clinical check' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Send' }));
  expect(await within(drawer).findByText('Pick a therapist.')).toBeInTheDocument();
  await waitFor(() => expect(calls('/tasks/people')).toHaveLength(1));
  const user = userEvent.setup();
  await user.type(within(drawer).getByRole('combobox'), 'Ra');
  await user.click(await screen.findByRole('option', { name: /Ravi Rao/ }));
  expect(screen.queryByRole('option', { name: /Anu Joseph/ })).not.toBeInTheDocument();
  fireEvent.click(within(drawer).getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(calls('/blog-calendar/review')).toEqual([['/blog-calendar/review', { method: 'POST', body: { blog_id: 'b1', therapist: 'psychologist:p1' } }]]));
  expect(mockToast.success).toHaveBeenCalledWith('Sent to the therapist.');
  await waitFor(() => expect(calls('/blog-calendar')).toHaveLength(2));
});

test('Plan a post: the title is required, then it posts the plan', async () => {
  go('/marketing/blog-calendar');
  render(<BlogCalendarPage />);
  await screen.findByRole('region', { name: /Drafted/ });
  fireEvent.click(screen.getByRole('button', { name: 'Plan a post' }));
  const drawer = await screen.findByRole('dialog', { name: 'Plan a post' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Add to the calendar' }));
  expect(await within(drawer).findByText('Give the planned post a working title.')).toBeInTheDocument();
  fireEvent.change(within(drawer).getByRole('textbox', { name: /Working title/ }), { target: { value: 'Exam stress' } });
  fireEvent.change(within(drawer).getByRole('textbox', { name: 'Notes' }), { target: { value: 'For parents' } });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Add to the calendar' }));
  await waitFor(() =>
    expect(calls('/blog-calendar/plan')).toEqual([['/blog-calendar/plan', { method: 'POST', body: { title: 'Exam stress', date: '', notes: 'For parents' } }]]),
  );
  expect(mockToast.success).toHaveBeenCalledWith('Added to the calendar.');
});

test('month view from the URL: a table with the month’s items, and the month moves in the URL', async () => {
  go('/marketing/blog-calendar?view=month&month=2026-12');
  render(<BlogCalendarPage />);
  const table = await screen.findByRole('table', { name: 'Blog posts and plans in December 2026' });
  expect(within(table).getAllByRole('columnheader')).toHaveLength(7);
  expect(within(table).getByRole('link', { name: 'Sleep and teens (Drafted)' })).toHaveAttribute('href', '/marketing/blogs/b1/edit');
  expect(within(table).queryByRole('link', { name: /Calm kids/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(await screen.findByRole('table', { name: 'Blog posts and plans in November 2026' })).toBeInTheDocument();
  expect(new URLSearchParams(window.location.search).get('month')).toBe('2026-11');
  expect(within(screen.getByRole('table')).getByRole('link', { name: 'Calm kids (Published)' })).toBeInTheDocument();
});

test('a failed load shows the error with Retry', async () => {
  mockFetch.mockImplementation(async () => {
    throw new Error('Could not load the blog calendar.');
  });
  go('/marketing/blog-calendar');
  render(<BlogCalendarPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the blog calendar.');
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
});
