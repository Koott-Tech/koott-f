/** @jest-environment jsdom */
import { useState } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const mockSearch = jest.fn();
jest.mock('../../../lib/backendApi', () => ({ adminApi: { searchAdmin: (...args) => mockSearch(...args) } }));

import BoardRoot from '@/components/admin/BoardRoot';
import AdminCommandPalette, { goToItems, matchesQuery } from '@/components/admin/AdminCommandPalette';
import { SEARCH_DEBOUNCE_MS, useAdminSearch } from '@/lib/admin/useAdminSearch';
import { flatNavFor } from '@/lib/admin/nav';

const results = (label) => ({
  success: true,
  data: {
    clients: [{ id: 'c1', userId: 'u1', label, sublabel: '98450 00000', href: '/admin/users?open=c1' }],
    bookings: [{ id: 's1', clientId: 'c1', label: `${label} with Dr Rao`, sublabel: '2026-12-08 · 10:00', href: '/admin/bookings?open=s1' }],
    leads: [],
    therapists: [],
  },
});

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => {
  jest.useFakeTimers();
  push.mockClear();
  mockSearch.mockReset();
  mockSearch.mockImplementation((q) => Promise.resolve(results(`Client ${q}`)));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Go to filtering', () => {
  it('lists every page for an empty query and filters by label or group', () => {
    expect(goToItems('admin', '')).toHaveLength(flatNavFor('admin').length);
    expect(goToItems('admin', 'book').map((i) => i.label)).toContain('Bookings');
    expect(goToItems('admin', 'book').map((i) => i.label)).not.toContain('Leads');
    expect(goToItems('admin', 'growth').map((i) => i.label)).toContain('Leads');
    expect(goToItems('admin', 'zzzz')).toEqual([]);
    expect(matchesQuery('lead SOURCES', 'Lead sources', 'Growth')).toBe(true);
  });

  it('keeps superadmin pages from admins', () => {
    expect(goToItems('admin', 'finance')).toEqual([]);
    expect(goToItems('superadmin', 'finance').length).toBeGreaterThan(0);
  });
});

describe('useAdminSearch', () => {
  it('waits for the debounce and ignores queries under 2 characters', async () => {
    const { result, rerender } = renderHook(({ q }) => useAdminSearch(q), { initialProps: { q: 'a' } });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS * 2); });
    expect(mockSearch).not.toHaveBeenCalled();
    expect(result.current.status).toBe('idle');

    rerender({ q: 'as' });
    rerender({ q: 'ash' });
    rerender({ q: 'asha' });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1); });
    expect(mockSearch).not.toHaveBeenCalled();
    expect(result.current.status).toBe('loading');
    await act(async () => { jest.advanceTimersByTime(1); });
    await settle();
    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(mockSearch).toHaveBeenCalledWith('asha');
    expect(result.current.status).toBe('ready');
    expect(result.current.results.clients[0].label).toBe('Client asha');
  });

  it('ignores a stale answer that arrives after a newer query', async () => {
    const slow = deferred();
    const fast = deferred();
    mockSearch.mockImplementation((q) => (q === 'as' ? slow.promise : fast.promise));
    const { result, rerender } = renderHook(({ q }) => useAdminSearch(q), { initialProps: { q: 'as' } });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    rerender({ q: 'asha' });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    expect(mockSearch).toHaveBeenCalledTimes(2);

    await act(async () => { fast.resolve(results('Newer')); });
    await settle();
    expect(result.current.results.clients[0].label).toBe('Newer');

    await act(async () => { slow.resolve(results('Stale')); });
    await settle();
    expect(result.current.results.clients[0].label).toBe('Newer');
    expect(result.current.query).toBe('asha');
  });

  it('answers a repeated query from its cache', async () => {
    const { result, rerender } = renderHook(({ q }) => useAdminSearch(q), { initialProps: { q: 'ravi' } });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    await settle();
    rerender({ q: 'meera' });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    await settle();
    rerender({ q: 'Ravi ' });
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(mockSearch).toHaveBeenCalledTimes(2);
    expect(result.current.results.clients[0].label).toBe('Client ravi');
  });

  it('reports a failed search', async () => {
    mockSearch.mockRejectedValue(new Error('Too many requests'));
    const { result } = renderHook(() => useAdminSearch('asha'));
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    await settle();
    expect(result.current.status).toBe('error');
  });
});

function Harness({ role = 'admin' }) {
  const [open, setOpen] = useState(true);
  return (
    <BoardRoot>
      <p data-testid="state">{open ? 'open' : 'closed'}</p>
      <AdminCommandPalette isOpen={open} onOpenChange={setOpen} role={role} />
    </BoardRoot>
  );
}

describe('AdminCommandPalette', () => {
  it('shows Actions and every Go to page before anything is typed', () => {
    render(<Harness />);
    const menu = screen.getByRole('menu', { name: 'Search admin' });
    expect(within(menu).getByRole('menuitem', { name: /New booking/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Leads/ })).toBeInTheDocument();
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(flatNavFor('admin').length + 1);
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it('filters Go to while typing, adds search results after the debounce, and runs one', async () => {
    render(<Harness />);
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'book' } });
    const menu = screen.getByRole('menu', { name: 'Search admin' });
    expect(within(menu).getByRole('menuitem', { name: /^Bookings(?! &)/ })).toBeInTheDocument();
    // Marketing › Bookings & slots matches too (S7.2).
    expect(within(menu).getByRole('menuitem', { name: /^Bookings & slots/ })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: /^Leads/ })).not.toBeInTheDocument();
    expect(mockSearch).not.toHaveBeenCalled();

    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    await settle();
    expect(mockSearch).toHaveBeenCalledWith('book');
    expect(screen.getByRole('menuitem', { name: /^Client book with Dr Rao/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /^Open client/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /New booking for Client book/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: /^Client book\s*98450/ }));
    expect(push).toHaveBeenCalledWith('/admin/users?open=c1');
    expect(screen.getByTestId('state')).toHaveTextContent('closed');
  });

  it('runs New booking', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('menuitem', { name: /New booking/ }));
    expect(push).toHaveBeenCalledWith('/admin/bookings?new=1');
  });

  it('opens the client of a booking result', async () => {
    render(<Harness />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'asha' } });
    await act(async () => { jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS); });
    await settle();
    fireEvent.click(screen.getByRole('menuitem', { name: /Open client/ }));
    expect(push).toHaveBeenCalledWith('/admin/users?open=c1');
  });

  it('closes on Escape', () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    expect(screen.getByTestId('state')).toHaveTextContent('closed');
  });

  it('runs the highlighted row with the keyboard', async () => {
    render(<Harness />);
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'leads' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(push).toHaveBeenCalledWith('/admin/leads');
    expect(screen.getByTestId('state')).toHaveTextContent('closed');
  });
});
