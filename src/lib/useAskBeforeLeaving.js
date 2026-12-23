'use client';

import { useEffect } from 'react';

/** A plain tap or Enter on a link to another page of this site, which the router would open without leaving the document. */
function opensAnotherPage(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return false;
  const to = new URL(link.href, window.location.href);
  const here = window.location;
  return to.origin === here.origin && (to.pathname !== here.pathname || to.search !== here.search);
}

/**
 * While `active`, the browser asks, in its own words, before the page is closed, reloaded or
 * left by a link. For what is typed and kept nowhere else.
 *
 * The browser asks only when the document itself is left. So a link to another page of this
 * site is kept from the router, and the browser follows it as a full load.
 *
 * Not covered, because the browser gives no way to ask: Safari on iPhone and iPad, and Back
 * to a page of this site that was open before in the same document.
 */
export function useAskBeforeLeaving(active) {
  useEffect(() => {
    if (!active) return undefined;
    const ask = (event) => {
      event.preventDefault();
      event.returnValue = ''; // older browsers ask only with this
    };
    const pastTheRouter = (event) => { if (opensAnotherPage(event)) event.stopPropagation(); };
    window.addEventListener('beforeunload', ask);
    // On the window and on the way down: before React, which listens on the document.
    window.addEventListener('click', pastTheRouter, true);
    return () => {
      window.removeEventListener('beforeunload', ask);
      window.removeEventListener('click', pastTheRouter, true);
    };
  }, [active]);
}
