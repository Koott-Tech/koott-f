'use client';

/**
 * What a "Can help you with" chip opens: a small sheet with the concern's name and a
 * short, plain-language line or two about it. Nothing to press but the close: the
 * veil, the ✕ and Escape all dismiss it. Rises from the bottom on a
 * phone (full width at any phone size) and sits centred from 600 px.
 */

import { useEffect } from 'react';
import { useMotionPresence } from '@/lib/motion';
import { concernFor, shortAbout } from '@/data/concernDetails';

export default function ConcernSheet({ raw, label, onClose }) {
  const open = raw != null;
  const { mounted, closing } = useMotionPresence(open, 200);
  const concern = open ? concernFor(raw) : null;

  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <div className="tpf-cs" role="dialog" aria-modal="true" aria-labelledby="tpf-cs-h" data-lenis-prevent>
      <button
        type="button" className="tpf-cs-veil km-scrim" aria-label="Close"
        data-closing={closing || undefined} onClick={onClose}
      />
      <div className="tpf-cs-sheet km-sheet" data-closing={closing || undefined}>
        <span className="tpf-cs-grip" aria-hidden="true" />
        <div className="tpf-cs-head">
          <h2 id="tpf-cs-h" className="tpf-cs-h">{label || concern?.title}</h2>
          <button type="button" className="tpf-cs-x" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
        {concern && <p className="tpf-cs-p">{shortAbout(concern)}</p>}
      </div>
    </div>
  );
}
