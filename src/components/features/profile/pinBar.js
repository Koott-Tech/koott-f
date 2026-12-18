/**
 * The profile's top bar pin (D7b, MO2 gap 12). Once the name has scrolled under
 * the bar, the bar is pinned: its warm backdrop and the name pill fade in. The
 * state is written straight onto the elements, so scrolling re-renders nothing:
 * `data-pinned` on the bar (CSS draws the look from it), and the pill becomes
 * reachable (no aria-hidden, back in the tab order) only while it shows.
 */

/** Write the pinned state onto the bar and its pill. Safe with missing nodes. */
export function applyPinned(bar, pill, on) {
  if (bar) bar.toggleAttribute('data-pinned', Boolean(on));
  if (pill) {
    if (on) pill.removeAttribute('aria-hidden');
    else pill.setAttribute('aria-hidden', 'true');
    pill.tabIndex = on ? 0 : -1;
  }
}
