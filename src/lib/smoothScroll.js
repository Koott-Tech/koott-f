/**
 * Smooth page scrolling for client 2.0.
 *
 * SmoothScroll.jsx starts one Lenis instance (wheel/trackpad easing; touch keeps the
 * phone's own momentum) and registers it here. Code that scrolls the page on purpose
 * calls scrollToY so it eases the same way and doesn't fight Lenis; with no Lenis
 * (reduced motion, admin pages) it falls back to the browser's smooth scroll.
 */

let lenis = null;

export function setLenis(instance) {
  lenis = instance;
}

export function getLenis() {
  return lenis;
}

/** Scroll the page so `y` (document px) is at the top. */
export function scrollToY(y, { immediate = false } = {}) {
  const top = Math.max(0, Math.round(y));
  if (lenis) {
    lenis.scrollTo(top, { immediate, duration: immediate ? 0 : 0.9 });
    return;
  }
  if (typeof window === 'undefined') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: immediate || reduce ? 'auto' : 'smooth' });
}
