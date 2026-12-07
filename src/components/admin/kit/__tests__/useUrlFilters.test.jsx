/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';

// useSearchParams follows the live URL, the way Next's router folds
// history.replaceState into it.
jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const replace = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args) => {
    replace(...args);
    listeners.forEach((l) => l());
  };
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
  };
});

import useUrlFilters, { normalizeSchema, parseQuery, toParams, toQueryString } from '@/components/admin/kit/useUrlFilters';

const SCHEMA = {
  status: { type: 'multi', values: ['booked', 'completed', 'no_show', 'pending'] },
  session_type: { type: 'single' },
  date: { type: 'dateRange' },
  search: { type: 'text' },
  sort: { type: 'single', default: 'created_at', count: false },
};

const go = (url) => act(() => window.history.replaceState(null, '', url));
const search = () => new URLSearchParams(window.location.search);

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/bookings');
});

test('parses the URL: arrays, a date range, defaults for missing keys', () => {
  go('/admin/bookings?status=booked,no_show,bogus&dateFrom=2026-12-01&dateTo=2026-12-31&search=asha');
  const { result } = renderHook(() => useUrlFilters(SCHEMA));
  expect(result.current.filters).toEqual({
    status: ['booked', 'no_show'],
    session_type: '',
    date: { from: '2026-12-01', to: '2026-12-31' },
    search: 'asha',
    sort: 'created_at',
  });
  expect(result.current.params).toEqual({
    status: ['booked', 'no_show'],
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    search: 'asha',
    sort: 'created_at',
  });
  expect(result.current.activeCount).toBe(3);
});

test('serialize → parse round trip', () => {
  const fields = normalizeSchema(SCHEMA);
  const filters = {
    status: ['completed', 'pending'],
    session_type: 'individual',
    date: { from: '2026-01-05', to: '2026-02-01' },
    search: 'x y',
    sort: 'scheduled_date',
  };
  const qs = toQueryString(toParams(filters, fields));
  expect(qs).toContain('status=completed%2Cpending');
  expect(parseQuery(new URLSearchParams(qs), fields)).toEqual(filters);
});

test('setFilter writes the URL and leaves other query keys alone', () => {
  go('/admin/bookings?booking=b-42&open=7#top');
  const { result } = renderHook(() => useUrlFilters(SCHEMA));
  act(() => result.current.setFilter('status', ['booked', 'completed']));
  act(() => result.current.setFilter('date', { from: '2026-12-10', to: '2026-12-01' })); // swapped
  expect(search().get('status')).toBe('booked,completed');
  expect(search().get('dateFrom')).toBe('2026-12-01');
  expect(search().get('dateTo')).toBe('2026-12-10');
  expect(search().get('booking')).toBe('b-42');
  expect(search().get('open')).toBe('7');
  expect(window.location.hash).toBe('#top');
  expect(result.current.filters.status).toEqual(['booked', 'completed']);
  expect(result.current.activeCount).toBe(2);
  expect(result.current.query).toBe('status=booked%2Ccompleted&dateFrom=2026-12-01&dateTo=2026-12-10&sort=created_at');
});

test('a value back at its default leaves the URL', () => {
  const { result } = renderHook(() => useUrlFilters(SCHEMA));
  act(() => result.current.setFilters({ sort: 'scheduled_date', search: 'a' }));
  expect(search().get('sort')).toBe('scheduled_date');
  act(() => result.current.setFilters((prev) => ({ sort: 'created_at', search: `${prev.search}b` })));
  expect(search().has('sort')).toBe(false);
  expect(search().get('search')).toBe('ab');
});

test('reset clears the counted keys only; reset(keys) clears those', () => {
  go('/admin/bookings?status=pending&session_type=group&sort=scheduled_date&dateFrom=2026-12-01&booking=9');
  const { result } = renderHook(() => useUrlFilters(SCHEMA));
  expect(result.current.activeCount).toBe(3);
  act(() => result.current.reset());
  expect(result.current.activeCount).toBe(0);
  expect(window.location.search).toBe('?sort=scheduled_date&booking=9');
  act(() => result.current.reset(['sort']));
  expect(window.location.search).toBe('?booking=9');
});

test('applyParams replaces every filter; matches() compares by value', () => {
  go('/admin/bookings?search=old&session_type=group');
  const { result } = renderHook(() => useUrlFilters(SCHEMA));
  const view = { status: ['no_show'], sort: 'scheduled_date', order: 'desc' };
  expect(result.current.matches(view)).toBe(false);
  act(() => result.current.applyParams(view));
  expect(result.current.filters).toMatchObject({ status: ['no_show'], search: '', session_type: '', sort: 'scheduled_date' });
  expect(window.location.search).toBe('?status=no_show&sort=scheduled_date');
  expect(result.current.matches(view)).toBe(true);
  expect(result.current.matches({ status: ['no_show'] })).toBe(false); // sort differs
});

test('follows the URL when it changes from outside (back / a link)', () => {
  const { result } = renderHook(() => useUrlFilters(SCHEMA));
  go('/admin/bookings?status=completed&session_type=individual');
  expect(result.current.filters.status).toEqual(['completed']);
  expect(result.current.filters.session_type).toBe('individual');
});
