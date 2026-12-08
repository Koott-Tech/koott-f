/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; } }));

import useUndoable, { UNDO_GRACE_MS, UNDO_MS } from '@/components/admin/kit/useUndoable';

const undoButton = () => mockToast.success.mock.calls[0][1].actions[0];

beforeEach(() => {
  jest.useFakeTimers();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
});
afterEach(() => jest.useRealTimers());

test('runs the action at once and shows an Undo toast for 15 s, saying how to undo', async () => {
  const action = jest.fn().mockResolvedValue({ id: 1 });
  const { result } = renderHook(() => useUndoable(action, jest.fn(), { message: 'Marked no-show' }));
  let out;
  await act(async () => { out = await result.current('b1'); });
  expect(action).toHaveBeenCalledWith('b1');
  expect(out).toMatchObject({ ok: true, result: { id: 1 } });
  expect(mockToast.success).toHaveBeenCalledWith('Marked no-show', expect.objectContaining({ duration: UNDO_MS, description: expect.stringMatching(/^Undo within 15 seconds, or press (⌘Z|Ctrl\+Z)\.$/) }));
  expect(undoButton().label).toBe('Undo');
});

test('Undo within the window calls inverse and the optimistic rollback', async () => {
  const inverse = jest.fn().mockResolvedValue();
  const apply = jest.fn();
  const rollback = jest.fn();
  const { result } = renderHook(() =>
    useUndoable(jest.fn().mockResolvedValue('prev'), inverse, { message: 'Saved', apply, rollback }));
  await act(async () => { await result.current('x'); });
  expect(apply).toHaveBeenCalledWith('x');
  act(() => { jest.advanceTimersByTime(7999); });
  await act(async () => { await undoButton().onClick(); });
  expect(rollback).toHaveBeenCalledWith('x');
  expect(inverse).toHaveBeenCalledWith('prev', 'x');
  await act(async () => { await undoButton().onClick(); });
  expect(inverse).toHaveBeenCalledTimes(1);
});

test('no undo once the toast has left', async () => {
  const inverse = jest.fn();
  const { result } = renderHook(() => useUndoable(jest.fn().mockResolvedValue(1), inverse, { timeout: 8000 }));
  await act(async () => { await result.current(); });
  act(() => { mockToast.success.mock.calls[0][1].onDismiss(); });
  await act(async () => { await undoButton().onClick(); });
  expect(inverse).not.toHaveBeenCalled();
});

test('a toast held open (hovered) keeps Undo working past the timeout, up to a cap', async () => {
  const inverse = jest.fn().mockResolvedValue();
  const { result } = renderHook(() => useUndoable(jest.fn().mockResolvedValue(1), inverse, { timeout: 8000 }));
  await act(async () => { await result.current(); });
  act(() => { jest.advanceTimersByTime(8000 + UNDO_GRACE_MS - 1); });
  await act(async () => { await undoButton().onClick(); });
  expect(inverse).toHaveBeenCalledTimes(1);
});

test('no undo after the cap', async () => {
  const inverse = jest.fn();
  const { result } = renderHook(() => useUndoable(jest.fn().mockResolvedValue(1), inverse, { timeout: 8000 }));
  await act(async () => { await result.current(); });
  act(() => { jest.advanceTimersByTime(8000 + UNDO_GRACE_MS); });
  await act(async () => { await undoButton().onClick(); });
  expect(inverse).not.toHaveBeenCalled();
});

test('a failing action rolls back and shows an error toast', async () => {
  const apply = jest.fn();
  const rollback = jest.fn();
  const inverse = jest.fn();
  const { result } = renderHook(() =>
    useUndoable(jest.fn().mockRejectedValue(new Error('boom')), inverse, { apply, rollback }));
  let out;
  await act(async () => { out = await result.current('r'); });
  expect(out.ok).toBe(false);
  expect(apply).toHaveBeenCalledWith('r');
  expect(rollback).toHaveBeenCalledWith('r');
  expect(mockToast.error).toHaveBeenCalledWith(expect.any(String), { description: 'boom' });
  expect(mockToast.success).not.toHaveBeenCalled();
  expect(inverse).not.toHaveBeenCalled();
});

test('a failing inverse re-applies the change and shows an error', async () => {
  const apply = jest.fn();
  const { result } = renderHook(() =>
    useUndoable(jest.fn().mockResolvedValue(1), jest.fn().mockRejectedValue(new Error('nope')), { apply, rollback: jest.fn() }));
  await act(async () => { await result.current(); });
  await act(async () => { await undoButton().onClick(); });
  expect(apply).toHaveBeenCalledTimes(2);
  expect(mockToast.error).toHaveBeenCalledWith(expect.any(String), { description: 'nope' });
});
