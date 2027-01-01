'use client';

/**
 * NavPendingHint (D11.14): a click that starts a move to another page answers at
 * once, before the next page has rendered. The press itself scales the link
 * (motion.css, "Press feedback"); this adds a 2 px bar along the top of the
 * screen that appears only if the new page takes longer than --km-dur-nav-wait
 * (120 ms), so a quick move shows nothing extra.
 *
 * - A capture listener on the document sees a plain left click on a same-site
 *   link to another path (not a new tab, a download, a modifier click or a
 *   link to this page or its #anchor) and sets data-k-nav-pending on <html>.
 * - The bar's look and timing live in motion.css (.km-nav-hint); the attribute
 *   only switches it on. It goes when the path changes, when the page is left
 *   or restored (pagehide, pageshow, popstate), and after a few seconds whatever
 *   happens, so it can never stay on.
 * - Opacity and a scaleX crawl only; under prefers-reduced-motion it simply fades in.
 */

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import '@/lib/sheetHistory'; // listens for Back from the start, before the router (see there)

export const NAV_PENDING_ATTR = 'data-k-nav-pending';
const GIVE_UP_MS = 8000;

/**
 * Whether a click on `anchor` starts a move to another page of this site.
 * Pure apart from its arguments, so it is unit-tested on its own.
 */
export function startsPageMove(event, anchor, here) {
  if (!anchor || event.defaultPrevented) return false;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.hasAttribute('download')) return false;
  const target = anchor.getAttribute('target');
  if (target && target !== '_self') return false;
  const raw = anchor.getAttribute('href');
  if (!raw || raw.startsWith('#')) return false;
  let url;
  try {
    url = new URL(raw, here.href);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.origin !== here.origin) return false;
  return url.pathname !== here.pathname;
}

export default function NavPendingHint() {
  const path = usePathname();

  // The new path has rendered: the move is done.
  useEffect(() => {
    document.documentElement.removeAttribute(NAV_PENDING_ATTR);
  }, [path]);

  useEffect(() => {
    const root = document.documentElement;
    let giveUp = 0;
    const clear = () => {
      window.clearTimeout(giveUp);
      root.removeAttribute(NAV_PENDING_ATTR);
    };
    const onClick = (event) => {
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!startsPageMove(event, anchor, window.location)) return;
      window.clearTimeout(giveUp);
      root.setAttribute(NAV_PENDING_ATTR, '');
      giveUp = window.setTimeout(clear, GIVE_UP_MS);
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', clear);
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', clear);
    return () => {
      clear();
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', clear);
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pageshow', clear);
    };
  }, []);

  return <div className="km-nav-hint" aria-hidden="true" />;
}
