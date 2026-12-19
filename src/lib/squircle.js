/**
 * iOS-style continuous ("squircle") corners, Figma's corner smoothing (D11.7).
 *
 * Figma draws a smoothed corner of radius r as: a straight edge until
 * p = (1 + smoothing) · r from the corner, a cubic easing into a shorter
 * circular arc of radius r (90° · (1 − smoothing) wide, centred on 45°), and a
 * mirrored cubic back out. The maths is Figma's own ("Desperately seeking
 * squircles", Figma blog) as ported by figma-squircle (MIT, phamfoo); this file
 * re-implements it with no dependency so it can be unit tested and tree-shaken.
 *
 * Koott's frames use 60% smoothing (Figma's "iOS" preset).
 *
 * Pure functions only. The DOM side lives in lib/squircleCorners.
 */

export const SMOOTHING = 0.6;

/* The CSS `corner-shape: superellipse(K)` route (Chromium). A superellipse
   |x|^n + |y|^n = 1 (n = 2^K) drawn in a corner box of side R. Fitted to
   Figma's smoothed corner of radius r by least maximum gap (a grid search over
   R and K, distance from every point of each curve to the other): rows are
   [smoothing, R / r, K]. At Koott's 60% the best is a corner box 1.152 · r
   with superellipse(1.24): within 0.6% of r of Figma's curve (≈ 0.15 px at
   24 px), where a plain circle is 1.27% off; both meet the edge with no kink.
   (Matching only the 45° point with R = p, the reach of Figma's corner, is
   2.5% off — worse than a circle — so the box is not p.) Below 20% smoothing a
   circle is already the closest. */
const SE_FIT = [
  [0, 1, 1],
  [0.2, 1, 1],
  [0.3, 1.028, 1.052],
  [0.4, 1.048, 1.08],
  [0.5, 1.096, 1.16],
  [0.6, 1.152, 1.24],
];

/** { reach: R / r, k: K } of the superellipse closest to Figma's corner at `smoothing`. */
export function superellipseFit(smoothing) {
  const s = Math.max(0, Math.min(smoothing, SE_FIT[SE_FIT.length - 1][0]));
  let i = 1;
  while (i < SE_FIT.length - 1 && SE_FIT[i][0] < s) i += 1;
  const [s0, r0, k0] = SE_FIT[i - 1];
  const [s1, r1, k1] = SE_FIT[i];
  const t = s1 === s0 ? 0 : (s - s0) / (s1 - s0);
  return { reach: r0 + (r1 - r0) * t, k: k0 + (k1 - k0) * t };
}

const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * One corner's drawing parameters (Figma's getPathParamsForCorner, with
 * preserveSmoothing off: when the box is too small for the full smoothing, the
 * smoothing shrinks so the corner still fits its budget).
 *   radius:   the corner radius (already capped at the budget)
 *   budget:   how far along each edge this corner may reach
 * Returns { r, p, a, b, c, d, arc, smoothing } — p is how far the corner
 * reaches along each edge, `smoothing` the smoothing actually used.
 */
export function cornerParams(radius, smoothing = SMOOTHING, budget = Infinity) {
  const r = Math.max(0, Math.min(radius, budget));
  if (r === 0) return { r: 0, p: 0, a: 0, b: 0, c: 0, d: 0, arc: 0, smoothing: 0 };
  let s = Math.max(0, smoothing);
  let p = (1 + s) * r;
  if (p > budget) {
    s = Math.max(0, Math.min(s, budget / r - 1));
    p = Math.min(p, budget);
  }
  const arcMeasure = 90 * (1 - s);
  const arc = Math.sin(toRad(arcMeasure / 2)) * r * Math.SQRT2;
  const alpha = (90 - arcMeasure) / 2;
  const p3ToP4 = r * Math.tan(toRad(alpha / 2));
  const beta = 45 * s;
  const c = p3ToP4 * Math.cos(toRad(beta));
  const d = c * Math.tan(toRad(beta));
  const b = (p - arc - c - d) / 3;
  const a = 2 * b;
  return { r, p, a, b, c, d, arc, smoothing: s };
}

/* Corners in CSS order: top-left, top-right, bottom-right, bottom-left. For
   each, the two neighbours sharing an edge and which edge (w: top/bottom,
   h: left/right). */
const NEIGHBOURS = [
  [[1, 'w'], [3, 'h']],
  [[0, 'w'], [2, 'h']],
  [[3, 'w'], [1, 'h']],
  [[2, 'w'], [0, 'h']],
];

/**
 * Shares each edge between its two corners (figma-squircle's
 * distributeAndNormalize): the biggest corner goes first and takes its share
 * of both edges in proportion to the radii; later corners take what is left.
 * With four equal radii every budget is min(width, height) / 2.
 * Returns [{ radius, budget }] for TL, TR, BR, BL.
 */
export function distributeRadii(width, height, radii) {
  const rs = radii.map((v) => Math.max(0, Number(v) || 0));
  const budgets = [-1, -1, -1, -1];
  const order = [0, 1, 2, 3].sort((i, j) => rs[j] - rs[i]);
  for (const i of order) {
    const budget = Math.min(
      ...NEIGHBOURS[i].map(([j, edge]) => {
        const side = edge === 'w' ? width : height;
        if (rs[i] === 0 && rs[j] === 0) return 0;
        if (budgets[j] >= 0) return side - budgets[j];
        return (rs[i] / (rs[i] + rs[j])) * side;
      }),
    );
    budgets[i] = Math.max(0, budget);
    rs[i] = Math.min(rs[i], budgets[i]);
  }
  return rs.map((radius, i) => ({ radius, budget: budgets[i] }));
}

const n = (v) => {
  const x = Math.round(v * 100) / 100;
  return Object.is(x, -0) ? 0 : x;
};

/** Normalises a radius argument (a number or [tl, tr, br, bl]) to 4 numbers. */
function fourRadii(radii) {
  if (Array.isArray(radii)) return [0, 1, 2, 3].map((i) => Number(radii[i]) || 0);
  const r = Number(radii) || 0;
  return [r, r, r, r];
}

/**
 * The per-corner parameters for a box: [TL, TR, BR, BL] cornerParams.
 */
export function boxCorners({ width, height, radii, smoothing = SMOOTHING }) {
  const rs = fourRadii(radii);
  return distributeRadii(width, height, rs).map(({ radius, budget }) =>
    cornerParams(radius, smoothing, budget),
  );
}

/**
 * The SVG path of a smoothed rounded rectangle (Figma's squircle).
 *   width, height: the box
 *   radii:         a number or [tl, tr, br, bl] (px)
 *   smoothing:     0–1 (default 0.6)
 *   x, y:          where the box starts (default 0, 0)
 * Two-decimal numbers; relative commands inside each corner.
 */
export function squirclePath({ width, height, radii, smoothing = SMOOTHING, x = 0, y = 0 }) {
  if (!(width > 0) || !(height > 0)) return '';
  const [tl, tr, br, bl] = boxCorners({ width, height, radii, smoothing });
  const w = width;
  const h = height;
  return (
    `M${n(x + w - tr.p)} ${n(y)}` +
    corner(tr, [1, 0], [0, 1]) +
    `L${n(x + w)} ${n(y + h - br.p)}` +
    corner(br, [0, 1], [-1, 0]) +
    `L${n(x + bl.p)} ${n(y + h)}` +
    corner(bl, [-1, 0], [0, -1]) +
    `L${n(x)} ${n(y + tl.p)}` +
    corner(tl, [0, -1], [1, 0]) +
    'Z'
  );
}

/* One corner, clockwise, in relative commands. e1 is the direction of the
   edge coming in, e2 the edge going out (Figma's drawTopRightPath and its
   three rotations). */
function corner(k, e1, e2) {
  const v = (u, w) => `${n(u * e1[0] + w * e2[0])} ${n(u * e1[1] + w * e2[1])}`;
  if (!k.r) return `l${v(k.p, 0)}`;
  const { a, b, c, d, arc, r } = k;
  return (
    `c${v(a, 0)} ${v(a + b, 0)} ${v(a + b + c, d)}` +
    `a${n(r)} ${n(r)} 0 0 1 ${v(arc, arc)}` +
    `c${v(d, c)} ${v(d, b + c)} ${v(d, a + b + c)}`
  );
}

/**
 * The radii a browser actually draws for `border-radius` (CSS Backgrounds 3
 * §5.5: when two adjacent radii add up to more than their edge, all four
 * shrink by the same factor).
 */
export function cssClampRadii(width, height, radii) {
  const [tl, tr, br, bl] = fourRadii(radii);
  const f = Math.min(
    1,
    tl + tr > 0 ? width / (tl + tr) : 1,
    bl + br > 0 ? width / (bl + br) : 1,
    tl + bl > 0 ? height / (tl + bl) : 1,
    tr + br > 0 ? height / (tr + br) : 1,
  );
  return [tl * f, tr * f, br * f, bl * f];
}

/** The SVG path of a plain (circular-cornered) rounded rectangle, as CSS draws it. */
export function roundedRectPath({ width, height, radii, x = 0, y = 0 }) {
  const [tl, tr, br, bl] = cssClampRadii(width, height, radii);
  const X = x + width;
  const Y = y + height;
  return (
    `M${n(x + tl)} ${n(y)}H${n(X - tr)}A${n(tr)} ${n(tr)} 0 0 1 ${n(X)} ${n(y + tr)}` +
    `V${n(Y - br)}A${n(br)} ${n(br)} 0 0 1 ${n(X - br)} ${n(Y)}` +
    `H${n(x + bl)}A${n(bl)} ${n(bl)} 0 0 1 ${n(x)} ${n(Y - bl)}` +
    `V${n(y + tl)}A${n(tl)} ${n(tl)} 0 0 1 ${n(x + tl)} ${n(y)}Z`
  );
}

/**
 * The clip for engines without `corner-shape` (Safari, Firefox): an even-odd
 * path that keeps everything except the thin slivers between the element's
 * own (circular) rounded corners and the smoothed corner inside them.
 *
 * Three sub-paths, even-odd: a big square around the box (count 1: kept), the
 * CSS rounded rectangle (count 2: dropped), the squircle, which lies inside it
 * (count 3: kept). So the outer shadow, focus ring, anything overflowing and
 * the corner glow outside the curve are untouched; only the background,
 * content and border inside the circle but outside the squircle go.
 *   bleed: how far around the box stays visible (px, default 2000)
 * Use as `clip-path: path(evenodd, "<this>")`.
 */
export function sliverClipPath({ width, height, radii, smoothing = SMOOTHING, bleed = 2000 }) {
  if (!(width > 0) || !(height > 0)) return '';
  const B = bleed;
  return (
    `M${-B} ${-B}H${n(width + B)}V${n(height + B)}H${-B}Z` +
    roundedRectPath({ width, height, radii }) +
    squirclePath({ width, height, radii, smoothing })
  );
}

/**
 * Whether the box would look the same with or without smoothing: every
 * rounded corner is a half-round end (a pill or a circle) — Figma cannot
 * smooth those either, there is no room.
 */
export function isFullyRound(width, height, radii) {
  const rs = fourRadii(radii);
  if (rs.every((r) => r <= 0)) return true;
  return boxCorners({ width, height, radii: rs }).every(
    (k, i) => rs[i] <= 0 || k.smoothing <= 0.02,
  );
}

/**
 * The CSS for the `corner-shape` route: per corner the border radius to draw
 * (the fitted corner box, from the radius and smoothing Figma would use in this
 * box) and the superellipse. Corners Figma could not smooth stay round.
 * Returns { radii: [px ×4], shapes: ['superellipse(K)' | 'round' ×4] }.
 */
export function cornerShapeCss({ width, height, radii, smoothing = SMOOTHING }) {
  const corners = boxCorners({ width, height, radii, smoothing });
  const fits = corners.map((k) => superellipseFit(k.smoothing));
  return {
    radii: corners.map((k, i) => n(k.r * fits[i].reach)),
    shapes: fits.map((f, i) => (corners[i].r && f.k > 1.001 ? `superellipse(${n(f.k)})` : 'round')),
  };
}
