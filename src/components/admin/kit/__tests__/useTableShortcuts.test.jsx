/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { useTableShortcuts } from '@/components/admin/kit';

const press = (key, target = document.body, init = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

afterEach(() => {
  document.body.innerHTML = '';
});

test('calls the handler for each key and prevents the default', () => {
  const handlers = { next: jest.fn(), prev: jest.fn(), open: jest.fn(), edit: jest.fn(), search: jest.fn(), help: jest.fn() };
  renderHook(() => useTableShortcuts(handlers));
  expect(press('j').defaultPrevented).toBe(true);
  press('k');
  press('Enter');
  press('e');
  press('/');
  press('?', document.body, { shiftKey: true });
  for (const fn of Object.values(handlers)) expect(fn).toHaveBeenCalledTimes(1);
});

test('a handler returning false leaves the key alone; typing is ignored', () => {
  const next = jest.fn(() => false);
  const search = jest.fn();
  renderHook(() => useTableShortcuts({ next, search }));
  expect(press('j').defaultPrevented).toBe(false);
  expect(next).toHaveBeenCalledTimes(1);

  const input = document.createElement('input');
  document.body.appendChild(input);
  press('/', input);
  expect(search).not.toHaveBeenCalled();
});

test('uses the latest handlers, stops when disabled, and cleans up on unmount', () => {
  const first = jest.fn();
  const second = jest.fn();
  const { rerender, unmount } = renderHook(({ fn, enabled }) => useTableShortcuts({ next: fn }, { enabled }), {
    initialProps: { fn: first, enabled: true },
  });
  rerender({ fn: second, enabled: true });
  press('j');
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);

  rerender({ fn: second, enabled: false });
  press('j');
  expect(second).toHaveBeenCalledTimes(1);

  rerender({ fn: second, enabled: true });
  unmount();
  press('j');
  expect(second).toHaveBeenCalledTimes(1);
});
