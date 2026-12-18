'use client';

/**
 * A row of cards that snaps card by card (story 6.1: About's advisors and
 * story; the same reading as CardCarousel's). Returns the rail's ref, the card
 * nearest its start, whether it is at either end, and step / goTo for the
 * previous, next and pager buttons (smooth unless the visitor asked for less
 * motion).
 *
 *   const { rail, active, atStart, atEnd, step, goTo } = useSnapRail();
 *   <ul ref={rail} …>{cards}</ul>
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

export function useSnapRail() {
  const rail = useRef(null);
  const [state, setState] = useState({ active: 0, atStart: true, atEnd: false, scrolls: false });

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el || !el.children.length) return;
    const cards = [...el.children];
    const left = el.scrollLeft;
    const max = el.scrollWidth - el.clientWidth;
    const start = cards[0].offsetLeft;
    let best = 0;
    cards.forEach((c, i) => {
      if (Math.abs(c.offsetLeft - start - left) < Math.abs(cards[best].offsetLeft - start - left)) best = i;
    });
    if (max > 1 && left >= max - 2) best = cards.length - 1;
    setState({ active: best, atStart: left <= 1, atEnd: left >= max - 2, scrolls: max > 1 });
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return undefined;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', measure); ro?.disconnect(); };
  }, [measure]);

  const goTo = useCallback((index) => {
    const el = rail.current;
    const card = el?.children?.[index];
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - el.children[0].offsetLeft, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, []);

  const step = useCallback((dir) => goTo(Math.max(0, Math.min((rail.current?.children.length ?? 1) - 1, state.active + dir))), [goTo, state.active]);

  return { rail, ...state, step, goTo };
}

export default useSnapRail;
