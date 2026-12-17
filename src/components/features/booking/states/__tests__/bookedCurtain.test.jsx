/** @jest-environment jsdom */
/**
 * Story 4.4 (X6): the Booked moment. On a fake clock:
 *  - the beats keep 4.2's timings (the tick at 700 ms = --km-dur-booked-turn, the move
 *    1.4 s later), and both glyphs are drawn so CSS turns one into the other;
 *  - as the move starts a copy of the panel is laid over the window (hidden from
 *    assistive tech, no taps), waits for Session details past its loading state (at
 *    most CURTAIN_CAP_MS), then lifts (motion) or fades (reduced motion), and is
 *    removed when that ends, after the screen under it has gone;
 *  - no session id: no move, no curtain;
 *  - the CSS moves only transform and opacity, the lift is 1.6's curtain, and under
 *    reduced motion the tick is still and the sparkle not drawn.
 */
import '@testing-library/jest-dom';
import fs from 'node:fs';
import path from 'node:path';
import { act, render } from '@testing-library/react';
import { ms } from '@/lib/motion';
import { BOOKED_HOLD_MS, BOOKED_TICK_MS, useBookedMoveOn } from '../useBookedMoveOn';
import { BookedExit } from '../BookedExit';
import { BookedState } from '../BookedState';
import {
  CURTAIN_CAP_MS, CURTAIN_POLL_MS, CURTAIN_READY, carryBookedCurtain, curtainOutMs,
} from '../bookedCurtain';

const setReducedMotion = (on) => {
  window.matchMedia = jest.fn().mockImplementation((q) => ({
    matches: on && /prefers-reduced-motion: reduce/.test(q), media: q,
    addEventListener: jest.fn(), removeEventListener: jest.fn(), addListener: jest.fn(), removeListener: jest.fn(),
  }));
};
const curtains = () => document.querySelectorAll('[data-booked-curtain]');
const curtain = () => document.querySelector('[data-booked-curtain]');
const tick = (n) => act(() => { jest.advanceTimersByTime(n); });
/** Session details as /profile/sessions/<id> draws it: first loading, then ready. */
function sessionPage({ loading = false } = {}) {
  const el = document.createElement('div');
  el.setAttribute('data-session-details', '');
  if (loading) el.setAttribute('data-loading', '');
  document.body.appendChild(el);
  return el;
}

/** Booked as Booking and /payment/success draw it. */
function Booked({ booked, sessionId, router }) {
  const move = useBookedMoveOn({ booked, sessionId, router });
  return (
    <BookedExit leaving={move.leaving} transition={move.transition}>
      <BookedState paidDone={{ saved: 498 }} settled={move.settled} />
    </BookedExit>
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  setReducedMotion(false);
  document.body.innerHTML = '';
});
afterEach(() => jest.useRealTimers());

test('4.2\'s timings are kept: the tick beat is the sparkle\'s turn token, 700 ms, then 1.4 s', () => {
  expect(BOOKED_TICK_MS).toBe(700);
  expect(ms.bookedTurn).toBe(BOOKED_TICK_MS);
  expect(BOOKED_HOLD_MS).toBe(1400);
  expect(curtainOutMs(true)).toBe(180 + 1100); // the splash: 180 ms wait, 1100 ms lift
  expect(curtainOutMs(false)).toBe(ms.page);
});

test('the whole moment: sparkle, tick at 700 ms, move at 2.1 s, the curtain waits for the session page, lifts, is removed', () => {
  const router = { replace: jest.fn() };
  const { container, unmount } = render(<Booked booked={{ at: 1 }} sessionId="s-1" router={router} />);
  const state = () => container.querySelector('[data-booking-state="booked"]');
  expect(container.querySelector('[data-booked-glyph="sparkle"]')).toBeInTheDocument();
  expect(container.querySelector('[data-booked-glyph="tick"]')).toBeInTheDocument();
  expect(state().className).not.toMatch(/settled/);
  tick(BOOKED_TICK_MS);
  expect(state().className).toMatch(/settled/);
  expect(curtains()).toHaveLength(0);
  tick(BOOKED_HOLD_MS);
  expect(router.replace).toHaveBeenCalledWith('/profile/sessions/s-1');
  // The copy is over the window, hidden from assistive tech, taking no taps.
  expect(curtains()).toHaveLength(1);
  expect(curtain()).toHaveAttribute('aria-hidden', 'true');
  expect(curtain()).toHaveAttribute('data-k-skin', 'dec12');
  expect(curtain().inert).toBe(true);
  expect(curtain()).toHaveTextContent('Session booked');
  expect(curtain()).toHaveAttribute('data-booked-curtain', 'waiting');

  // The page under it changes: the booking screen goes, the session page loads.
  unmount();
  const page = sessionPage({ loading: true });
  tick(CURTAIN_POLL_MS * 4);
  expect(curtain()).toHaveAttribute('data-booked-curtain', 'waiting');
  page.removeAttribute('data-loading');
  expect(document.querySelector(CURTAIN_READY)).toBe(page);
  tick(CURTAIN_POLL_MS);
  expect(curtain()).toHaveAttribute('data-booked-curtain', 'lifting');
  expect(curtain().className).toMatch(/lifting/);
  tick(curtainOutMs(true) - 1);
  expect(curtains()).toHaveLength(1);
  tick(1);
  expect(curtains()).toHaveLength(0);
  expect(router.replace).toHaveBeenCalledTimes(1);
});

test('reduced motion: the same wait, then the panel fades (no lift) and is removed', () => {
  setReducedMotion(true);
  const router = { replace: jest.fn() };
  render(<Booked booked sessionId="s-2" router={router} />);
  tick(BOOKED_TICK_MS); tick(BOOKED_HOLD_MS);
  expect(router.replace).toHaveBeenCalledWith('/profile/sessions/s-2');
  sessionPage();
  tick(CURTAIN_POLL_MS);
  expect(curtain()).toHaveAttribute('data-booked-curtain', 'fading');
  expect(curtain().className).toMatch(/fading/);
  expect(curtain().className).not.toMatch(/lifting/);
  tick(ms.page);
  expect(curtains()).toHaveLength(0);
});

test('a session page that never comes: the curtain goes anyway at the cap', () => {
  render(<Booked booked sessionId="s-3" router={{ replace: jest.fn() }} />);
  tick(BOOKED_TICK_MS); tick(BOOKED_HOLD_MS);
  tick(CURTAIN_CAP_MS - CURTAIN_POLL_MS);
  expect(curtain()).toHaveAttribute('data-booked-curtain', 'waiting');
  tick(CURTAIN_POLL_MS);
  expect(curtain()).toHaveAttribute('data-booked-curtain', 'lifting');
  tick(curtainOutMs(true));
  expect(curtains()).toHaveLength(0);
});

test('no session id: the tick, no move and no curtain', () => {
  const router = { replace: jest.fn() };
  render(<Booked booked sessionId={null} router={router} />);
  tick(60_000);
  expect(router.replace).not.toHaveBeenCalled();
  expect(curtains()).toHaveLength(0);
});

test('one curtain per move, however often the screen re-renders', () => {
  const router = { replace: jest.fn() };
  const booked = { at: 1 };
  const { rerender } = render(<Booked booked={booked} sessionId="s-4" router={router} />);
  tick(BOOKED_TICK_MS); tick(BOOKED_HOLD_MS);
  rerender(<Booked booked={booked} sessionId="s-4" router={router} />);
  rerender(<Booked booked={booked} sessionId="s-4" router={router} />);
  expect(curtains()).toHaveLength(1);
});

test('carryBookedCurtain: nothing to carry, nothing laid; the remover takes it away at once', () => {
  expect(carryBookedCurtain(null)()).toBeUndefined();
  expect(curtains()).toHaveLength(0);
  const src = document.createElement('p');
  src.textContent = 'panel';
  const remove = carryBookedCurtain(src, { lift: true });
  expect(curtains()).toHaveLength(1);
  remove();
  expect(curtains()).toHaveLength(0);
  tick(10_000);
  expect(curtains()).toHaveLength(0);
});

describe('the CSS (States.module.css, motion.css)', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'src/components/features/booking/states/States.module.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const motion = fs.readFileSync(path.join(process.cwd(), 'src/app/motion.css'), 'utf8');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
  const mine = rules.filter((r) => /\.(spark|sparkTurn|tick|curtain|lifting|fading|glyph)\b|^(from|to)$/.test(r.sel));

  test('4.4 moves only transform and opacity', () => {
    expect(mine.length).toBeGreaterThan(8);
    for (const { sel, body } of mine) {
      for (const [, list] of body.matchAll(/transition\s*:\s*([^;]+);/g)) {
        const props = list.split(/,(?![^(]*\))/).map((p) => p.trim().split(/\s+/)[0]);
        expect([sel, props.filter((p) => !['opacity', 'transform', 'none'].includes(p))]).toEqual([sel, []]);
      }
    }
    const frames = css.match(/@keyframes booked-spark-in\s*{([\s\S]*?)\n}/)[1];
    const animated = [...frames.matchAll(/([a-z-]+)\s*:/g)].map(([, p]) => p);
    expect(new Set(animated)).toEqual(new Set(['opacity', 'transform']));
  });

  test('the lift is 1.6\'s curtain after the splash\'s wait; the turn and morph read their tokens', () => {
    const lifting = rules.find((r) => r.sel === '.curtain.lifting').body;
    expect(lifting).toMatch(/translate3d\(0, -100%, 0\)/);
    expect(lifting).toMatch(/transform var\(--km-dur-curtain\) var\(--km-ease-curtain\) var\(--km-dur-curtain-delay\)/);
    expect(css).toMatch(/animation: booked-spark-in var\(--km-dur-booked-turn\)/);
    expect(css).toMatch(/var\(--km-dur-booked-morph\)/);
    expect(motion).toMatch(/--km-dur-booked-turn: 700ms;/);
    expect(motion).toMatch(/--km-dur-curtain-delay: 180ms;/);
  });

  test('reduced motion: the sparkle is not drawn, the tick is still, the curtain does not move', () => {
    const reduced = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*{([\s\S]*?)\n}/g)].map(([, b]) => b).join('\n');
    expect(reduced).toMatch(/\.spark, \.settled \.spark \{ display: none; \}/);
    expect(reduced).toMatch(/\.sparkTurn \{ animation: none; \}/);
    expect(reduced).toMatch(/\.tick, \.settled \.tick \{ opacity: 1; transform: none; transition: none; \}/);
    expect(reduced).toMatch(/\.curtain\.lifting, \.curtain\.lifting \.bookedMid \{ transform: none; \}/);
  });
});
