/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';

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

import {
  DEFAULT_RANGE,
  RANGE_STORE,
  mergeRangeIntoSearch,
  normalizeRange,
  parseRange,
  readStoredRange,
  reportHref,
  sectionHref,
  sectionPath,
  serializeRange,
  storeRange,
  toResolveInput,
  withRange,
} from '../analyticsRange';
import useAnalyticsRange from '../useAnalyticsRange';
import { resolve } from '../../../marketing/dateRange';

const go = (url) => window.history.replaceState(null, '', url);
const params = () => Object.fromEntries(new URLSearchParams(window.location.search));

beforeEach(() => {
  sessionStorage.clear();
  go('/marketing');
});

describe('parse and serialize', () => {
  test('a query with no range keys names nothing', () => {
    expect(parseRange('')).toBeNull();
    expect(parseRange('section=reports&booking=1')).toBeNull();
  });

  test('reads range, compare and env; bad values fall back to the defaults', () => {
    expect(parseRange('range=last7&compare=year&env=staging')).toEqual({ range: 'last7', compare: 'year', env: 'staging', from: null, to: null });
    expect(parseRange('range=forever&compare=never&env=moon')).toEqual(DEFAULT_RANGE);
    expect(parseRange(new URLSearchParams('compare=none'))).toEqual({ ...DEFAULT_RANGE, compare: 'none' });
  });

  test('a custom range keeps its dates, and needs both', () => {
    expect(parseRange('range=custom&from=2026-11-01&to=2026-11-30')).toMatchObject({ range: 'custom', from: '2026-11-01', to: '2026-11-30' });
    expect(parseRange('range=custom&from=2026-11-01')).toEqual(DEFAULT_RANGE);
    expect(parseRange('range=custom&from=nope&to=2026-11-30')).toEqual(DEFAULT_RANGE);
    // Dates only count with range=custom.
    expect(parseRange('range=last7&from=2026-11-01&to=2026-11-30')).toMatchObject({ from: null, to: null });
  });

  test('the old dashboard’s stored shape still reads', () => {
    expect(normalizeRange({ preset: 'this_month', compare: 'year' })).toMatchObject({ range: 'this_month', compare: 'year', env: 'production' });
  });

  test('serializes in a fixed order, always explicit', () => {
    expect(serializeRange(DEFAULT_RANGE)).toBe('range=last30&compare=previous&env=production');
    expect(serializeRange({ range: 'custom', from: '2026-11-01', to: '2026-11-30', compare: 'none', env: 'staging' })).toBe(
      'range=custom&from=2026-11-01&to=2026-11-30&compare=none&env=staging',
    );
    const sel = { range: 'last90', compare: 'year', env: 'development' };
    expect(parseRange(serializeRange(sel))).toEqual(normalizeRange(sel));
  });

  test('links carry the range and keep their own keys', () => {
    expect(withRange('/marketing/traffic', { range: 'last7' })).toBe('/marketing/traffic?range=last7&compare=previous&env=production');
    expect(mergeRangeIntoSearch('?range=today&section=ops&from=2026-01-01', { range: 'yesterday' })).toBe('section=ops&range=yesterday&compare=previous&env=production');
    expect(reportHref('traffic-sources', DEFAULT_RANGE)).toBe('/marketing/reports/traffic-sources?range=last30&compare=previous&env=production');
    expect(reportHref('realtime', DEFAULT_RANGE)).toBe('/marketing/real-time?range=last30&compare=previous&env=production');
    expect(sectionHref('live', { range: 'last7' })).toBe('/marketing/live?range=last7&compare=previous&env=production');
  });

  test('every old ?section= key has a page', () => {
    expect(sectionPath('reports')).toBe('/marketing/reports');
    expect(sectionPath('ops')).toBe('/marketing/bookings');
    expect(sectionPath('pages')).toBe('/marketing/pages');
    expect(sectionPath('live')).toBe('/marketing/live');
    expect(sectionPath('report:realtime')).toBe('/marketing/real-time');
    expect(sectionPath('report:booking-funnel')).toBe('/marketing/reports/booking-funnel');
    expect(sectionPath('')).toBe('/marketing/reports');
    expect(sectionPath('nonsense')).toBe('/marketing/reports');
  });

  test('resolves through dateRange.js', () => {
    const d = resolve(toResolveInput({ range: 'last7', compare: 'previous' }), '2026-12-08');
    expect(d).toMatchObject({ from: '2026-12-02', to: '2026-12-08', prevFrom: '2026-11-25', prevTo: '2026-12-01' });
  });

  test('sessionStorage round trip, tolerant of junk', () => {
    storeRange({ range: 'last7', compare: 'year', env: 'staging' });
    expect(readStoredRange()).toEqual({ range: 'last7', compare: 'year', env: 'staging', from: null, to: null });
    sessionStorage.setItem(RANGE_STORE, '{not json');
    expect(readStoredRange()).toBeNull();
  });
});

describe('useAnalyticsRange', () => {
  test('the URL wins, and is remembered for the session', () => {
    go('/marketing?range=last7&compare=year&env=production');
    const { result } = renderHook(() => useAnalyticsRange());
    expect(result.current.sel).toMatchObject({ range: 'last7', compare: 'year' });
    expect(result.current.ready).toBe(true);
    expect(readStoredRange()).toMatchObject({ range: 'last7', compare: 'year' });
  });

  test('with nothing in the URL or the session: the default, written into the URL', () => {
    const { result } = renderHook(() => useAnalyticsRange());
    expect(result.current.sel).toEqual(DEFAULT_RANGE);
    expect(params()).toEqual({ range: 'last30', compare: 'previous', env: 'production' });
  });

  test('setSel writes the URL with replaceState and keeps other keys', () => {
    go('/marketing?section=x');
    const replace = jest.spyOn(window.history, 'replaceState');
    const push = jest.spyOn(window.history, 'pushState');
    const { result } = renderHook(() => useAnalyticsRange());
    act(() => result.current.setSel({ range: 'custom', from: '2026-11-01', to: '2026-11-15' }));
    expect(params()).toEqual({ section: 'x', range: 'custom', from: '2026-11-01', to: '2026-11-15', compare: 'previous', env: 'production' });
    expect(result.current.query).toBe('range=custom&from=2026-11-01&to=2026-11-15&compare=previous&env=production');
    expect(replace).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    replace.mockRestore();
    push.mockRestore();
  });

  test('carries over: a page opened without a range gets the last one', () => {
    const first = renderHook(() => useAnalyticsRange());
    act(() => first.result.current.setSel({ range: 'last90', env: 'staging' }));
    first.unmount();
    // A sidebar link: no query.
    go('/marketing/traffic');
    const { result } = renderHook(() => useAnalyticsRange());
    expect(result.current.sel).toMatchObject({ range: 'last90', env: 'staging' });
    expect(params()).toEqual({ range: 'last90', compare: 'previous', env: 'staging' });
  });

  test('follows the URL when it changes (back / forward)', () => {
    const { result } = renderHook(() => useAnalyticsRange());
    act(() => {
      window.history.pushState(null, '', '/marketing?range=yesterday&compare=none&env=production');
    });
    expect(result.current.sel).toMatchObject({ range: 'yesterday', compare: 'none' });
  });
});
