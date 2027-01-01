/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { joinState, nextTick, useJoinWindow } from '../useJoinWindow';

// The session card's times (Figma 10946:9917, 10946:10126; 1 Jan 2027): green from an hour
// before, Join from 10 minutes before until it ends.
const AT = new Date('2027-01-01T19:00:00+05:30');
const END = AT.getTime() + 50 * 60_000;
const on = (min) => AT.getTime() + min * 60_000;

test.each([
  [-61, { phase: 'later', joinable: false }],
  [-60, { phase: 'soon', minutes: 60, opensIn: 50, joinable: false }],
  [-40, { phase: 'soon', minutes: 40, opensIn: 30, joinable: false }],
  [-10.5, { phase: 'soon', minutes: 11, opensIn: 1, joinable: false }],
  [-10, { phase: 'open', minutes: 10, joinable: true }],
  [-8, { phase: 'open', minutes: 8, joinable: true }],
  [0, { phase: 'started', minutes: 0, joinable: true }],
  [2.5, { phase: 'started', minutes: 2, joinable: true }],
  [50, { phase: 'over', joinable: false }],
])('%s minutes from the start', (min, want) => {
  expect(joinState(AT, END, on(min))).toMatchObject(want);
});

test('no date: nothing to join', () => {
  expect(joinState(null)).toMatchObject({ phase: 'later', joinable: false });
  expect(nextTick(null, null, Date.now())).toBeNull();
});

test('nothing runs until the last hour, then on the whole minute, and not after the end', () => {
  expect(nextTick(AT, END, on(-90))).toBe(30 * 60_000);
  expect(nextTick(AT, END, on(-40.5))).toBe(30_000);
  expect(nextTick(AT, END, on(2.25))).toBe(45_000);
  expect(nextTick(AT, END, on(51))).toBeNull();
});

test('a page left open counts down and turns Join on', () => {
  jest.useFakeTimers({ now: on(-12) });
  const { result, unmount } = renderHook(() => useJoinWindow(AT, END));
  expect(result.current).toMatchObject({ phase: 'soon', opensIn: 2 });
  act(() => { jest.advanceTimersByTime(2 * 60_000 + 200); });
  expect(result.current).toMatchObject({ phase: 'open', minutes: 10, joinable: true });
  act(() => { jest.advanceTimersByTime(12 * 60_000); });
  expect(result.current).toMatchObject({ phase: 'started', minutes: 2 });
  unmount();
  jest.useRealTimers();
});
