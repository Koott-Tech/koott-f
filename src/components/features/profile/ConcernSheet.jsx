'use client';

/**
 * What a "Can help you with" chip opens: a small sheet with the concern's name and a
 * short, plain-language line or two about it. Nothing to press but the close: the
 * veil, the ✕ and Escape all dismiss it. Rises from the bottom on a phone and sits
 * centred from 600 px. Today's look, kept (story 3.2, requirement 9); it was
 * profile2/ConcernSheet with the injected .tpf-cs rules.
 */

import { useId, useRef } from 'react';
import { useModalDialog } from '@/components/primitives/Sheet';
import { useMotionPresence } from '@/lib/motion';
import { concernFor, shortAbout } from '@/data/concernDetails';
import styles from './ConcernSheet.module.css';

export default function ConcernSheet({ raw, label, onClose }) {
  const open = raw != null;
  const { mounted, closing } = useMotionPresence(open, 200);
  const concern = open ? concernFor(raw) : null;
  const headingId = useId();
  // Story 3.11: focus moves in, Tab stays inside, Esc closes, the page behind is
  // hidden from screen readers, and focus goes back to the chip that opened it.
  const rootRef = useRef(null);
  useModalDialog(rootRef, { isOpen: open && mounted, onClose });

  if (!mounted) return null;
  return (
    <div ref={rootRef} tabIndex={-1} className={styles.root} role="dialog" aria-modal="true" aria-labelledby={headingId} data-lenis-prevent data-concern-sheet="">
      <button
        type="button" className={`${styles.veil} km-scrim`} aria-label="Close"
        data-closing={closing || undefined} onClick={onClose}
      />
      <div className={`${styles.sheet} km-sheet`} data-closing={closing || undefined}>
        <span className={styles.grip} aria-hidden="true" />
        <div className={styles.head}>
          <h2 id={headingId} className={styles.title}>{label || concern?.title}</h2>
          <button type="button" className={styles.x} aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" aria-hidden="true" style={{ width: 14, height: 14 }}><path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
        {concern && <p className={styles.text}>{shortAbout(concern)}</p>}
      </div>
    </div>
  );
}
