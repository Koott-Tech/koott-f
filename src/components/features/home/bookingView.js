/**
 * Home's full-screen booking view (D2.3, H3): when the therapist list reaches
 * the top, the site bar tucks away (slides up) and the search and chips pin at
 * the top; back above the list, the bar comes back.
 *
 * How it is drawn (Home.module.css): the search and chips are sticky just under
 * the bar (top: the bar's height). On, the bar slides up by its height and the
 * sticky band slides up by the same height on the same curve, so they move as
 * one and only transforms change.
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
 * On: the search has come up to the bar's lower edge, and the section still
 * reaches below the band (past that the band lets go and scrolls away, and the
 * bar is back for the rest of the page).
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
 * The band's place in the flow has to be where it shows pinned. D2.3 stopped
 * one bar's height short (markDocY - barHeight + 1): the band stuck at the bar's
 * height and then slid up to 0, but the cards stay in the flow under the band's
 * own place, so a bar-high gap (65 px, plus the list's 24) opened between the
 * pinned chips and the first card (D2.6). At markDocY - pinnedTop the mark is at
 * pinnedTop (≤ the bar's height, so isBookingView is on) and the band, stuck and
 * slid up, is drawn exactly over its own place: the cards follow it directly.
 */
export function bookingViewScrollY({ markDocY, pinnedTop = 0 }) {
  if (!Number.isFinite(markDocY)) return 0;
  const top = Number.isFinite(pinnedTop) ? pinnedTop : 0;
  return Math.max(0, Math.round(markDocY - top));
}
