'use client';

import { useEffect } from 'react';

const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const RECHECK_MS = [120, 400];
// After a close, React Aria puts focus back on the opener a frame after the
// dialog leaves the DOM (at the end of its exit animation). Look once the
// dialogs are gone and that has had time to happen; give up after a while.
const AFTER_GONE_MS = 100;
const GIVE_UP_MS = 3000;
// The admin shell's <main> (AdminShell's MAIN_ID, tabIndex -1).
const MAIN_SELECTOR = '#admin-main';

// The last element outside any dialog that had focus: the drawer's opener.
// React Aria doesn't always return focus to it (a drawer opened from a table
// row by keyboard ends with focus on <body>), so restoreAfterClose does.
let lastOutsideFocus = null;
let trackingDoc = null;
function trackOutsideFocus(doc) {
  if (trackingDoc === doc) return;
  trackingDoc = doc;
  doc.addEventListener(
    'focusin',
    (event) => {
      const el = event.target;
      if (el instanceof Element && !el.closest(DIALOG_SELECTOR)) lastOutsideFocus = el;
    },
    true,
  );
}
if (typeof document !== 'undefined') trackOutsideFocus(document);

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
 * Any dialog in the document, the closing one included: it stays in the DOM
 * through its exit animation, and React Aria restores focus only when it
 * goes, so wait for that rather than step in first.
 */
function anyDialogInDocument(doc) {
  return doc.querySelector(DIALOG_SELECTOR) !== null;
}

/**
 * After a drawer closes, React Aria returns focus to the element that had it
 * when the drawer opened. When there was none (opened from the URL, from ⌘K
 * on another page) or it is gone (a ⋮ menu item, a re-rendered row), focus
 * would fall to <body>: send it back to the opener if it is still on the
 * page (React Aria misses a table row opened by keyboard), else to the page's <main> instead, so the next
 * Tab starts from the page, not the top of the document.
 */
function restoreAfterClose(doc, opener) {
  const win = doc.defaultView ?? window;
  let timer = 0;
  const stop = () => {
    observer.disconnect();
    win.clearTimeout(timer);
    win.clearTimeout(giveUp);
  };
  const check = () => {
    stop();
    if (!focusIsLost(doc) || anyDialogInDocument(doc)) return;
    if (opener?.isConnected) {
      opener.focus({ preventScroll: true });
      if (doc.activeElement === opener) return;
    }
    const main = doc.querySelector(MAIN_SELECTOR) ?? doc.querySelector('main');
    if (!main) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
  };
  const watch = () => {
    win.clearTimeout(timer);
    if (!anyDialogInDocument(doc)) timer = win.setTimeout(check, AFTER_GONE_MS);
  };
  const observer = new win.MutationObserver(watch);
  observer.observe(doc.body, { childList: true, subtree: true });
  const giveUp = win.setTimeout(stop, GIVE_UP_MS);
  watch();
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
 * acts. On close, if focus has nowhere to go back to, it goes to the shell's
 * <main> (see restoreAfterClose).
 */
export default function useKeepDrawerFocus(isOpen, anchorRef) {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const doc = anchorRef.current?.ownerDocument ?? document;
    const win = doc.defaultView ?? window;
    trackOutsideFocus(doc);
    const active = doc.activeElement;
    const opener =
      active && active !== doc.body && !active.closest?.(DIALOG_SELECTOR) ? active : lastOutsideFocus;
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
      restoreAfterClose(doc, opener);
    };
  }, [isOpen, anchorRef]);
}
