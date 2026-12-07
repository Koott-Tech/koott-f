/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';

const mockGetNavCounts = jest.fn();
jest.mock('../../backendApi', () => ({ adminApi: { getNavCounts: (...args) => mockGetNavCounts(...args) } }));

import {
  NAV_COUNTS_INTERVAL_MS,
  NAV_COUNTS_MIN_GAP_MS,
  normalizeNavCounts,
  useNavCounts,
} from '@/lib/admin/useNavCounts';

let visibility = 'visible';
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });

const ok = (data) => Promise.resolve({ success: true, data });
const full = { tasksOpen: 3, inboxUnread: 2, rescheduleRequests: 0, leadsToCall: 7, sessionsToMark: 1 };

// Let the awaited request settle inside act().
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => {
  jest.useFakeTimers();
  visibility = 'visible';
  mockGetNavCounts.mockReset();
  mockGetNavCounts.mockImplementation(() => ok(full));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('normalizeNavCounts', () => {
  it('keeps numbers and turns failed or unknown counts into null', () => {
    expect(normalizeNavCounts({ tasksOpen: 4, inboxUnread: null, leadsToCall: 'x', extra: 9 })).toEqual({
      tasksOpen: 4, inboxUnread: null, rescheduleRequests: null, leadsToCall: null, sessionsToMark: null,
    });
  });
});

describe('useNavCounts', () => {
  it('fetches on mount and keeps a failed count as null', async () => {
    mockGetNavCounts.mockImplementation(() => ok({ ...full, leadsToCall: null }));
    const { result } = renderHook(() => useNavCounts('admin'));
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(1);
    expect(result.current.counts).toEqual({ ...full, leadsToCall: null });
  });

  it('polls every 60 seconds while visible, and pauses while the tab is hidden', async () => {
    renderHook(() => useNavCounts('superadmin'));
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(1);

    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_INTERVAL_MS - 1); });
    expect(mockGetNavCounts).toHaveBeenCalledTimes(1);
    await act(async () => { jest.advanceTimersByTime(1); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(2);

    visibility = 'hidden';
    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_INTERVAL_MS * 5); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(2);

    // Showing the tab again fetches at once and restarts the clock.
    visibility = 'visible';
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(3);
  });

  it('refreshes on window focus, but not within 30 seconds of the last fetch', async () => {
    renderHook(() => useNavCounts('admin'));
    await flush();
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(1);

    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_MIN_GAP_MS); });
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(2);

    // The focus fetch moved the 60-second clock, so nothing fires 30 s later.
    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_MIN_GAP_MS); });
    expect(mockGetNavCounts).toHaveBeenCalledTimes(2);
  });

  it('keeps the last counts when a fetch fails', async () => {
    const { result } = renderHook(() => useNavCounts('admin'));
    await flush();
    mockGetNavCounts.mockImplementation(() => Promise.reject(new Error('Too many requests')));
    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_INTERVAL_MS); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(2);
    expect(result.current.counts).toEqual(full);
  });

  it('refresh() fetches at once', async () => {
    const { result } = renderHook(() => useNavCounts('admin'));
    await flush();
    await act(async () => { result.current.refresh(); });
    await flush();
    expect(mockGetNavCounts).toHaveBeenCalledTimes(2);
  });

  it('makes no requests for other roles or while auth loads', async () => {
    const { result, rerender } = renderHook(({ role }) => useNavCounts(role), { initialProps: { role: undefined } });
    rerender({ role: 'psychologist' });
    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_INTERVAL_MS * 3); });
    window.dispatchEvent(new Event('focus'));
    expect(mockGetNavCounts).not.toHaveBeenCalled();
    expect(result.current.counts).toEqual({});
  });

  it('stops polling on unmount', async () => {
    const { unmount } = renderHook(() => useNavCounts('admin'));
    await flush();
    unmount();
    await act(async () => { jest.advanceTimersByTime(NAV_COUNTS_INTERVAL_MS * 3); });
    window.dispatchEvent(new Event('focus'));
    expect(mockGetNavCounts).toHaveBeenCalledTimes(1);
  });
});
