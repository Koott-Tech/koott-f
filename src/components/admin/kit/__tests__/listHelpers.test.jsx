/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';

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
  };
});

import useCachedLoad, { cachedLoad, clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import staticList from '@/components/admin/kit/staticList';
import useUrlSearch from '@/components/admin/kit/useUrlSearch';
import useOpenParam from '@/components/admin/kit/useOpenParam';
import useUrlFilters from '@/components/admin/kit/useUrlFilters';

afterEach(() => clearCachedLoad());

/* ------------------------------------------------------------ cachedLoad */

test('cachedLoad shares one request per name + key until the window ends or force', async () => {
  const load = jest.fn(async () => 'v');
  await expect(cachedLoad('a', 1, load)).resolves.toBe('v');
  await cachedLoad('a', 1, load);
  expect(load).toHaveBeenCalledTimes(1);
  await cachedLoad('a', 2, load);
  expect(load).toHaveBeenCalledTimes(2);
  await cachedLoad('a', 1, load, { force: true });
  expect(load).toHaveBeenCalledTimes(3);
  await cachedLoad('a', 1, load, { ttl: 0 });
  expect(load).toHaveBeenCalledTimes(4);
});

test('cachedLoad does not keep failures', async () => {
  const load = jest.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue('ok');
  await expect(cachedLoad('b', 'k', load)).rejects.toThrow('down');
  await expect(cachedLoad('b', 'k', load)).resolves.toBe('ok');
  expect(load).toHaveBeenCalledTimes(2);
});

test('clearCachedLoad forgets one key, a whole name, or everything', async () => {
  const load = jest.fn(async () => 1);
  await cachedLoad('c', 'x', load);
  await cachedLoad('c', 'y', load);
  await cachedLoad('d', 'x', load);
  clearCachedLoad('c', 'x');
  await cachedLoad('c', 'x', load);
  await cachedLoad('c', 'y', load);
  expect(load).toHaveBeenCalledTimes(4);
  clearCachedLoad('c');
  await cachedLoad('c', 'y', load);
  await cachedLoad('d', 'x', load);
  expect(load).toHaveBeenCalledTimes(5);
  clearCachedLoad();
  await cachedLoad('d', 'x', load);
  expect(load).toHaveBeenCalledTimes(6);
});

/* ---------------------------------------------------------- useCachedLoad */

test('useCachedLoad loads once, reload asks again past the cache, setData edits in place', async () => {
  const load = jest.fn(async () => ({ n: load.mock.calls.length }));
  const { result } = renderHook(() => useCachedLoad('people', 'all', load));
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.hasLoaded).toBe(true));
  expect(result.current.data).toEqual({ n: 1 });

  // A second user of the same list within the window costs nothing.
  const second = renderHook(() => useCachedLoad('people', 'all', load));
  await waitFor(() => expect(second.result.current.data).toEqual({ n: 1 }));
  expect(load).toHaveBeenCalledTimes(1);

  act(() => result.current.reload());
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data).toEqual({ n: 2 }));

  act(() => result.current.setData((d) => ({ ...d, edited: true })));
  expect(result.current.data).toEqual({ n: 2, edited: true });
  // setData dropped the cached answer: the next visit asks again.
  renderHook(() => useCachedLoad('people', 'all', load));
  await waitFor(() => expect(load).toHaveBeenCalledTimes(3));
});

test('useCachedLoad keeps the last data on a failed reload and fetches nothing while disabled', async () => {
  const load = jest.fn().mockResolvedValueOnce('first').mockRejectedValueOnce(new Error('nope'));
  const { result } = renderHook(() => useCachedLoad('teams', 'all', load));
  await waitFor(() => expect(result.current.data).toBe('first'));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.error?.message).toBe('nope'));
  expect(result.current.data).toBe('first');
  expect(result.current.hasLoaded).toBe(true);

  const off = jest.fn();
  const disabled = renderHook(() => useCachedLoad('x', 'y', off, { enabled: false }));
  expect(disabled.result.current.isLoading).toBe(false);
  expect(off).not.toHaveBeenCalled();
});

/* ------------------------------------------------------------- staticList */

test('staticList: the whole array, its length as the total, never another page', () => {
  const reload = jest.fn();
  const list = staticList({ rows: [{ id: 1 }, { id: 2 }], isLoading: true, hasLoaded: true, error: new Error('x'), reload });
  expect(list).toMatchObject({ total: 2, hasMore: false, isLoadingMore: false, isLoading: false, error: null, reload });
  expect(list.rows).toHaveLength(2);
  expect(() => list.loadMore()).not.toThrow();

  const first = staticList({ rows: null, isLoading: true, hasLoaded: false });
  expect(first).toMatchObject({ rows: [], total: 0, isLoading: true, error: null });
  const failed = staticList({ isLoading: false, hasLoaded: false, error: 'down' });
  expect(failed.error).toBe('down');
});

/* ------------------------------------------------------------ useUrlSearch */

const SCHEMA = { q: { type: 'text' }, status: { type: 'single' } };

test('useUrlSearch shows typing at once and writes the URL once it holds still', () => {
  jest.useFakeTimers();
  window.history.replaceState(null, '', '/admin/people?status=x');
  const { result } = renderHook(() => {
    const f = useUrlFilters(SCHEMA);
    const [typed, setTyped] = useUrlSearch(f, 'q', 300);
    return { f, typed, setTyped };
  });
  act(() => result.current.setTyped('asha'));
  expect(result.current.typed).toBe('asha');
  expect(window.location.search).toBe('?status=x');
  act(() => jest.advanceTimersByTime(300));
  expect(window.location.search).toBe('?status=x&q=asha');
  expect(result.current.f.filters.q).toBe('asha');

  // Clear all (or a saved view) moves the URL: the box follows.
  act(() => result.current.f.reset());
  expect(result.current.typed).toBe('');
  act(() => jest.advanceTimersByTime(300));
  expect(window.location.search).toBe('');
  jest.useRealTimers();
});

test('useUrlSearch starts from the URL', () => {
  window.history.replaceState(null, '', '/admin/people?q=ravi');
  const { result } = renderHook(() => useUrlSearch(useUrlFilters(SCHEMA), 'q'));
  expect(result.current[0]).toBe('ravi');
});

/* ------------------------------------------------------------ useOpenParam */

test('useOpenParam turns ?open=<id> into the drawer key and opens it', () => {
  window.history.replaceState(null, '', '/admin/teams?q=a&open=t1');
  const open = jest.fn();
  const replace = jest.spyOn(window.history, 'replaceState');
  renderHook(() => useOpenParam('team', open));
  expect(window.location.search).toBe('?q=a&team=t1');
  expect(open).toHaveBeenCalledWith('t1');
  expect(replace).toHaveBeenCalledTimes(1);
  replace.mockRestore();
});

test('useOpenParam does nothing without ?open=', () => {
  window.history.replaceState(null, '', '/admin/teams?team=t2');
  const open = jest.fn();
  renderHook(() => useOpenParam('team', open));
  expect(window.location.search).toBe('?team=t2');
  expect(open).not.toHaveBeenCalled();
});
