/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';

const mockApi = {
  getTherapistsSummary: jest.fn(),
  getTherapistGroups: jest.fn(),
  getWorkingHours: jest.fn(),
};
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }),
}));

import useTherapistsData, { clearTherapistCaches, loadWorkingHours, useLoader } from '../therapistsData';

const SUMMARY = {
  success: true,
  data: {
    therapists: [{ name: 'Asha Menon', psychologist: { id: 'p1', designation: 'Psychologist' }, bookingsCount: 2 }],
    summary: { unassignedBookings: 1 },
  },
};
const GROUPS = {
  success: true,
  data: { ready: true, groups: [{ id: 'g1', name: 'Group A' }], therapists: [{ id: 'p1', groupId: 'g1', active: true }] },
};

beforeEach(() => {
  clearTherapistCaches();
  Object.values(mockApi).forEach((fn) => fn.mockReset());
  mockApi.getTherapistsSummary.mockResolvedValue(SUMMARY);
  mockApi.getTherapistGroups.mockResolvedValue(GROUPS);
});

test('loads the range and the groups once, joins them, and reuses them within 30 s', async () => {
  const params = { dateFrom: '2026-12-01', dateTo: '2026-12-31' };
  const { result } = renderHook(() => useTherapistsData(params));
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
  expect(result.current.rows[0]).toMatchObject({ id: 'p1', groupId: 'g1', active: true });
  expect(result.current.groupsReady).toBe(true);
  expect(result.current.summary).toEqual({ unassignedBookings: 1 });
  expect(mockApi.getTherapistsSummary).toHaveBeenCalledWith(params);

  const again = renderHook(() => useTherapistsData({ dateTo: '2026-12-31', dateFrom: '2026-12-01' }));
  await waitFor(() => expect(again.result.current.rows).toHaveLength(1));
  expect(mockApi.getTherapistsSummary).toHaveBeenCalledTimes(1);
  expect(mockApi.getTherapistGroups).toHaveBeenCalledTimes(1);

  // reload() asks again, past the cache.
  act(() => result.current.reload());
  await waitFor(() => expect(mockApi.getTherapistsSummary).toHaveBeenCalledTimes(2));
  expect(mockApi.getTherapistGroups).toHaveBeenCalledTimes(2);
});

test('without the groups list (Operations) rows still load, with no group or status', async () => {
  mockApi.getTherapistGroups.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  const { result } = renderHook(() => useTherapistsData({}));
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
  await waitFor(() => expect(result.current.groupsFailed).toBe(true));
  expect(result.current.groupsReady).toBe(false);
  expect(result.current.rows[0].active).toBeNull();
});

test('patchRow keeps an inline group move over the loaded rows', async () => {
  const { result } = renderHook(() => useTherapistsData({}));
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
  act(() => result.current.patchRow('p1', { groupId: null }));
  expect(result.current.rows[0].groupId).toBeNull();
});

test('a failed summary shows the error and is not cached', async () => {
  mockApi.getTherapistsSummary.mockResolvedValueOnce({ success: false, message: 'Down' });
  const { result } = renderHook(() => useTherapistsData({}));
  await waitFor(() => expect(result.current.error?.message).toBe('Down'));
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
});

test('useLoader: one cached load per key, reload() goes past the cache', async () => {
  mockApi.getWorkingHours.mockResolvedValue({ data: { workingHours: { days: { mon: [] } }, isCustom: true } });
  const { result, rerender } = renderHook(({ id }) => useLoader(loadWorkingHours, id), { initialProps: { id: 'p1' } });
  await waitFor(() => expect(result.current.data?.isCustom).toBe(true));
  rerender({ id: 'p1' });
  expect(mockApi.getWorkingHours).toHaveBeenCalledTimes(1);
  act(() => result.current.reload());
  await waitFor(() => expect(mockApi.getWorkingHours).toHaveBeenCalledTimes(2));
  const off = renderHook(() => useLoader(loadWorkingHours, null));
  expect(off.result.current.isLoading).toBe(false);
});

test('useLoader: closed and opened again, it waits for the new answer and never shows the old one', async () => {
  mockApi.getWorkingHours.mockResolvedValue({ data: { workingHours: { days: {} }, isCustom: true } });
  const { result, rerender } = renderHook(({ id }) => useLoader(loadWorkingHours, id), { initialProps: { id: 'p1' } });
  await waitFor(() => expect(result.current.data?.isCustom).toBe(true));
  rerender({ id: null });
  clearTherapistCaches();
  mockApi.getWorkingHours.mockResolvedValue({ data: { workingHours: { days: {} }, isCustom: false } });
  rerender({ id: 'p1' });
  expect(result.current).toMatchObject({ data: null, isLoading: true });
  await waitFor(() => expect(result.current.data?.isCustom).toBe(false));
});
