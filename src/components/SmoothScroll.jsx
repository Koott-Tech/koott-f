'use client';

/**
 * Inertial wheel/trackpad scrolling for the client 2.0 pages. Lighter than the
 * cards prototype (lerp 0.14 instead of 0.085, wheel ×1): the prototype's glide
 * read as lag on a long page. Touch screens keep their own
 * native momentum — Lenis leaves touch alone unless syncTouch is set.
 *
 * - Off under prefers-reduced-motion.
 * - Scrollable panels (sheets, menus, carousels) scroll themselves (allowNestedScroll),
 *   and anything inside a dialog or marked data-lenis-prevent is never smoothed.
 * - While a sheet or modal locks the page (overflow:hidden on <html> or <body>),
 *   wheel input is left to the browser so the page underneath stays put.
 */

import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { setLenis } from '@/lib/smoothScroll';

const locked = () => {
  const b = document.body;
  const h = document.documentElement;
  return b.style.overflow === 'hidden' || h.style.overflow === 'hidden'
    || getComputedStyle(b).overflowY === 'hidden' || getComputedStyle(h).overflowY === 'hidden';
};

export default function SmoothScroll({ enabled = true }) {
  useEffect(() => {
    if (!enabled) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.14,
      wheelMultiplier: 1,
      allowNestedScroll: true,
      anchors: true,
      prevent: (node) => Boolean(node.closest?.('[role="dialog"],[aria-modal="true"],[data-lenis-prevent]')),
      virtualScroll: () => !locked(),
    });
    setLenis(lenis);
    return () => {
      setLenis(null);
      lenis.destroy();
    };
  }, [enabled]);
  return null;
}
