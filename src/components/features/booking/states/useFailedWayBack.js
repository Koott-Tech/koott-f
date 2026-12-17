'use client';

import { useEffect, useRef } from 'react';
import { sheetManager } from '@/components/primitives/Sheet/sheetManager';

/**
 * The Failed state's way back (story 4.3, requirement 3; EX-5, EX-13; 3.11's focus
 * rules). The header's Back closes it through `onClose` (useBookingFlow.back); this
 * hook adds the rest:
 *
 *   - Esc closes it, only while it shows and no sheet or dialog is open (an open
 *     sheet's Esc is the sheet's), and only an Esc nothing else has handled;
 *   - focus moves to the Failed heading when it opens, and to Review's heading
 *     when it closes (after React's commit, so the heading is there).
 *
 *   useFailedWayBack({ failed, onClose, failedHeadingRef, reviewHeadingRef });
 *
 * Both headings carry tabIndex -1 (focus from code only).
 */
export function useFailedWayBack({ failed, onClose, failedHeadingRef, reviewHeadingRef }) {
  const wasFailed = useRef(false);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    if (failed) {
      wasFailed.current = true;
      failedHeadingRef?.current?.focus();
      return;
    }
    if (!wasFailed.current) return;
    wasFailed.current = false;
    reviewHeadingRef?.current?.focus();
  }, [failed, failedHeadingRef, reviewHeadingRef]);

  useEffect(() => {
    if (!failed) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || sheetManager.openId()) return;
      close.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [failed]);
}

export default useFailedWayBack;
