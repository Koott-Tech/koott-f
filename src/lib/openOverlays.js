/**
 * Which sheets and dialogs are open right now (story 2.1, requirement 6).
 *
 * The floating WhatsApp button hides while any sheet or dialog is open and
 * comes back when the last one closes. Rather than each overlay knowing about
 * the button (or the button sniffing the DOM), every overlay holds a place in
 * this small store while it is open:
 *
 *   - every `Sheet` (and the Select's phone list, and SiteMenu, which are built
 *     on it) holds one through `SheetSurface`;
 *   - the login popup (`AuthModal`) holds one while `open`;
 *   - any other dialog joins with one line: `useOverlayHold(isOpen)`.
 *
 * Readers subscribe with `useAnyOverlayOpen()`. On the server, and while React
 * hydrates, nothing is open, so the server HTML always has the button.
 *
 *   const release = holdOverlay('login');   // something opened
 *   release();                              // it closed
 *   anyOverlayOpen();                       // true while any hold is kept
 */

import { useEffect, useId, useSyncExternalStore } from 'react';

const holds = new Set();
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

/** Mark an overlay open; returns the function that marks it closed again. */
export function holdOverlay(id) {
  const key = id ?? Symbol('overlay');
  holds.add(key);
  emit();
  return () => {
    if (holds.delete(key)) emit();
  };
}

/** True while at least one overlay is open. */
export function anyOverlayOpen() {
  return holds.size > 0;
}

/** Subscribe to changes (useSyncExternalStore's shape). */
export function subscribeOverlays(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Tests only: forget every hold. */
export function resetOverlays() {
  holds.clear();
  emit();
}

const serverSnapshot = () => false;

/** Re-renders when overlays open and close; false on the server. */
export function useAnyOverlayOpen() {
  return useSyncExternalStore(subscribeOverlays, anyOverlayOpen, serverSnapshot);
}

/** Hold a place in the store while `isOpen` is true. */
export function useOverlayHold(isOpen) {
  const id = useId();
  useEffect(() => {
    if (!isOpen) return undefined;
    return holdOverlay(id);
  }, [isOpen, id]);
}
