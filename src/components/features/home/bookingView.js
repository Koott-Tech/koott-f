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
export function isBookingView({ markTop, sectionBottom, barHeight, pinHeight, lead = 0 }) {
  if (![markTop, sectionBottom, barHeight, pinHeight].every(Number.isFinite)) return false;
  const ahead = Number.isFinite(lead) && lead > 0 ? lead : 0;
  return markTop <= barHeight + ahead && sectionBottom > barHeight + pinHeight;
}

/*
 * The bar tucks a little ahead (D9.3's fix to D9.2). A script only learns where
 * the page is a frame or two after a touch flick has moved it (the scroll runs
 * off the main thread), and the bar's 400 ms drawer slide is slower than a
 * flick: the chips slid under the leaving bar for a frame or two. So:
 *
 *   lead      the bar starts when the search is this far below its lower edge:
 *             a few px at rest, plus how far the page goes in TUCK_LATENCY_MS at
 *             the speed it is scrolling down (px per ms). Slow scrolls tuck
 *             practically on the line; only a fast flick tucks earlier.
 *   duration  the slide is short enough that the bar's lower edge stays above the
 *             search all the way: its curve slows down as it goes, so it is
 *             enough that the bar is gone by the time the search, at that speed,
 *             reaches the top. Never longer than the drawer's own 400 ms.
 *
 * The band itself never moves: it is plain sticky and pins exactly at the top.
 */
export const TUCK_SLACK = 8;
export const TUCK_LATENCY_MS = 50;

/** px ahead of the bar's lower edge at which the bar starts to tuck, for a downward speed in px per ms. */
export function tuckLead(speed) {
  const v = Number.isFinite(speed) && speed > 0 ? speed : 0;
  return TUCK_SLACK + Math.round(v * TUCK_LATENCY_MS);
}

/**
 * The tuck's length (ms) when it starts with the search `markTop` px from the
 * top, the bar `barHeight` tall, the page going down at `speed` px per ms.
 */
export function tuckDuration({ markTop, barHeight, speed, max = 400 }) {
  const v = Number.isFinite(speed) && speed > 0 ? speed : 0;
  if (!v || !Number.isFinite(markTop) || !Number.isFinite(barHeight)) return max;
  // Where the search is when the bar actually starts (after the script's lag).
  const room = Math.max(0, markTop - v * TUCK_LATENCY_MS);
  return Math.max(0, Math.min(max, Math.floor(room / v)));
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
