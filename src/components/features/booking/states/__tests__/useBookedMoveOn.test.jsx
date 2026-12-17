/** @jest-environment jsdom */
/**
 * Story 4.2, requirement 7: Booked moves on by itself to the booked session's page
 * after today's beats (700 ms tick, then 1.4 s), on a fake clock. No session id: no
 * move. Reduced motion: the same wait, no transition.
 */
import '@testing-library/jest-dom';
import { act, render, renderHook, screen } from '@testing-library/react';
import { BOOKED_HOLD_MS, BOOKED_TICK_MS, useBookedMoveOn } from '../useBookedMoveOn';
import { BookedExit } from '../BookedExit';
import { BookedState } from '../BookedState';

const setReducedMotion = (on) => {
  window.matchMedia = jest.fn().mockImplementation((q) => ({
    matches: on && /prefers-reduced-motion: reduce/.test(q), media: q,
    addEventListener: jest.fn(), removeEventListener: jest.fn(), addListener: jest.fn(), removeListener: jest.fn(),
  }));
};

beforeEach(() => {
  jest.useFakeTimers();
  setReducedMotion(false);
});
afterEach(() => jest.useRealTimers());

test('a session id: the tick at 700 ms, then replace with /profile/sessions/<id> 1.4 s later, once', () => {
  const router = { replace: jest.fn() };
  const booked = { at: 1 }; // the flow's paidDone: one object while it is set
  const { result } = renderHook(() => useBookedMoveOn({ booked, sessionId: 's-1', router }));
  expect(result.current).toEqual({ settled: false, leaving: false, transition: true });
  act(() => { jest.advanceTimersByTime(BOOKED_TICK_MS - 1); });
  expect(result.current.settled).toBe(false);
  act(() => { jest.advanceTimersByTime(1); });
  expect(result.current.settled).toBe(true);
  act(() => { jest.advanceTimersByTime(BOOKED_HOLD_MS - 1); });
  expect(router.replace).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(1); });
  expect(router.replace).toHaveBeenCalledTimes(1);
  expect(router.replace).toHaveBeenCalledWith('/profile/sessions/s-1');
  expect(result.current.leaving).toBe(true);
  act(() => { jest.advanceTimersByTime(10_000); });
  expect(router.replace).toHaveBeenCalledTimes(1);
});

test('no session id (a package with no session, still confirming): the tick, but no move', () => {
  const router = { replace: jest.fn() };
  const { result } = renderHook(() => useBookedMoveOn({ booked: true, sessionId: null, router }));
  act(() => { jest.advanceTimersByTime(60_000); });
  expect(result.current.settled).toBe(true);
  expect(result.current.leaving).toBe(false);
  expect(router.replace).not.toHaveBeenCalled();
});

test('a new booking starts the beats over', () => {
  const router = { replace: jest.fn() };
  let booked = { at: 1 };
  const { result, rerender } = renderHook(() => useBookedMoveOn({ booked, sessionId: null, router }));
  act(() => { jest.advanceTimersByTime(BOOKED_TICK_MS); });
  expect(result.current.settled).toBe(true);
  booked = { at: 2 };
  rerender();
  expect(result.current.settled).toBe(false);
  booked = null;
  rerender();
  expect(result.current.settled).toBe(false);
});

test('not booked: nothing happens', () => {
  const router = { replace: jest.fn() };
  const { result } = renderHook(() => useBookedMoveOn({ booked: null, sessionId: 's-1', router }));
  act(() => { jest.advanceTimersByTime(60_000); });
  expect(result.current.settled).toBe(false);
  expect(router.replace).not.toHaveBeenCalled();
});

test('reduced motion: the same wait, then the move with no transition', () => {
  setReducedMotion(true);
  const router = { replace: jest.fn() };
  const { result } = renderHook(() => useBookedMoveOn({ booked: true, sessionId: 's-2', router }));
  expect(result.current.transition).toBe(false);
  act(() => { jest.advanceTimersByTime(BOOKED_TICK_MS); });
  act(() => { jest.advanceTimersByTime(BOOKED_HOLD_MS - 1); });
  expect(router.replace).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(1); });
  expect(router.replace).toHaveBeenCalledWith('/profile/sessions/s-2');
});

test('BookedExit no longer fades the screen itself: the carried curtain goes instead (4.4)', () => {
  const { container, rerender } = render(<BookedExit leaving={false}><p>x</p></BookedExit>);
  const el = () => container.firstChild;
  expect(el()).toHaveAttribute('data-booked-exit', 'staying');
  expect(document.querySelector('[data-booked-curtain]')).toBeNull();
  rerender(<BookedExit leaving transition><p>x</p></BookedExit>);
  expect(el()).toHaveAttribute('data-booked-exit', 'leaving');
  expect(el().className).not.toMatch(/leaving/);
  expect(document.querySelectorAll('[data-booked-curtain]')).toHaveLength(1);
  document.querySelectorAll('[data-booked-curtain]').forEach((n) => n.remove());
});

test('Booked says "Session booked" and offers no "View my booking"', () => {
  render(<BookedState paidDone={{ saved: 498 }} settled />);
  expect(screen.getByText('Session booked')).toBeInTheDocument();
  expect(screen.getByText('You saved ₹498')).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByText(/View my booking/)).toBeNull();
});
