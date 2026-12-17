'use client';

/**
 * One dialog behaviour for the sheets and dialogs that draw their own surface
 * (story 3.11; UX-19, EX-3). `Sheet` gets the same from react-aria's `Modal` +
 * `Dialog`; a dialog that cannot move onto `Sheet` without changing how it looks
 * (FollowUpSheet, ConcernSheet, StoryViewer, SessionNote, SlotUnavailablePopup,
 * the legacy email panel in AuthModal) calls this hook on its root instead.
 * It adds no element, class or style, so nothing is drawn differently.
 *
 *   const root = useRef(null);
 *   useModalDialog(root, { isOpen: open, onClose: close });
 *   <div ref={root} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>…</div>
 *
 * While open:
 *   - focus moves in (`autoFocus`: the root, which then needs tabIndex -1; or
 *     false when the dialog focuses a field of its own), unless it is already in;
 *   - Tab and Shift+Tab cycle through the dialog's own controls, and focus that
 *     wanders out (a click on the page, a script) is brought back;
 *   - Esc calls `onClose` (`escape: false` when the dialog reads Esc itself);
 *   - everything outside the root is hidden from screen readers (react-aria's
 *     `ariaHideOutside`, the same call its Modal makes), so the page behind
 *     cannot be reached;
 *   - it is the only open sheet or dialog (`sheetManager`, EX-5), and the
 *     WhatsApp button steps aside (`useOverlayHold`).
 * When it closes, focus goes back to the control that had it when it opened
 * (if that control is still on the page and focus is not already elsewhere).
 */

import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { ariaHideOutside } from 'react-aria/private/overlays/ariaHideOutside';
import { useOverlayHold } from '@/lib/openOverlays';
import { sheetManager } from './sheetManager';

const TABBABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The controls inside `root` that Tab stops on, in order (visible ones, tabindex ≥ 0). */
export function tabbablesIn(root) {
  if (!root) return [];
  // Without layout (jsdom) nothing has a box, so only a laid-out root filters by it.
  const laidOut = root.getClientRects().length > 0;
  return [...root.querySelectorAll(TABBABLE)].filter((el) => {
    if (el.tabIndex < 0) return false;
    if (el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
    if (laidOut && el.getClientRects().length === 0) return false;
    if (laidOut && getComputedStyle(el).visibility === 'hidden') return false;
    return true;
  });
}

export function useModalDialog(ref, {
  isOpen = true,
  onClose,
  escape = true,
  autoFocus = true,
  restoreFocus = true,
  hold = true,
} = {}) {
  const id = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useOverlayHold(Boolean(isOpen && hold));

  // EX-5: while this dialog is open it is the only one.
  useEffect(() => {
    if (!isOpen) return undefined;
    return sheetManager.open(id, () => closeRef.current?.());
  }, [isOpen, id]);

  // Focus in, the trap, Esc, the page hidden; focus back on close. A layout
  // effect, so the control that had focus is read before the dialog's own
  // effects move it.
  useIsoLayoutEffect(() => {
    if (!isOpen) return undefined;
    const root = ref.current;
    if (!root) return undefined;
    const doc = root.ownerDocument || document;
    const before = doc.activeElement;
    const returnTo = before && before !== doc.body && !root.contains(before) ? before : null;
    const isTop = () => sheetManager.openId() === id;

    const focusFirst = (last = false) => {
      const list = tabbablesIn(root);
      const target = list.length ? list[last ? list.length - 1 : 0] : root;
      target.focus?.({ preventScroll: true });
    };

    if (autoFocus && !root.contains(doc.activeElement)) root.focus?.({ preventScroll: true });

    const onKey = (e) => {
      if (!isTop()) return;
      if (e.key === 'Escape' && escape) {
        if (e.defaultPrevented) return;
        e.preventDefault();
        closeRef.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = tabbablesIn(root);
      if (!list.length) {
        e.preventDefault();
        root.focus?.({ preventScroll: true });
        return;
      }
      const at = list.indexOf(doc.activeElement);
      if (e.shiftKey && (at <= 0)) {
        e.preventDefault();
        list[list.length - 1].focus();
      } else if (!e.shiftKey && (at === -1 || at === list.length - 1)) {
        e.preventDefault();
        list[0].focus();
      }
    };
    const onFocusIn = (e) => {
      if (!isTop()) return;
      const t = e.target;
      if (!t || root.contains(t)) return;
      // react-aria's live announcer and top-layer toasts may take focus for a moment.
      if (t.closest?.('[data-live-announcer], [data-react-aria-top-layer]')) return;
      focusFirst();
    };
    const win = doc.defaultView || window;
    win.addEventListener('keydown', onKey, true);
    win.addEventListener('focusin', onFocusIn, true);
    const showOutside = ariaHideOutside([root]);

    return () => {
      win.removeEventListener('keydown', onKey, true);
      win.removeEventListener('focusin', onFocusIn, true);
      showOutside();
      if (!restoreFocus || !returnTo) return;
      // After the commit and the close's own state updates: a layout cleanup runs
      // inside React's mutation phase, and React then puts focus back on the
      // element that had it before the commit (the dialog, while its close
      // animation keeps it mounted).
      setTimeout(() => {
        if (!returnTo.isConnected) return;
        const now = doc.activeElement;
        if (now && now !== doc.body && !root.contains(now)) return; // focus has gone somewhere on purpose
        returnTo.focus?.({ preventScroll: true });
      }, 0);
    };
  }, [isOpen, ref, id, escape, autoFocus, restoreFocus]);
}

export default useModalDialog;
