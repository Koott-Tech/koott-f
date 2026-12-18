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

/** Where to scroll (document px) so the list opens in the booking view. One px
    past the line, so rounding can't leave it just short. */
export function bookingViewScrollY({ markDocY, barHeight }) {
  return Math.max(0, markDocY - barHeight + 1);
}
