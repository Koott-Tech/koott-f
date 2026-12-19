/**
 * Home's full-screen booking view (D2.3, H3): when the therapist list reaches
 * the top, the site bar tucks away (slides up) and the search and chips pin at
 * the top; back above the list, the bar comes back.
 *
 * How it is drawn (Home.module.css, D9.2): the search and chips are plain
 * sticky at the top of the screen (top: 0), so they scroll with the page and pin
 * exactly when they reach the top. On, the bar slides up out of sight (a
 * transform; it is fixed, so nothing in the page moves). The band itself never
 * changes when the view turns on or off. (D2.3–D2.6 stuck the band under the
 * bar, a bar's height early, and slid it up 66 px when the view turned on: it
 * snapped before the cards arrived, and "Consult a therapist" ended with that
 * slide on top of its own scroll.)
 *
 * Read from where things are, never from which way the page last moved, so a
 * small bounce can't flicker it:
 *   markTop        px from the window's top to where the search rests in the page
 *                  (a zero-height mark just above it: the sticky band itself
 *                  can't be measured once it sticks)
 *   sectionBottom  px from the window's top to the list section's end
 *   barHeight      the site bar's height
 *   pinHeight      the search and chips' height
 *
 * On: the search has come up to the bar's lower edge (the bar starts to leave
 * as the band reaches it, and is gone by the time the band pins at the top), and
 * the section still reaches below the band (past that the band lets go and
 * scrolls away, and the bar is back for the rest of the page).
 */
export function isBookingView({ markTop, sectionBottom, barHeight, pinHeight }) {
  if (![markTop, sectionBottom, barHeight, pinHeight].every(Number.isFinite)) return false;
  return markTop <= barHeight && sectionBottom > barHeight + pinHeight;
}

/**
 * Where to scroll (document px) so "Consult a therapist" opens the list in the
 * booking view with the first card straight under the pinned search and chips.
 *
 *   markDocY   the search's resting place in the page (the pin mark's document y)
 *   pinnedTop  where the band's top sits on screen once pinned: 0, as the bar has
 *              tucked away and the band slid up by its height (D2.3)
 *
 * The band's place in the page is where it shows pinned (sticky at 0, never
 * moved), so at markDocY - pinnedTop the mark is at pinnedTop (≤ the bar's
 * height, so isBookingView is on and the bar is tucked, as it stays) and the
 * first card follows the chips directly. One scroll there, nothing to correct.
 */
export function bookingViewScrollY({ markDocY, pinnedTop = 0 }) {
  if (!Number.isFinite(markDocY)) return 0;
  const top = Number.isFinite(pinnedTop) ? pinnedTop : 0;
  return Math.max(0, Math.round(markDocY - top));
}
