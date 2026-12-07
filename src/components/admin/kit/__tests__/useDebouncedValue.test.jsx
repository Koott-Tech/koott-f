/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { useDebouncedValue } from '@/components/admin/kit';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('updates only once the value has held still for the delay', () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), { initialProps: { value: 'a' } });
  expect(result.current).toBe('a');
  rerender({ value: 'ab' });
  act(() => jest.advanceTimersByTime(200));
  rerender({ value: 'abc' });
  act(() => jest.advanceTimersByTime(200));
  expect(result.current).toBe('a'); // still typing
  act(() => jest.advanceTimersByTime(100));
  expect(result.current).toBe('abc'); // 'ab' was never emitted
});

test('defaults to 300 ms', () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value), { initialProps: { value: 1 } });
  rerender({ value: 2 });
  act(() => jest.advanceTimersByTime(299));
  expect(result.current).toBe(1);
  act(() => jest.advanceTimersByTime(1));
  expect(result.current).toBe(2);
});
