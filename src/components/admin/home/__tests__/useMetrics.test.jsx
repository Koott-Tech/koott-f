/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';

const mockGetMetrics = jest.fn();
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: { getMetrics: (...a) => mockGetMetrics(...a) },
}));

import useMetrics, { METRICS_CACHE_MS, clearMetricsCache, loadMetrics } from '../useMetrics';

const answer = (from, to) => ({ success: true, data: { period: { from, to, days: 7 }, kpis: {}, funnel: {}, utilisation: [] } });
const A = { from: '2026-12-01', to: '2026-12-07' };
const B = { from: '2026-11-08', to: '2026-12-07' };

beforeEach(() => {
  clearMetricsCache();
  mockGetMetrics.mockReset().mockImplementation(async ({ from, to }) => answer(from, to));
});

test('loadMetrics: one request per period per 60 s; force skips the cache', async () => {
  let t = 1_000;
  const now = () => t;
  await loadMetrics(A, { now });
  await loadMetrics(A, { now });
  expect(mockGetMetrics).toHaveBeenCalledTimes(1);
  expect(mockGetMetrics).toHaveBeenCalledWith(A);
  await loadMetrics(B, { now });
  expect(mockGetMetrics).toHaveBeenCalledTimes(2);
  t += METRICS_CACHE_MS + 1;
  await loadMetrics(A, { now });
  expect(mockGetMetrics).toHaveBeenCalledTimes(3);
  await loadMetrics(A, { now, force: true });
  expect(mockGetMetrics).toHaveBeenCalledTimes(4);
});

test('a failure (or success: false) is not cached', async () => {
  mockGetMetrics.mockResolvedValueOnce({ success: false, message: 'Dates must be YYYY-MM-DD.' });
  await expect(loadMetrics(A)).rejects.toThrow('Dates must be YYYY-MM-DD.');
  mockGetMetrics.mockRejectedValueOnce(new Error('offline'));
  await expect(loadMetrics(A)).rejects.toThrow('offline');
  await expect(loadMetrics(A)).resolves.toMatchObject({ period: { from: A.from } });
  expect(mockGetMetrics).toHaveBeenCalledTimes(3);
});

test('the hook shows only the current period, and reuses the cache when switching back', async () => {
  const { result, rerender } = renderHook((range) => useMetrics(range), { initialProps: A });
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data?.period.from).toBe(A.from));

  rerender(B);
  // Never the last period's numbers while the new one loads.
  expect(result.current.data).toBeNull();
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data?.period.from).toBe(B.from));

  rerender(A);
  await waitFor(() => expect(result.current.data?.period.from).toBe(A.from));
  expect(mockGetMetrics).toHaveBeenCalledTimes(2);
});

test('an error, then reload() asks again past the cache', async () => {
  mockGetMetrics.mockRejectedValueOnce(new Error('Too many requests'));
  const { result } = renderHook(() => useMetrics(A));
  await waitFor(() => expect(result.current.error?.message).toBe('Too many requests'));
  expect(result.current.data).toBeNull();
  act(() => result.current.reload());
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.data?.period.from).toBe(A.from));
  expect(mockGetMetrics).toHaveBeenCalledTimes(2);
});
