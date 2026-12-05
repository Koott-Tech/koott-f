'use client';

/**
 * The bottom sheet a row on Review and pay opens to change one choice in place
 * (km-sheet + km-scrim from motion.css, with their exit). On a tablet and up the
 * same sheet sits centred (BookingFlow's `.bfx-sheet-wrap` rules).
 */

import { useEffect } from 'react';
import { useMotionPresence } from '@/lib/motion';

export default function EditSheet({ open, title, onClose, children, footer }) {
  const { mounted, closing } = useMotionPresence(Boolean(open), 200);

  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <div className="bfx-sheet-wrap bfx-edit-wrap" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button" className="bfx-sheet-veil km-scrim" aria-label="Close"
        data-closing={closing || undefined} onClick={onClose}
      />
      <div className="bfx-sheet bfx-edit-sheet km-sheet" data-closing={closing || undefined}>
        <span className="bfx-sheet-grip" aria-hidden />
        <div className="bfx-edit-head">
          <h2 className="bfx-sheet-h">{title}</h2>
          <button type="button" className="bfx-edit-x" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="bfx-edit-body">{children}</div>
        {footer && <div className="bfx-edit-foot">{footer}</div>}
      </div>
    </div>
  );
}
