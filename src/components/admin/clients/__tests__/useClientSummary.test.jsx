/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';

const mockGet = jest.fn();
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: { getClientSummary: (...a) => mockGet(...a) },
}));

import useClientSummary, { clearClientSummaryCache, loadClientSummary } from '../useClientSummary';

const summary = (over = {}) => ({
  client: { id: 'c1', userId: 'u1', name: 'Asha Menon', phone: '+919999999999', email: 'asha@example.com', createdAt: '2026-01-01' },
  stats: { sessions: 3, completed: 2, paid: 2, paidAmount: 3000, noShows: 0, cancelled: 1 },
  nextSession: null,
  packages: [],
  recentSessions: [],
  payments: [],
  notes: [],
  leadSource: null,
  timeline: [],
  ...over,
});

beforeEach(() => {
  clearClientSummaryCache();
  mockGet.mockReset().mockResolvedValue(summary());
});

test('loads the summary once and reuses it within 30 s, under either id', async () => {
  const { result } = renderHook(() => useClientSummary('c1'));
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data?.client.name).toBe('Asha Menon'));
  expect(mockGet).toHaveBeenCalledTimes(1);
  expect(mockGet).toHaveBeenCalledWith('c1');

  // Reopened by clients.id or by users.id: no new request (each one logs a view).
  const again = renderHook(() => useClientSummary('c1'));
  const byUser = renderHook(() => useClientSummary('u1'));
  await waitFor(() => expect(again.result.current.data).not.toBeNull());
  await waitFor(() => expect(byUser.result.current.data).not.toBeNull());
  expect(mockGet).toHaveBeenCalledTimes(1);
});

test('asks again once the 30 s are up', async () => {
  let t = 1_000_000;
  const now = () => t;
  await loadClientSummary('c1', { now });
  await loadClientSummary('c1', { now });
  expect(mockGet).toHaveBeenCalledTimes(1);
  t += 30_001;
  await loadClientSummary('c1', { now });
  expect(mockGet).toHaveBeenCalledTimes(2);
});

test('does nothing while disabled or without an id', async () => {
  const { result, rerender } = renderHook(({ id, enabled }) => useClientSummary(id, { enabled }), {
    initialProps: { id: 'c1', enabled: false },
  });
  rerender({ id: null, enabled: true });
  await act(async () => {});
  expect(mockGet).not.toHaveBeenCalled();
  expect(result.current).toMatchObject({ data: null, error: null, isLoading: false });
});

test('an error is shown, not cached, and reload() asks again', async () => {
  const err = Object.assign(new Error('Client not found.'), { status: 404 });
  mockGet.mockRejectedValueOnce(err);
  const { result } = renderHook(() => useClientSummary('c9'));
  await waitFor(() => expect(result.current.error).toBe(err));
  expect(result.current.isLoading).toBe(false);

  act(() => result.current.reload());
  expect(result.current.error).toBeNull();
  await waitFor(() => expect(result.current.data?.client.id).toBe('c1'));
  expect(mockGet).toHaveBeenCalledTimes(2);
});

test('a new id never shows the previous client', async () => {
  mockGet.mockImplementation((id) =>
    Promise.resolve(summary({ client: { id, userId: `u-${id}`, name: id === 'c1' ? 'Asha' : 'Ravi' } })),
  );
  const { result, rerender } = renderHook(({ id }) => useClientSummary(id), { initialProps: { id: 'c1' } });
  await waitFor(() => expect(result.current.data?.client.name).toBe('Asha'));
  rerender({ id: 'c2' });
  expect(result.current.data).toBeNull();
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data?.client.name).toBe('Ravi'));
});

test('a changed reloadKey skips the cache; opening another client does not', async () => {
  const { result, rerender } = renderHook(({ id, k }) => useClientSummary(id, { reloadKey: k }), {
    initialProps: { id: 'c1', k: 0 },
  });
  await waitFor(() => expect(result.current.data).not.toBeNull());
  rerender({ id: 'c1', k: 1 });
  await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
  expect(result.current.data).not.toBeNull(); // kept on screen meanwhile
  rerender({ id: 'u1', k: 1 });
  await act(async () => {});
  expect(mockGet).toHaveBeenCalledTimes(2);
});
