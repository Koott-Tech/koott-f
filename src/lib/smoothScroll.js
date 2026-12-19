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

/** An ease-in-out (cubic): a gentle start and a long, soft landing. */
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

/**
 * Scroll the page so `y` (document px) is at the top.
 * `duration` (s) and `easing` (t → 0..1) shape Lenis's one tween; the browser's
 * own smooth scroll is used without Lenis (it takes neither).
 */
export function scrollToY(y, { immediate = false, duration = 0.9, easing } = {}) {
  const top = Math.max(0, Math.round(y));
  if (lenis) {
    lenis.scrollTo(top, { immediate, duration: immediate ? 0 : duration, ...(easing ? { easing } : {}) });
    return;
  }
  if (typeof window === 'undefined') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: immediate || reduce ? 'auto' : 'smooth' });
}

/** Whether a sheet or modal has locked the page (overflow hidden on <html> or <body>). */
export function readPageLocked(doc = document) {
  const b = doc.body;
  const h = doc.documentElement;
  if (!b || !h) return false;
  const view = doc.defaultView;
  return b.style.overflow === 'hidden' || h.style.overflow === 'hidden'
    || view?.getComputedStyle(b).overflowY === 'hidden' || view?.getComputedStyle(h).overflowY === 'hidden';
}

/**
 * The page lock, kept up to date without reading styles on every wheel event
 * (D7b, MO2 gap 20): it is read once, then again only when <html>'s or <body>'s
 * style or class changes (a lock is always one of those).
 * Returns { locked() , stop() }.
 */
export function watchPageLock(doc = document) {
  let locked = readPageLocked(doc);
  const MO = doc.defaultView?.MutationObserver;
  const mo = MO ? new MO(() => { locked = readPageLocked(doc); }) : null;
  const opts = { attributes: true, attributeFilter: ['style', 'class'] };
  if (mo) {
    mo.observe(doc.documentElement, opts);
    if (doc.body) mo.observe(doc.body, opts);
  }
  return { locked: () => locked, stop: () => mo?.disconnect() };
}
