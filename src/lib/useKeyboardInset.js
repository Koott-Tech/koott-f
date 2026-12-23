'use client';

/**
 * The on-screen keyboard (D4.1; decisions B1, B2): keeps Continue / Pay just above
 * it and the focused field in sight.
 *
 * Android Chrome follows the viewport's `interactive-widget=resizes-content`
 * (app/layout.js): the page itself shrinks, so the inset below stays 0 there.
 * iOS Safari ignores that setting: the keyboard covers the page and the visual
 * viewport shrinks (and often scrolls) instead. This measures the covered part
 * from `window.visualViewport` and writes it on <html>:
 *
 *   --k-kb-inset     px of the layout viewport hidden under the keyboard (0 or more)
 *   --k-vv-top       px the visual viewport has scrolled down (0 or more)
 *   data-k-keyboard  present while the inset is above 0
 *   data-k-keyboard-up  present while the on-screen keyboard is up, on both: on iOS
 *                    the visual viewport is much shorter than the page, on Android
 *                    the page is much shorter than it was and a field has focus.
 *                    A sheet with `fillOverKeyboard` fills the visible part then, and
 *                    its focused field is scrolled into sight.
 *
 * A fixed or sticky bar uses `bottom: var(--k-kb-inset, 0px)`; the Sheet's veil
 * covers exactly what is visible (`top: var(--k-vv-top)`, `bottom: var(--k-kb-inset)`).
 *
 *   useKeyboardInset();                          the variables, while mounted
 *   useKeyboardInset({ enabled: open });         only while something is open
 *   useKeyboardInset({ revealFocused: true });   also scroll a focused page field
 *                                                above the keyboard and the
 *                                                `[data-k-kb-bar]` bar
 *
 * Updates are rAF-throttled; one listener serves every user, and the last to
 * unmount removes it and the variables. Nothing happens on the server or where
 * there is no visualViewport.
 */

import { useEffect } from 'react';

export const KB_INSET_VAR = '--k-kb-inset';
export const VV_TOP_VAR = '--k-vv-top';
export const KB_OPEN_ATTR = 'data-k-keyboard';
export const KB_UP_ATTR = 'data-k-keyboard-up';
/** On every bar at the foot of the window; "end" when the page draws nothing below it (the cookie
    banner stands on it, components/analytics/bannerPlace). */
export const KB_BAR_ATTR = 'data-k-kb-bar';
/** On a `fillOverKeyboard` sheet's scrolling body (Sheet.jsx). */
export const KB_FILL_ATTR = 'data-k-kb-fill';
/** The least height (px) a keyboard takes: more than a browser bar that comes and goes. */
export const KEYBOARD_MIN = 120;
/** How long after focus the keyboard has settled (iOS animates it in ~250 ms). */
export const REVEAL_WAIT = 350;
/** Space kept between the field and the keyboard / bar / top edge. */
export const REVEAL_MARGIN = 16;

const zoomed = (scale) => Number(scale) > 1.01; // pinch zoom: leave the layout alone

/**
 * The part of the layout viewport under the keyboard:
 * innerHeight − visualViewport.height − visualViewport.offsetTop, rounded, never below 0.
 */
export function keyboardInset({ innerHeight, height, offsetTop = 0, scale = 1 }) {
  if (!(innerHeight > 0) || !(height > 0) || zoomed(scale)) return 0;
  return Math.max(0, Math.round(innerHeight - height - (Number(offsetTop) || 0)));
}

/**
 * Whether the on-screen keyboard is up. iOS: the visual viewport is shorter than the
 * page, however far it has scrolled. Android: the page itself is shorter than `tallest`
 * (its height with no keyboard) while a field that opens the keyboard has focus.
 */
export function keyboardUp({ innerHeight, height, scale = 1, tallest = 0, fieldFocused = false }) {
  if (!(innerHeight > 0) || !(height > 0) || zoomed(scale)) return false;
  if (innerHeight - height >= KEYBOARD_MIN) return true;
  return fieldFocused && tallest - innerHeight >= KEYBOARD_MIN;
}

/** How far the visual viewport has scrolled down inside the layout viewport. */
export function viewportTop({ offsetTop = 0, scale = 1 }) {
  if (zoomed(scale)) return 0;
  return Math.max(0, Math.round(Number(offsetTop) || 0));
}

/**
 * How far to scroll the page (px, + is down) so a box sits inside
 * [visibleTop, visibleBottom] with `margin` to spare; 0 when it already does.
 * A box taller than the room is lined up at its top.
 */
export function revealDelta({ top, bottom }, { visibleTop, visibleBottom, margin = REVEAL_MARGIN }) {
  const lo = visibleTop + margin;
  const hi = visibleBottom - margin;
  if (top >= lo && bottom <= hi) return 0;
  if (bottom - top > hi - lo || top < lo) return Math.round(top - lo);
  return Math.round(bottom - hi);
}

/** A control that opens the on-screen keyboard. */
export function opensKeyboard(el) {
  if (!el || typeof el !== 'object') return false;
  if (el.isContentEditable) return true;
  const tag = String(el.tagName || '').toLowerCase();
  if (tag === 'textarea') return !el.readOnly;
  if (tag !== 'input' || el.readOnly) return false;
  return !/^(checkbox|radio|button|submit|reset|range|file|color|hidden|image)$/i.test(el.type || 'text');
}

/* ── One shared listener ── */

let users = 0;
let revealUsers = 0;
let frame = 0;
let sheetFrame = 0;
let revealTimer = 0;
let current = { inset: 0, top: 0, up: false };
let lastSize = '';
let page = { width: 0, tallest: 0 }; // the page's greatest height at this width

const vv = () => (typeof window !== 'undefined' ? window.visualViewport : null);

function write(next) {
  const root = document.documentElement;
  root.style.setProperty(KB_INSET_VAR, `${next.inset}px`);
  root.style.setProperty(VV_TOP_VAR, `${next.top}px`);
  if (next.inset > 0) root.setAttribute(KB_OPEN_ATTR, '');
  else root.removeAttribute(KB_OPEN_ATTR);
  root.toggleAttribute(KB_UP_ATTR, next.up);
}

function measure() {
  frame = 0;
  const v = vv();
  if (!v) return;
  const { innerHeight, innerWidth } = window;
  page = innerWidth === page.width
    ? { width: innerWidth, tallest: Math.max(page.tallest, innerHeight) }
    : { width: innerWidth, tallest: innerHeight }; // turned round, or the first measure
  const next = {
    inset: keyboardInset({ innerHeight, height: v.height, offsetTop: v.offsetTop, scale: v.scale }),
    top: viewportTop({ offsetTop: v.offsetTop, scale: v.scale }),
    up: keyboardUp({
      innerHeight, height: v.height, scale: v.scale, tallest: page.tallest, fieldFocused: opensKeyboard(document.activeElement),
    }),
  };
  const insetChanged = next.inset !== current.inset;
  // The keyboard changes size in steps: keep the field in sight after each (not when
  // the visitor scrolls, which leaves both heights alone).
  const size = `${innerHeight}/${v.height}`;
  if (next.up && size !== lastSize) scheduleSheetReveal();
  lastSize = size;
  if (!insetChanged && next.top === current.top && next.up === current.up) return;
  current = next;
  write(next);
  // The keyboard came or went while a page field has focus: keep it in sight.
  if (insetChanged && revealUsers > 0) scheduleReveal(document.activeElement, 60);
}

/** Scroll a `fillOverKeyboard` sheet's body so the focused field, label included, is in sight. */
function revealInSheet() {
  sheetFrame = 0;
  const el = document.activeElement;
  const body = el?.closest?.(`[${KB_FILL_ATTR}]`);
  if (!body || !opensKeyboard(el)) return;
  const box = el.parentElement?.querySelector?.('label') ? el.parentElement : el;
  const room = body.getBoundingClientRect();
  body.scrollTop += revealDelta(box.getBoundingClientRect(), { visibleTop: room.top, visibleBottom: room.bottom, margin: 0 });
}

/** On the next frame: the sheet has its new height by then. */
function scheduleSheetReveal() {
  if (!sheetFrame) sheetFrame = window.requestAnimationFrame(revealInSheet);
}

function schedule() {
  if (!frame) frame = window.requestAnimationFrame(measure);
}

/** Scroll the page so the focused field is above the keyboard and the bar. */
function reveal(el) {
  revealTimer = 0;
  const v = vv();
  if (!v || !el || el !== document.activeElement || !el.isConnected) return;
  // Sheets and dialogs scroll their own body (react-aria does it on iOS).
  if (el.closest?.('[data-k-sheet], [role="dialog"]')) return;
  const box = el.parentElement?.querySelector?.('label') ? el.parentElement : el; // the label too
  const rect = box.getBoundingClientRect();
  const bar = document.querySelector(`[${KB_BAR_ATTR}]`);
  const barHeight = bar ? bar.getBoundingClientRect().height : 0;
  const visibleTop = viewportTop({ offsetTop: v.offsetTop, scale: v.scale });
  const delta = revealDelta(rect, { visibleTop, visibleBottom: visibleTop + v.height - barHeight });
  if (delta) window.scrollBy({ top: delta, left: 0, behavior: 'auto' });
}

function scheduleReveal(el, wait = REVEAL_WAIT) {
  if (!opensKeyboard(el)) return;
  if (revealTimer) window.clearTimeout(revealTimer);
  revealTimer = window.setTimeout(() => reveal(el), wait);
}

const onFocusIn = (e) => scheduleReveal(e.target);

function start() {
  const v = vv();
  if (!v) return;
  v.addEventListener('resize', schedule);
  v.addEventListener('scroll', schedule);
  current = { inset: -1, top: -1, up: false }; // write on the first measure
  measure();
}

function stop() {
  const v = vv();
  if (v) {
    v.removeEventListener('resize', schedule);
    v.removeEventListener('scroll', schedule);
  }
  if (frame) window.cancelAnimationFrame(frame);
  if (sheetFrame) window.cancelAnimationFrame(sheetFrame);
  frame = 0;
  sheetFrame = 0;
  current = { inset: 0, top: 0, up: false };
  page = { width: 0, tallest: 0 };
  lastSize = '';
  const root = document.documentElement;
  root.style.removeProperty(KB_INSET_VAR);
  root.style.removeProperty(VV_TOP_VAR);
  root.removeAttribute(KB_OPEN_ATTR);
  root.removeAttribute(KB_UP_ATTR);
}

/** Start listening (shared); returns the stop for this user. */
export function watchKeyboard({ revealFocused = false } = {}) {
  if (!vv()) return () => {};
  if (users++ === 0) start();
  if (revealFocused && revealUsers++ === 0) document.addEventListener('focusin', onFocusIn);
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    if (revealFocused && --revealUsers === 0) {
      document.removeEventListener('focusin', onFocusIn);
      if (revealTimer) window.clearTimeout(revealTimer);
      revealTimer = 0;
    }
    if (--users === 0) stop();
  };
}

/** The last measured inset (px). */
export const getKeyboardInset = () => Math.max(0, current.inset);

export function useKeyboardInset({ enabled = true, revealFocused = false } = {}) {
  useEffect(() => {
    if (!enabled) return undefined;
    return watchKeyboard({ revealFocused });
  }, [enabled, revealFocused]);
}

export default useKeyboardInset;
