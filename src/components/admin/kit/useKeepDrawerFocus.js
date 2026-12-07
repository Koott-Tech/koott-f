'use client';

import { useEffect } from 'react';

const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';

function focusIsLost(doc) {
  const active = doc.activeElement;
  return !active || active === doc.body || active === doc.documentElement;
}

/** Another dialog (a nested confirm, say) is still on screen: it owns focus. */
function otherDialogOpen(doc, dialog) {
  for (const el of doc.querySelectorAll(DIALOG_SELECTOR)) {
    if (el !== dialog && !dialog.contains(el) && !el.contains(dialog)) return true;
  }
  return false;
}

/**
 * Keeps focus inside an open drawer. When focus would drop to <body> while
 * the drawer is open (a nested dialog closed and the ⋮ menu that opened it is
 * gone, or the focused button was re-rendered away), it goes back to the
 * drawer's dialog element, so Escape and Tab keep working.
 *
 *   const anchorRef = useRef(null);
 *   useKeepDrawerFocus(isOpen, anchorRef); // anchorRef on any node inside the dialog
 *
 * Watches DOM changes and focusout while open; checks one frame later, after
 * React Aria has had its turn to restore focus.
 */
export default function useKeepDrawerFocus(isOpen, anchorRef) {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const doc = anchorRef.current?.ownerDocument ?? document;
    const win = doc.defaultView ?? window;
    let frame = 0;

    const check = () => {
      frame = 0;
      const dialog = anchorRef.current?.closest?.(DIALOG_SELECTOR);
      if (!dialog || !dialog.isConnected) return;
      if (!focusIsLost(doc) || otherDialogOpen(doc, dialog)) return;
      dialog.focus({ preventScroll: true });
    };
    const schedule = () => {
      if (!frame) frame = win.requestAnimationFrame(check);
    };

    const observer = new win.MutationObserver(schedule);
    observer.observe(doc.body, { childList: true, subtree: true });
    const onFocusOut = (event) => {
      if (!event.relatedTarget) schedule();
    };
    doc.addEventListener('focusout', onFocusOut);
    return () => {
      observer.disconnect();
      doc.removeEventListener('focusout', onFocusOut);
      if (frame) win.cancelAnimationFrame(frame);
    };
  }, [isOpen, anchorRef]);
}
