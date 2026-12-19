'use client';

/**
 * useFinderFold (D11.5): folds a sticky search band (lib/finderFold) while the
 * page goes on down the list, and opens it again on the way back up.
 *
 *   const mark = useRef(null); const band = useRef(null); const row = useRef(null);
 *   useFinderFold({ band, mark, row });
 *   <i ref={mark} />                  // zero height, right before the band
 *   <div ref={band}>…search… <FilterChips rowRef={row} /></div>
 *
 * It writes straight onto the band, so scrolling never re-renders the page:
 *   data-folded     while folded (the page's CSS draws the fold)
 *   --finder-fold   px of the band's foot to clip away when folded: the chip
 *                   row's height less `keep` (the white kept under the search: 20 px, user 19 Dec)
 * One read per frame at most. From `wideFrom` px (the laptop layout, where the
 * search and chips share one row) it never folds.
 */

import { useEffect } from 'react';
import { stickyLine } from './useStuck';
import { FOLD_START, foldStep } from './finderFold';

export function useFinderFold({ band, mark, row, keep = 20, wideFrom = 1100 }) {
  useEffect(() => {
    const el = band.current;
    const sentinel = mark.current;
    if (!el || !sentinel || typeof window === 'undefined') return undefined;
    const wide = window.matchMedia?.(`(min-width: ${wideFrom}px)`) || null;
    let state = FOLD_START;
    let line = stickyLine(el);
    let frame = 0;
    const measure = () => {
      line = stickyLine(el);
      const h = row?.current?.offsetHeight || 0;
      el.style.setProperty('--finder-fold', `${Math.max(0, h - keep)}px`);
    };
    const apply = () => {
      frame = 0;
      const d = wide?.matches ? 0 : line - sentinel.getBoundingClientRect().top;
      const next = foldStep(state, d);
      if (next.folded !== state.folded) el.toggleAttribute('data-folded', next.folded);
      state = next;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(apply); };
    const onResize = () => { measure(); onScroll(); };
    let ro = null;
    if (row?.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      ro.observe(row.current);
    }
    measure();
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      el.removeAttribute('data-folded');
    };
  }, [band, mark, row, keep, wideFrom]);
}

export default useFinderFold;
