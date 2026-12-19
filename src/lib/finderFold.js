/**
 * The sticky search band's fold (D11.5; Figma 10707:13173 → 10707:13454), on
 * Home and the listing. Pinned, the band shows the search and the filter chips;
 * once the visitor has gone on down the list, the chips fold away and the search
 * makes room for a round filter button; going back up, the chips return.
 *
 * Read from how far the page has gone past the band's pin point (`d`, px; 0 or
 * less: not pinned yet), with hysteresis, so a small bounce or a slow drift at
 * the line never flickers it:
 *   - it folds only past FOLD_AFTER, and only after FOLD_DOWN px of going down
 *     since its lowest point while open;
 *   - it opens after OPEN_UP px of going up since its deepest point while
 *     folded, and always once the band is no longer pinned.
 *
 * State: { folded, low, high } (low: the least `d` seen while open; high: the
 * most while folded). Pure; the hook (lib/useFinderFold) feeds it each frame.
 */

export const FOLD_AFTER = 80;
export const FOLD_DOWN = 24;
export const OPEN_UP = 40;

export const FOLD_START = Object.freeze({ folded: false, low: 0, high: 0 });

export function foldStep(state, d) {
  const st = state || FOLD_START;
  if (!Number.isFinite(d)) return st;
  if (d <= 0) return { folded: false, low: d, high: d };
  if (st.folded) {
    const high = Math.max(st.high, d);
    if (high - d >= OPEN_UP) return { folded: false, low: d, high: d };
    return { folded: true, low: d, high };
  }
  const low = Math.min(st.low, d);
  if (d >= FOLD_AFTER && d - low >= FOLD_DOWN) return { folded: true, low: d, high: d };
  return { folded: false, low, high: d };
}
