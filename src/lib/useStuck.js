'use client';

/**
 * useStuck (D7a, MO2): tells a sticky element when it is stuck, without a
 * scroll listener and without re-rendering the page.
 *
 *   const sentinel = useRef(null);
 *   useStuck(sentinel);
 *   <i ref={sentinel} aria-hidden="true" />   // zero height, right before…
 *   <nav className={s.tabs}>…</nav>          // …the sticky element: data-stuck when stuck
 *
 * The sentinel marks where the sticky element rests in the page. Once it has
 * scrolled above the element's sticky line (its computed `top`, re-read on
 * resize), the element is stuck and gets `data-stuck`; CSS draws the stuck look
 * from that (a divider fading in, a slide). An IntersectionObserver does the
 * watching, and the attribute is written straight onto the element.
 *
 * Options: `target` (a ref; default: the sentinel's next sibling), `attr`
 * ('data-stuck').
 */

import { useEffect } from 'react';

/**
 * Stuck: the sentinel has left the band below the sticky line by its top edge.
 * @param {{ isIntersecting: boolean, boundingClientRect: { top: number } }} entry
 * @param {number} line the sticky element's `top`, in px from the viewport's top
 */
export function isStuckEntry(entry, line) {
  return !entry.isIntersecting && entry.boundingClientRect.top < line;
}

/** The sticky line of `el`: its computed `top` in px (0 when not a length). */
export function stickyLine(el) {
  if (!el || typeof getComputedStyle === 'undefined') return 0;
  const top = parseFloat(getComputedStyle(el).top);
  return Number.isFinite(top) ? Math.max(0, Math.round(top)) : 0;
}

export function useStuck(sentinelRef, { target = null, attr = 'data-stuck' } = {}) {
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const el = target?.current || sentinel?.nextElementSibling;
    if (!sentinel || !el || typeof IntersectionObserver === 'undefined') return undefined;
    let io = null;
    let line = -1;
    let frame = 0;
    const watch = () => {
      frame = 0;
      const next = stickyLine(el);
      if (next === line && io) return;
      line = next;
      io?.disconnect();
      io = new IntersectionObserver(([e]) => {
        el.toggleAttribute(attr, isStuckEntry(e, line));
      }, { rootMargin: `-${line}px 0px 0px 0px`, threshold: 0 });
      io.observe(sentinel);
    };
    const onResize = () => { if (!frame) frame = requestAnimationFrame(watch); };
    watch();
    window.addEventListener('resize', onResize);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      io?.disconnect();
      el.removeAttribute(attr);
    };
  }, [sentinelRef, target, attr]);
}

export default useStuck;
