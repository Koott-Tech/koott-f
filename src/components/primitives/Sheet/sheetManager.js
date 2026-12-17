/**
 * One sheet at a time (story 1.4; EXPERIENCE › EX-5). Every Sheet registers
 * here while it is open; opening a sheet closes the one before it, so sheets
 * and dialogs never stack. Module state is per browser tab, which is what EX-5
 * means; on the server nothing is ever open.
 *
 *   const release = sheetManager.open(id, close);   // closes the sheet open before, if any
 *   release();                                      // this sheet has closed
 *   sheetManager.closeAll();                        // e.g. on a route change
 *   sheetManager.openId();                          // the open sheet's id, or null
 *
 * Back (story 3.12): while a sheet is open the page holds one history entry
 * of its own, so the browser's or the phone's Back closes the sheet and stays on
 * the page (lib/sheetHistory).
 *
 * Focus: when B replaces A, react-aria hands A's return target (the control
 * that opened A) on to B, so closing B puts focus back where A was opened from.
 */

import { sheetHistory } from '@/lib/sheetHistory';

let current = null; // { id, close }

export const sheetManager = {
  open(id, close) {
    const before = current;
    current = { id, close };
    // Story 3.12: Back closes the open sheet first (lib/sheetHistory).
    const releaseBack = sheetHistory.open(id, () => {
      if (current?.id === id) current.close();
    });
    if (before && before.id !== id) before.close();
    return () => {
      if (current?.id === id) current = null;
      releaseBack();
    };
  },
  closeAll() {
    const open = current;
    current = null;
    open?.close();
  },
  openId() {
    return current?.id ?? null;
  },
};

export default sheetManager;
