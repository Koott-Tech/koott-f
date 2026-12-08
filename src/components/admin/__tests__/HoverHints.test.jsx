/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import HoverHints, { HINT_DELAY_MS, hintFor, shortcutLabel, visibleLabel } from '@/components/admin/HoverHints';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const hover = (el) => fireEvent.pointerOver(el, { pointerType: 'mouse' });

test('shortcutLabel: the Mac or the other form', () => {
  expect(shortcutLabel('Meta+K Control+K', true)).toBe('⌘K');
  expect(shortcutLabel('Meta+K Control+K', false)).toBe('Ctrl+K');
  expect(shortcutLabel('T', false)).toBe('T');
  expect(shortcutLabel('Escape', true)).toBe('Esc');
  expect(shortcutLabel('', true)).toBeNull();
});

test('only buttons without a visible label get a hint; badges and sr-only text don’t count', () => {
  render(
    <div>
      <button type="button" aria-label="Inbox, 3 unread"><svg aria-hidden /><span>3</span></button>
      <button type="button" aria-label="Close"><span className="sr-only">Close</span></button>
      <button type="button">Save</button>
    </div>,
  );
  const [inbox, close, save] = screen.getAllByRole('button');
  expect(visibleLabel(save)).toBe('Save');
  expect(hintFor(inbox)).toEqual({ label: 'Inbox, 3 unread', keys: null });
  expect(hintFor(close)).toEqual({ label: 'Close', keys: null });
  expect(hintFor(save)).toBeNull();
});

test('shows the name and shortcut after resting on the button, and hides on leave', () => {
  render(
    <>
      <HoverHints />
      <button type="button" aria-label="Quick add a task" aria-keyshortcuts="T" title="Quick add a task (press T)">
        <svg aria-hidden />
      </button>
    </>,
  );
  const btn = screen.getByRole('button', { name: 'Quick add a task' });
  hover(btn);
  // The native title is held back so two tooltips don't stack.
  expect(btn).not.toHaveAttribute('title');
  act(() => { jest.advanceTimersByTime(HINT_DELAY_MS - 1); });
  expect(screen.queryByTestId('hover-hint')).toBeNull();
  act(() => { jest.advanceTimersByTime(1); });
  const hint = screen.getByTestId('hover-hint');
  expect(hint).toHaveTextContent('Quick add a task');
  expect(hint).toHaveTextContent('T');
  fireEvent.pointerOut(btn, { relatedTarget: document.body });
  expect(screen.queryByTestId('hover-hint')).toBeNull();
  expect(btn).toHaveAttribute('title', 'Quick add a task (press T)');
});

test('touch shows nothing', () => {
  render(<><HoverHints /><button type="button" aria-label="Menu"><svg aria-hidden /></button></>);
  // jsdom has no PointerEvent: build one with pointerType set.
  const event = new Event('pointerover', { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: 'touch' });
  act(() => { screen.getByRole('button').dispatchEvent(event); });
  act(() => { jest.advanceTimersByTime(HINT_DELAY_MS); });
  expect(screen.queryByTestId('hover-hint')).toBeNull();
});
