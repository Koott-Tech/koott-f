'use client';

/**
 * One quiet transition between the Koott 2.0 client screens: Home, a therapist's
 * profile, Booking, Account, My sessions and Session details.
 *
 * Next remounts a root template only when the first URL segment changes, so
 * /profile → /profile/sessions keeps the same instance. The fade is therefore
 * driven by the pathname, not by mounting, and runs on every client-side move.
 * - Opacity only. A transform would make the wrapper the containing block for
 *   position:fixed children, and bottom bars and sheets would jump.
 * - Nothing on the first load: the splash in layout.js covers that.
 * - Off under prefers-reduced-motion.
 */

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { animateEl } from '@/lib/motion';
import SmoothScroll from '@/components/site/SmoothScroll';

const CLIENT_2 = /^\/($|service-page\/|book\/|profile(\/|$))/;
// Pages that get inertial wheel scrolling (SmoothScroll): the 2.0 screens and the
// condition detail pages reached from a profile.
const SMOOTH = /^\/($|service-page\/|book\/|profile(\/|$)|conditions\/)/;

/* The path last shown, kept outside the component: a move to a new first segment
   remounts this template, and Strict Mode runs effects twice. Either way a path
   fades once, and the first page never does. */
let shownPath = null;

export default function Template({ children }) {
  const path = usePathname() || '';
  const box = useRef(null);

  useEffect(() => {
    const first = shownPath === null;
    const same = shownPath === path;
    shownPath = path;
    if (first || same) return;
    const el = box.current;
    if (!el || !CLIENT_2.test(path)) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    animateEl(el, 'fade');
  }, [path]);

  return (
    <div ref={box}>
      <SmoothScroll enabled={SMOOTH.test(path)} />
      {children}
    </div>
  );
}
