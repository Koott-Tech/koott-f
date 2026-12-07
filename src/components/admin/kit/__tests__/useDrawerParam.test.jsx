/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';

// useSearchParams follows the live URL, the way Next's router folds
// history.pushState / replaceState and popstate into it.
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

import useDrawerParam from '@/components/admin/kit/useDrawerParam';

const search = () => window.location.search;
const popTo = (url) =>
  act(() => {
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/bookings?status=booked');
});

test('reads the id from the URL on load', () => {
  window.history.replaceState(null, '', '/admin/bookings?booking=b9&status=booked');
  const { result } = renderHook(() => useDrawerParam('booking'));
  expect(result.current.id).toBe('b9');
  expect(result.current.isOpen).toBe(true);
});

test('open pushes one entry and keeps the filters; switching rows replaces it', () => {
  const push = jest.spyOn(window.history, 'pushState');
  const { result } = renderHook(() => useDrawerParam('booking'));
  expect(result.current.id).toBeNull();
  act(() => result.current.open('b1'));
  expect(result.current.id).toBe('b1');
  expect(search()).toBe('?status=booked&booking=b1');
  act(() => result.current.open('b2'));
  expect(search()).toBe('?status=booked&booking=b2');
  expect(push).toHaveBeenCalledTimes(1);
  push.mockRestore();
});

test('close steps back over its own entry when nothing else changed', () => {
  const back = jest.spyOn(window.history, 'back').mockImplementation(() => {});
  const { result } = renderHook(() => useDrawerParam('booking'));
  act(() => result.current.open('b1'));
  act(() => result.current.close());
  expect(result.current.id).toBeNull();
  expect(back).toHaveBeenCalledTimes(1);
  back.mockRestore();
});

test('close replaces the URL when filters changed meanwhile, or on a deep link', () => {
  const back = jest.spyOn(window.history, 'back').mockImplementation(() => {});
  const { result } = renderHook(() => useDrawerParam('booking'));
  act(() => result.current.open('b1'));
  act(() => window.history.replaceState(null, '', '/admin/bookings?status=completed&booking=b1'));
  act(() => result.current.close());
  expect(back).not.toHaveBeenCalled();
  expect(search()).toBe('?status=completed');

  window.history.replaceState(null, '', '/admin/bookings?booking=b7');
  const deep = renderHook(() => useDrawerParam('booking'));
  act(() => deep.result.current.close());
  expect(back).not.toHaveBeenCalled();
  expect(search()).toBe('');
  back.mockRestore();
});

test('the back button (URL loses the key) closes it', () => {
  const { result } = renderHook(() => useDrawerParam('booking'));
  act(() => result.current.open('b1'));
  popTo('/admin/bookings?status=booked');
  expect(result.current.id).toBeNull();
  popTo('/admin/bookings?status=booked&booking=b1');
  expect(result.current.id).toBe('b1');
});
