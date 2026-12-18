/**
 * The concern marquee's frame loop rules (D7b, MO2 gap 20). The loop only runs
 * while something moves: it sleeps off screen and once the row has come to rest
 * (reduced motion, or a mouse hovering), and wakes on a drag, a wheel, the mouse
 * leaving, or the card coming back on screen.
 */

/** Below this speed (px/s) a row that should be still counts as still. */
export const REST_SPEED = 0.5;

/**
 * Whether the loop can sleep: nothing holds or scrolls the row, it should be
 * still (reduced motion or a hovering mouse) and it has slowed to rest.
 */
export function marqueeCanSleep({ holding, now, wheelUntil, still, velocity }) {
  return !holding && now > wheelUntil && still && Math.abs(velocity) < REST_SPEED;
}

/* One shared observer tells each card when it comes on or goes off screen. */
const listeners = new WeakMap();

/** Run `fn(onScreen)` whenever `card`'s on-screen state changes; returns the stop. */
export function onScreenChange(card, fn) {
  if (!card) return () => {};
  const set = listeners.get(card) || new Set();
  set.add(fn);
  listeners.set(card, set);
  return () => set.delete(fn);
}

/** Called by the shared observer: tells the card's listeners. */
export function notifyScreen(card, onScreen) {
  listeners.get(card)?.forEach((fn) => fn(onScreen));
}
