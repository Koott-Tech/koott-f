/**
 * Whether the viewport is at least one of the design system's breakpoints wide
 * (story 1.4). Only 600, 768, 1024 and 1280 exist (EXPERIENCE › Styling rules).
 *
 *   const wide = useMinWidth(600);   // false on phones, true from 600
 *
 * Phone first: false in the server HTML, while React hydrates, and wherever
 * `matchMedia` is missing (jsdom), so nothing the server sends depends on the
 * visitor's screen. Use it only to choose between two behaviours (the Select's
 * sheet list or popover); sizes and layout stay in CSS media queries.
 */

import { useSyncExternalStore } from 'react';

export const BREAKPOINTS = [600, 768, 1024, 1280];

function queryFor(px) {
  if (!BREAKPOINTS.includes(px)) throw new Error(`useMinWidth: ${px} is not one of ${BREAKPOINTS.join(', ')}`);
  return `(min-width: ${px}px)`;
}

export function useMinWidth(px) {
  const query = queryFor(px);
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}
