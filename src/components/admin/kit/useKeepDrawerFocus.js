'use client';

import { useEffect } from 'react';

const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const RECHECK_MS = [120, 400];

function focusIsLost(doc) {
  const active = doc.activeElement;
  return !active || active === doc.body || active === doc.documentElement;
}

/**
 * Another dialog on top of this one (a nested confirm, a form drawer, a date
 * picker's popover) is still on screen: it owns focus. Overlays are portalled
 * to <body> in the order they open, so "on top" is "later in the document".
 * A dialog underneath (the detail drawer a form drawer opened over) doesn't
 * count, so the top drawer keeps its own focus.
 */
function dialogOnTop(doc, dialog) {
  for (const el of doc.querySelectorAll(DIALOG_SELECTOR)) {
    if (el === dialog || dialog.contains(el) || el.contains(dialog)) continue;
    if (dialog.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) return true;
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
 * React Aria has had its turn to restore focus. Used by DetailDrawer and
 * FormDrawer; with a form drawer open over a detail drawer, only the top one
 * acts.
 */
export default function useKeepDrawerFocus(isOpen, anchorRef) {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const doc = anchorRef.current?.ownerDocument ?? document;
    const win = doc.defaultView ?? window;
    let frame = 0;
    const timers = new Set();

    const check = () => {
      frame = 0;
      const dialog = anchorRef.current?.closest?.(DIALOG_SELECTOR);
      if (!dialog || !dialog.isConnected) return;
      if (!focusIsLost(doc) || dialogOnTop(doc, dialog)) return;
      dialog.focus({ preventScroll: true });
    };
    // In the browser, focus can reach <body> after the last DOM change: React
    // Aria restores focus to a trigger that is already gone, and a closing
    // dialog stays in the DOM through its exit animation. So look again a
    // little later as well; each check is cheap and does nothing when focus
    // is fine.
    const schedule = () => {
      if (!frame) frame = win.requestAnimationFrame(check);
      for (const t of timers) win.clearTimeout(t);
      timers.clear();
      for (const ms of RECHECK_MS) {
        const t = win.setTimeout(() => {
          timers.delete(t);
          check();
        }, ms);
        timers.add(t);
      }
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
      for (const t of timers) win.clearTimeout(t);
    };
  }, [isOpen, anchorRef]);
}
