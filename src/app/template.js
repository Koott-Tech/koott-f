'use client';

/**
 * Page transitions (D1.4, MO1) on every public and client page: the old page
 * fades out over 150 ms and the new one fades in over 220 ms. Between the
 * listing, a therapist's profile and booking the pages also slide 12 px by
 * direction (forward in from the right, back in from the left).
 *
 * React's <ViewTransition> runs it, inside the navigation's own commit, so the
 * new page is never painted before its fade starts (the old useEffect fade was).
 * - The move is read from the paths (lib/pageTransition) and written on <html>
 *   as data-k-page-nav in a layout effect, which runs inside the transition's
 *   update, before the browser builds the animation. The CSS in motion.css only
 *   animates the page while that attribute is there, so other transitions on a
 *   page (filters, Suspense reveals, refreshes) swap at once, as before.
 * - The header, Home's floating bar, the Book and Continue bars and the WhatsApp
 *   button carry their own view-transition-name (their CSS modules) and hold still.
 * - Nothing on the first load (the splash in layout.js covers that), while the
 *   splash or Booked's curtain is up, under prefers-reduced-motion, or on staff
 *   pages, which get no <ViewTransition> at all.
 * - Browsers without View Transitions, and browser Back/Forward (React skips
 *   those), just swap the page.
 *
 * Next remounts a root template only when the first URL segment changes, so
 * /profile → /profile/sessions keeps the same instance: that move is the
 * boundary's `update` (k-page-update: the old page goes at once and the new one
 * fades in, as its snapshot would sit at the wrong scroll); a move to another
 * segment is its `exit` and `enter` (k-page: fade out, then fade in).
 */

import { useLayoutEffect, ViewTransition } from 'react';
import { usePathname } from 'next/navigation';
import SmoothScroll from '@/components/site/SmoothScroll';
import { PAGE_NAV_ATTR, isStaffPath, pageNavDirection } from '@/lib/pageTransition';

// Pages that get inertial wheel scrolling (SmoothScroll): the 2.0 screens and the
// condition detail pages reached from a profile.
const SMOOTH = /^\/($|service-page\/|book\/|profile(\/|$)|conditions\/)/;

/* The path last shown, kept outside the component: a move to a new first segment
   remounts this template, and Strict Mode runs effects twice. Either way a move is
   seen once, and the first page never animates. */
let shownPath = null;
let navToken = 0;

/** The splash or Booked's curtain is over the page: it does the reveal. */
function curtainUp(doc) {
  if (doc.querySelector('[data-booked-curtain]')) return true;
  return !doc.body?.classList.contains('loaded');
}

function markMove(from, to) {
  const doc = document;
  const root = doc.documentElement;
  const dir = pageNavDirection(from, to);
  if (!dir || curtainUp(doc) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    root.removeAttribute(PAGE_NAV_ATTR);
    return;
  }
  const token = ++navToken;
  root.setAttribute(PAGE_NAV_ATTR, dir);
  const clear = () => { if (token === navToken) root.removeAttribute(PAGE_NAV_ATTR); };
  // The running transition, when there is one; otherwise nothing animates.
  const vt = doc.activeViewTransition || doc.__reactViewTransition;
  if (vt?.finished) vt.finished.then(clear, clear);
  // Belt and braces: never left on, whatever the browser does.
  setTimeout(clear, 1500);
}

export default function Template({ children }) {
  const path = usePathname() || '';
  // A change of page in this render: the boundary's update animates only then.
  const moving = shownPath !== null && shownPath !== path;

  useLayoutEffect(() => {
    const from = shownPath;
    if (from === path) return;
    shownPath = path;
    if (from !== null) markMove(from, path);
  }, [path]);

  const page = (
    <div>
      <SmoothScroll enabled={SMOOTH.test(path)} />
      {children}
    </div>
  );
  if (isStaffPath(path)) return page;
  return (
    <ViewTransition enter="k-page" exit="k-page" update={moving ? 'k-page-update' : 'none'} default="none">
      {page}
    </ViewTransition>
  );
}
