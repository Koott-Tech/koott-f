'use client';

import { useCallback, useEffect, useInsertionEffect, useRef } from 'react';
import { toast } from '@/components/board/base/toast/toast';
import { isTypingTarget } from './useTableShortcuts';

// ⌘Z / Ctrl+Z runs the newest Undo still open. The toast's Undo button is
// out of reach by Tab while a drawer holds focus, so this is the keyboard
// path to it. Typing fields keep their own undo.
const openUndos = [];
let listening = false;

export function isUndoShortcut(event) {
  if (!event || event.defaultPrevented || event.isComposing) return false;
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return false;
  if (String(event.key).toLowerCase() !== 'z') return false;
  return !isTypingTarget(event.target);
}

function onUndoKey(event) {
  if (!openUndos.length || !isUndoShortcut(event)) return;
  event.preventDefault();
  openUndos[openUndos.length - 1]();
}

function addOpenUndo(undo) {
  openUndos.push(undo);
  if (!listening && typeof document !== 'undefined') {
    document.addEventListener('keydown', onUndoKey);
    listening = true;
  }
}

/** How long Undo stays on offer (15 s; it was 8 s, too short to notice). */
export const UNDO_MS = 15000;

/** How long past `timeout` Undo can still run while its toast is held open. */
export const UNDO_GRACE_MS = 60_000;

/** "⌘Z" on a Mac, "Ctrl+Z" elsewhere. */
export function undoShortcutLabel() {
  if (typeof navigator === 'undefined') return 'Ctrl+Z';
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '') ? '⌘Z' : 'Ctrl+Z';
}

function removeOpenUndo(undo) {
  const i = openUndos.findIndex((fn) => fn === undo || fn.undo === undo);
  if (i >= 0) openUndos.splice(i, 1);
  if (!openUndos.length && listening) {
    document.removeEventListener('keydown', onUndoKey);
    listening = false;
  }
}

/**
 * useUndoable(action, inverse, { message, timeout = UNDO_MS, apply, rollback, errorMessage, undoneMessage })
 *
 * Returns `run(...args)`. run:
 *   1. calls `apply(...args)` (optional, sync): the optimistic local change;
 *   2. awaits `action(...args)`. If it throws, calls `rollback(...args)` and
 *      shows an error toast; run resolves to { ok: false, error };
 *   3. otherwise shows a toast (`message`, a string or (result, ...args) => string)
 *      with an Undo button for `timeout` ms, and resolves to { ok: true, result }.
 * Undo (inside the window) calls `rollback(...args)` then awaits
 * `inverse(result, ...args)`. If inverse throws, `apply(...args)` runs again
 * and an error toast shows. After `timeout` Undo does nothing. While the
 * window is open, ⌘Z / Ctrl+Z (outside a text field) runs the newest open
 * Undo of any useUndoable on the page.
 * `inverse` is a plain async function, so pages wire their revert endpoint in.
 * The toast says how long Undo lasts and names the shortcut; it stays while
 * hovered, and Undo then works until it leaves (closing it ends the window).
 */
export default function useUndoable(action, inverse, options = {}) {
  const latest = useRef({ action, inverse, options });
  useInsertionEffect(() => {
    latest.current = { action, inverse, options };
  });
  const timers = useRef(new Set());
  const undos = useRef(new Set());

  useEffect(() => {
    const set = timers.current;
    const mine = undos.current;
    return () => {
      set.forEach(clearTimeout);
      set.clear();
      mine.forEach(removeOpenUndo);
      mine.clear();
    };
  }, []);

  return useCallback(async (...args) => {
    const { action: act, options: opts } = latest.current;
    const {
      message = 'Done',
      timeout = UNDO_MS,
      apply,
      rollback,
      errorMessage = 'That didn’t work. Nothing was changed.',
      undoneMessage = 'Undone',
      undoErrorMessage = 'Couldn’t undo that.',
    } = opts;

    apply?.(...args);
    let result;
    try {
      result = await act(...args);
    } catch (error) {
      rollback?.(...args);
      toast.error(errorMessage, { description: error?.message });
      return { ok: false, error };
    }

    let open = true;
    const close = () => {
      open = false;
      clearTimeout(timer);
      timers.current.delete(timer);
      removeOpenUndo(undo);
    };
    // Undo lasts as long as its toast: the toast pauses while hovered or
    // focused, and its onDismiss ends the window. This timer is only a cap
    // in case a toast never reports leaving.
    const timer = setTimeout(close, timeout + UNDO_GRACE_MS);
    timers.current.add(timer);

    const undo = async () => {
      if (!open) return;
      open = false;
      clearTimeout(timer);
      timers.current.delete(timer);
      removeOpenUndo(undo);
      rollback?.(...args);
      try {
        await latest.current.inverse(result, ...args);
        toast.success(undoneMessage);
      } catch (error) {
        apply?.(...args);
        toast.error(undoErrorMessage, { description: error?.message });
      }
    };

    const title = typeof message === 'function' ? message(result, ...args) : message;
    const seconds = Math.round(timeout / 1000);
    const toastId = toast.success(title, {
      duration: timeout,
      description: `Undo within ${seconds} seconds, or press ${undoShortcutLabel()}.`,
      actions: [{ label: 'Undo', onClick: undo }],
      onDismiss: () => {
        if (open) close();
      },
    });
    // The shortcut path: undo, and take the toast away as its button does.
    const undoByKey = () => {
      toast.dismiss(toastId);
      return undo();
    };
    undoByKey.undo = undo;
    undos.current.add(undoByKey);
    addOpenUndo(undoByKey);
    return { ok: true, result, undo };
  }, []);
}
