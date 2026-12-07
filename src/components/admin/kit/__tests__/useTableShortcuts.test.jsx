/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { useTableShortcuts } from '@/components/admin/kit';
import { isTypingTarget } from '@/components/admin/kit/useTableShortcuts';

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

describe('isTypingTarget', () => {
  const make = (html) => {
    document.body.innerHTML = html;
    return document.body.querySelector('[data-t]');
  };

  test.each([
    ['<input data-t>'],
    ['<input data-t type="text">'],
    ['<input data-t type="search">'],
    ['<input data-t type="email">'],
    ['<input data-t type="number">'],
    ['<textarea data-t></textarea>'],
    ['<select data-t><option>a</option></select>'],
    ['<div data-t contenteditable="true"></div>'],
    ['<div data-t role="combobox"></div>'],
  ])('%s blocks the list keys', (html) => {
    expect(isTypingTarget(make(html))).toBe(true);
  });

  test.each([
    ['<input data-t type="checkbox">'],
    ['<input data-t type="radio">'],
    ['<input data-t type="button">'],
    ['<input data-t type="submit">'],
    ['<input data-t type="reset">'],
    ['<input data-t type="range">'],
    ['<input data-t type="color">'],
    ['<input data-t type="file">'],
    ['<button data-t>Go</button>'],
    ['<label><input data-t type="checkbox" role="switch"> On</label>'],
  ])('%s does not', (html) => {
    expect(isTypingTarget(make(html))).toBe(false);
  });

  test('j/k work from a filter checkbox; Enter there does not open a row', () => {
    const handlers = { next: jest.fn(), prev: jest.fn(), open: jest.fn() };
    renderHook(() => useTableShortcuts(handlers));
    const box = make('<input data-t type="checkbox">');
    expect(press('j', box).defaultPrevented).toBe(true);
    press('k', box);
    press('Enter', box);
    expect(handlers.next).toHaveBeenCalledTimes(1);
    expect(handlers.prev).toHaveBeenCalledTimes(1);
    expect(handlers.open).not.toHaveBeenCalled();
  });

  test('a checkbox inside a menu, listbox or dialog still blocks', () => {
    const next = jest.fn();
    renderHook(() => useTableShortcuts({ next }));
    for (const role of ['menu', 'listbox', 'dialog']) {
      document.body.innerHTML = `<div role="${role}"><input data-t type="checkbox"></div>`;
      press('j', document.body.querySelector('[data-t]'));
    }
    expect(next).not.toHaveBeenCalled();
  });
});
