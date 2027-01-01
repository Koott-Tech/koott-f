'use client';

/**
 * "Filters cleared  Undo" (31 Dec design, Figma D18 in 11077:16415): a dark pill at the
 * foot of the screen for 5 seconds after Clear. It waits while the pointer or the focus
 * is on it, so Undo never goes away under a finger. The search says "Recent searches
 * cleared" with it (`text`, C4), above the keyboard (`className`).
 */

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import s from './UndoToast.module.css';

export const UNDO_MS = 5000;

export function UndoToast({ onUndo, onDone, container = null, text = 'Filters cleared', className }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return undefined;
    const t = setTimeout(onDone, UNDO_MS);
    return () => clearTimeout(t);
  }, [held, onDone]);

  return createPortal(
    <div
      className={clsx(s.toast, className)}
      role="status"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span>{text}</span>
      <button type="button" className={s.undo} onClick={onUndo}>Undo</button>
    </div>,
    container || document.body,
  );
}

export default UndoToast;
