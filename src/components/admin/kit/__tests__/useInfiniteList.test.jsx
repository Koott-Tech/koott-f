/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import { readPage, stableKey, useInfiniteList } from '@/components/admin/kit';

const ROWS = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `Row ${i + 1}` }));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const serve = (data = ROWS) =>
  jest.fn(async ({ page, limit }) => ({ rows: data.slice((page - 1) * limit, page * limit), total: data.length }));

test('loads the first page with total and hasMore', async () => {
  const fetchPage = serve();
  const { result } = renderHook(() => useInfiniteList({ fetchPage, pageSize: 50, params: { q: '' } }));
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 50, params: { q: '' } }));
  expect(result.current.rows).toHaveLength(50);
  expect(result.current.total).toBe(120);
  expect(result.current.hasMore).toBe(true);
});

test('loadMore appends pages until everything is loaded', async () => {
  const fetchPage = serve();
  const { result } = renderHook(() => useInfiniteList({ fetchPage, pageSize: 50, params: {} }));
  await waitFor(() => expect(result.current.rows).toHaveLength(50));
  await act(async () => { await result.current.loadMore(); });
  expect(result.current.rows).toHaveLength(100);
  expect(result.current.rows[50].id).toBe(51);
  await act(async () => { await result.current.loadMore(); });
  expect(result.current.rows).toHaveLength(120);
  expect(result.current.hasMore).toBe(false);
  await act(async () => { await result.current.loadMore(); });
  expect(fetchPage).toHaveBeenCalledTimes(3);
});

test('without a total, hasMore follows whether the page came back full', async () => {
  const fetchPage = jest.fn(async ({ page }) => ({ rows: page === 1 ? ROWS.slice(0, 10) : ROWS.slice(10, 14) }));
  const { result } = renderHook(() => useInfiniteList({ fetchPage, pageSize: 10, params: {} }));
  await waitFor(() => expect(result.current.rows).toHaveLength(10));
  expect(result.current.total).toBeNull();
  expect(result.current.hasMore).toBe(true);
  await act(async () => { await result.current.loadMore(); });
  expect(result.current.rows).toHaveLength(14);
  expect(result.current.hasMore).toBe(false);
});

test('a params change starts again from page 1; an equal params object does not', async () => {
  const fetchPage = serve();
  const { result, rerender } = renderHook(({ params }) => useInfiniteList({ fetchPage, pageSize: 50, params }), {
    initialProps: { params: { status: 'a', q: '' } },
  });
  await waitFor(() => expect(result.current.rows).toHaveLength(50));
  await act(async () => { await result.current.loadMore(); });
  expect(result.current.rows).toHaveLength(100);

  rerender({ params: { q: '', status: 'a' } }); // same values, new object
  expect(fetchPage).toHaveBeenCalledTimes(2);

  rerender({ params: { status: 'b', q: '' } });
  expect(result.current.rows).toEqual([]);
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, params: { status: 'b', q: '' } }));
  expect(result.current.rows).toHaveLength(50);
});

test('a response for params that have since changed is ignored', async () => {
  const slow = deferred();
  const fetchPage = jest.fn(({ params, signal }) =>
    params.q === 'old' ? slow.promise : Promise.resolve({ rows: [{ id: 'new' }], total: 1, signal }));
  const { result, rerender } = renderHook(({ params }) => useInfiniteList({ fetchPage, params }), {
    initialProps: { params: { q: 'old' } },
  });
  const firstSignal = fetchPage.mock.calls[0][0].signal;
  rerender({ params: { q: 'new' } });
  await waitFor(() => expect(result.current.rows).toEqual([{ id: 'new' }]));
  expect(firstSignal.aborted).toBe(true);
  await act(async () => { slow.resolve({ rows: [{ id: 'old' }], total: 1 }); });
  expect(result.current.rows).toEqual([{ id: 'new' }]);
  expect(result.current.total).toBe(1);
});

test('a loadMore that lands after a params change is ignored', async () => {
  const page2 = deferred();
  const fetchPage = jest.fn(({ page, params }) =>
    page === 2 ? page2.promise : Promise.resolve({ rows: [{ id: `${params.q}-1` }], total: 5 }));
  const { result, rerender } = renderHook(({ params }) => useInfiniteList({ fetchPage, pageSize: 1, params }), {
    initialProps: { params: { q: 'a' } },
  });
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
  let pending;
  act(() => { pending = result.current.loadMore(); });
  rerender({ params: { q: 'b' } });
  await waitFor(() => expect(result.current.rows).toEqual([{ id: 'b-1' }]));
  await act(async () => { page2.resolve({ rows: [{ id: 'a-2' }], total: 5 }); await pending; });
  expect(result.current.rows).toEqual([{ id: 'b-1' }]);
});

test('errors surface, and setRows edits rows in place', async () => {
  const fetchPage = jest.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue({ rows: [{ id: 1, s: 'x' }], total: 1 });
  const { result } = renderHook(() => useInfiniteList({ fetchPage, params: {} }));
  await waitFor(() => expect(result.current.error?.message).toBe('down'));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.rows).toEqual([{ id: 1, s: 'x' }]));
  expect(result.current.error).toBeNull();
  act(() => result.current.setRows((rs) => rs.map((r) => ({ ...r, s: 'y' }))));
  expect(result.current.rows[0].s).toBe('y');
});

test('readPage and stableKey', () => {
  expect(readPage({ data: { users: [{ id: 1 }], pagination: { total: 9 } } }, 'users')).toEqual({ rows: [{ id: 1 }], total: 9 });
  expect(readPage({ data: { items: [] } })).toEqual({ rows: [], total: null });
  expect(stableKey({ b: 1, a: 2 })).toBe(stableKey({ a: 2, b: 1 }));
});
