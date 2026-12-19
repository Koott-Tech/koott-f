import {
  SMOOTHING,
  boxCorners,
  cornerParams,
  cornerShapeCss,
  cssClampRadii,
  distributeRadii,
  isFullyRound,
  roundedRectPath,
  sliverClipPath,
  squirclePath,
  superellipseFit,
} from '../squircle';
import { readRadii, wantsSmoothing } from '../squircleCorners';

/* Walks an SVG path of M/L/H/V/Z (absolute), c/a/l (relative) and returns the
   points it reaches (end points only) — enough to check where it goes. */
function walk(d) {
  const tokens = d.match(/[MLHVZAaclz]|-?[\d.]+(?:e-?\d+)?/g);
  const pts = [];
  let i = 0;
  let x = 0;
  let y = 0;
  let cmd = '';
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'Z' || cmd === 'z') {
      pts.push({ cmd: 'Z', x, y });
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      x = num();
      y = num();
    } else if (cmd === 'H') x = num();
    else if (cmd === 'V') y = num();
    else if (cmd === 'l') {
      x += num();
      y += num();
    } else if (cmd === 'c') {
      num();
      num();
      num();
      num();
      x += num();
      y += num();
    } else if (cmd === 'a') {
      num();
      num();
      num();
      num();
      num();
      x += num();
      y += num();
    } else if (cmd === 'A') {
      num();
      num();
      num();
      num();
      num();
      x = num();
      y = num();
    }
    pts.push({ cmd, x, y });
  }
  return pts;
}

const near = (a, b, tol = 0.02) => Math.abs(a - b) <= tol;

/* Samples Figma's top-left corner (corner at 0,0) as points. */
function sampleCorner(k, N = 200) {
  const { a, b, c, d, arc, p, r } = k;
  const pts = [];
  const bez = (P0, P1, P2, P3) => {
    for (let i = 0; i <= N; i += 1) {
      const t = i / N;
      const m = 1 - t;
      pts.push([
        m * m * m * P0[0] + 3 * m * m * t * P1[0] + 3 * m * t * t * P2[0] + t * t * t * P3[0],
        m * m * m * P0[1] + 3 * m * m * t * P1[1] + 3 * m * t * t * P2[1] + t * t * t * P3[1],
      ]);
    }
  };
  const P3 = [d, p - (a + b + c)];
  bez([0, p], [0, p - a], [0, p - a - b], P3);
  const E = [P3[0] + arc, P3[1] - arc];
  const a0 = Math.atan2(P3[1] - r, P3[0] - r);
  const a1 = Math.atan2(E[1] - r, E[0] - r);
  for (let i = 0; i <= N; i += 1) {
    const t = a0 + ((a1 - a0) * i) / N;
    pts.push([r + r * Math.cos(t), r + r * Math.sin(t)]);
  }
  bez(E, [E[0] + c, E[1] - d], [E[0] + b + c, E[1] - d], [E[0] + a + b + c, E[1] - d]);
  return pts;
}

describe('cornerParams (Figma smoothing)', () => {
  it('reaches (1 + smoothing) · r along each edge and keeps the arc on the radius-r circle', () => {
    const k = cornerParams(20, 0.6);
    expect(k.p).toBeCloseTo(32, 6);
    expect(k.smoothing).toBe(0.6);
    // The arc starts at (d, arc + d) from the top-left corner: on the circle
    // of radius r around (r, r).
    expect(Math.hypot(k.d - 20, k.arc + k.d - 20)).toBeCloseTo(20, 6);
    // a + b + c + d + arc = p (the corner adds up to its reach).
    expect(k.a + k.b + k.c + k.d + k.arc).toBeCloseTo(k.p, 6);
  });

  it('is a plain round corner at 0 smoothing', () => {
    const k = cornerParams(16, 0);
    expect(k.p).toBe(16);
    expect(k.arc).toBeCloseTo(16, 6); // a quarter circle spans r on each axis
  });

  it('shrinks the smoothing when the budget is short, and caps the radius at it', () => {
    const k = cornerParams(16, 0.6, 20);
    expect(k.p).toBe(20);
    expect(k.smoothing).toBeCloseTo(0.25, 6);
    const tight = cornerParams(20, 0.6, 15);
    expect(tight.r).toBe(15);
    expect(tight.p).toBe(15);
    expect(tight.smoothing).toBe(0);
  });

  it('draws nothing for a zero radius', () => {
    expect(cornerParams(0).p).toBe(0);
  });

  it('stays inside the round corner of the same radius, by at most 1.3% of it', () => {
    const r = 24;
    const pts = sampleCorner(cornerParams(r, SMOOTHING));
    let most = 0;
    for (const [x, y] of pts) {
      // How far inside the CSS rounded corner (radius r) the point is.
      const inside = x < r && y < r ? r - Math.hypot(r - x, r - y) : Math.min(x, y);
      expect(inside).toBeGreaterThanOrEqual(-1e-6);
      most = Math.max(most, inside);
    }
    expect(most / r).toBeLessThan(0.013);
    expect(most / r).toBeGreaterThan(0.01);
  });
});

describe('distributeRadii', () => {
  it('gives every corner half the short side when the radii are equal', () => {
    const out = distributeRadii(200, 60, [40, 40, 40, 40]);
    out.forEach((c) => {
      expect(c.budget).toBe(30);
      expect(c.radius).toBe(30);
    });
  });

  it('lets a lone big corner use the whole edge', () => {
    const [tl, tr] = distributeRadii(50, 50, [40, 0, 0, 0]);
    expect(tl.budget).toBe(50);
    expect(tl.radius).toBe(40);
    expect(tr.radius).toBe(0);
  });

  it('shares an edge in proportion to the radii', () => {
    const [tl, tr] = distributeRadii(100, 400, [30, 10, 0, 0]);
    expect(tl.budget).toBeCloseTo(75, 6);
    expect(tr.budget).toBeCloseTo(25, 6);
  });
});

describe('squirclePath', () => {
  it.each([
    [100, 60, 20],
    [343, 184, 24],
    [1200, 400, 32],
    [48, 48, 12],
  ])('a %ix%i box with radius %i passes each corner reach and closes', (w, h, r) => {
    const p = cornerParams(r, SMOOTHING, Math.min(w, h) / 2).p;
    const d = squirclePath({ width: w, height: h, radii: r });
    const pts = walk(d);
    expect(pts[0]).toMatchObject({ cmd: 'M' });
    expect(near(pts[0].x, w - p) && near(pts[0].y, 0)).toBe(true);
    const ls = pts.filter((q) => q.cmd === 'L');
    expect(ls).toHaveLength(3);
    // Each corner ends where the next straight edge starts, within rounding.
    const ends = pts.filter((q, i) => pts[i + 1] && pts[i + 1].cmd === 'L');
    expect(near(ends[0].x, w, 0.05) && near(ends[0].y, p, 0.05)).toBe(true);
    expect(near(ls[0].y, h - p)).toBe(true);
    expect(near(ls[1].x, p)).toBe(true);
    expect(near(ls[2].y, p)).toBe(true);
    // The last corner ends on the top edge, where Z closes back to the start.
    const last = pts[pts.length - 2];
    expect(near(last.x, p, 0.05) && near(last.y, 0, 0.05)).toBe(true);
    // Every point stays in the box.
    pts.forEach((q) => {
      expect(q.x).toBeGreaterThanOrEqual(-0.05);
      expect(q.x).toBeLessThanOrEqual(w + 0.05);
      expect(q.y).toBeGreaterThanOrEqual(-0.05);
      expect(q.y).toBeLessThanOrEqual(h + 0.05);
    });
  });

  it('matches the known path for a 100 × 60 box at radius 20 (smoothing cut to 50% by the 30 px budget)', () => {
    expect(squirclePath({ width: 100, height: 60, radii: 20 })).toBe(
      'M70 0c9.32 0 13.98 0 17.65 1.52a20 20 0 0 1 10.82 10.82c1.52 3.68 1.52 8.33 1.52 17.65' +
        'L100 30c0 9.32 0 13.98 -1.52 17.65a20 20 0 0 1 -10.82 10.82c-3.68 1.52 -8.33 1.52 -17.65 1.52' +
        'L30 60c-9.32 0 -13.98 0 -17.65 -1.52a20 20 0 0 1 -10.82 -10.82c-1.52 -3.68 -1.52 -8.33 -1.52 -17.65' +
        'L0 30c0 -9.32 0 -13.98 1.52 -17.65a20 20 0 0 1 10.82 -10.82c3.68 -1.52 8.33 -1.52 17.65 -1.52Z',
    );
  });

  it('clamps the radius to a small box (half its short side)', () => {
    // 30 × 30 at radius 20: the radius drops to 15 and there is no room left
    // to smooth, so it is a circle.
    const k = boxCorners({ width: 30, height: 30, radii: 20 });
    k.forEach((c) => {
      expect(c.r).toBe(15);
      expect(c.p).toBe(15);
      expect(c.smoothing).toBe(0);
    });
    const pts = walk(squirclePath({ width: 30, height: 30, radii: 20 }));
    pts.forEach((q) => {
      expect(q.x).toBeGreaterThanOrEqual(-0.05);
      expect(q.x).toBeLessThanOrEqual(30.05);
    });
    // 40 × 40 at 16: radius kept, smoothing cut to 25% so it reaches 20.
    const m = boxCorners({ width: 40, height: 40, radii: 16 })[0];
    expect(m.r).toBe(16);
    expect(m.p).toBe(20);
    expect(m.smoothing).toBeCloseTo(0.25, 6);
  });

  it('draws square corners where the radius is 0 (a sheet with only its top rounded)', () => {
    const d = squirclePath({ width: 375, height: 500, radii: [24, 24, 0, 0] });
    const pts = walk(d);
    expect(pts.some((q) => q.cmd === 'L' && q.x === 375 && q.y === 500)).toBe(true);
    expect(pts.some((q) => q.cmd === 'L' && q.x === 0 && q.y === 500)).toBe(true);
    expect(d.match(/a/g)).toHaveLength(2);
  });

  it('offsets the box with x and y', () => {
    const d = squirclePath({ width: 50, height: 50, radii: 10, x: 1, y: 2 });
    expect(d.startsWith('M35 2')).toBe(true);
  });

  it('returns an empty path for an empty box', () => {
    expect(squirclePath({ width: 0, height: 10, radii: 4 })).toBe('');
  });
});

describe('cssClampRadii and roundedRectPath', () => {
  it('shrinks all radii together when two overflow an edge (as CSS does)', () => {
    expect(cssClampRadii(100, 30, 20)).toEqual([15, 15, 15, 15]);
    expect(cssClampRadii(100, 100, [10, 20, 0, 0])).toEqual([10, 20, 0, 0]);
  });

  it('draws the CSS rounded rectangle', () => {
    expect(roundedRectPath({ width: 100, height: 50, radii: 10 })).toBe(
      'M10 0H90A10 10 0 0 1 100 10V40A10 10 0 0 1 90 50H10A10 10 0 0 1 0 40V10A10 10 0 0 1 10 0Z',
    );
  });
});

describe('sliverClipPath', () => {
  it('is the bleed square, the CSS rounded box and the squircle, for even-odd', () => {
    const d = sliverClipPath({ width: 200, height: 100, radii: 24, bleed: 1000 });
    expect(d.startsWith('M-1000 -1000H1200V1100H-1000Z')).toBe(true);
    expect(d).toContain(roundedRectPath({ width: 200, height: 100, radii: 24 }));
    expect(d.endsWith(squirclePath({ width: 200, height: 100, radii: 24 }))).toBe(true);
    expect(d.match(/Z/g)).toHaveLength(3);
  });

  it('is empty for an empty box', () => {
    expect(sliverClipPath({ width: 10, height: 0, radii: 12 })).toBe('');
  });
});

describe('superellipseFit and cornerShapeCss', () => {
  it('uses superellipse(1.24) in a 1.152 · r corner box at 60%', () => {
    expect(superellipseFit(0.6)).toEqual({ reach: 1.152, k: 1.24 });
    expect(superellipseFit(0)).toEqual({ reach: 1, k: 1 });
    const mid = superellipseFit(0.45);
    expect(mid.reach).toBeCloseTo(1.072, 6);
    expect(mid.k).toBeCloseTo(1.12, 6);
  });

  it('gives the grown radius and the shape per corner', () => {
    expect(cornerShapeCss({ width: 343, height: 184, radii: 24 })).toEqual({
      radii: [27.65, 27.65, 27.65, 27.65],
      shapes: Array(4).fill('superellipse(1.24)'),
    });
    expect(cornerShapeCss({ width: 375, height: 600, radii: [24, 24, 0, 0] })).toEqual({
      radii: [27.65, 27.65, 0, 0],
      shapes: ['superellipse(1.24)', 'superellipse(1.24)', 'round', 'round'],
    });
  });

  it('keeps a corner round where the box leaves no room to smooth', () => {
    // 40 tall at 18: budget 20, smoothing cut to 11% → a circle fits best.
    const css = cornerShapeCss({ width: 120, height: 40, radii: 18 });
    expect(css.shapes[0]).toBe('round');
    expect(css.radii[0]).toBe(18);
  });
});

describe('isFullyRound', () => {
  it('is true for pills and circles, false for cards', () => {
    expect(isFullyRound(100, 40, 20)).toBe(true);
    expect(isFullyRound(100, 40, 9999)).toBe(true);
    expect(isFullyRound(48, 48, 24)).toBe(true);
    expect(isFullyRound(343, 184, 24)).toBe(false);
    expect(isFullyRound(100, 100, 0)).toBe(true);
  });
});

describe('readRadii and wantsSmoothing', () => {
  const cs = (vals) => ({
    getPropertyValue: (p) =>
      ({
        'border-top-left-radius': vals[0],
        'border-top-right-radius': vals[1],
        'border-bottom-right-radius': vals[2],
        'border-bottom-left-radius': vals[3],
      })[p],
  });

  it('reads px radii, and gives up on percentages and elliptical ones', () => {
    expect(readRadii(cs(['24px', '24px', '0px', '0px']))).toEqual([24, 24, 0, 0]);
    expect(readRadii(cs(['12px 12px', '12px', '12px', '12px']))).toEqual([12, 12, 12, 12]);
    expect(readRadii(cs(['50%', '50%', '50%', '50%']))).toBeNull();
    expect(readRadii(cs(['20px 10px', '0px', '0px', '0px']))).toBeNull();
  });

  it('wants a corner of 10 px or more that is not a pill radius', () => {
    expect(wantsSmoothing([12, 12, 12, 12])).toBe(true);
    expect(wantsSmoothing([8, 8, 8, 8])).toBe(false);
    expect(wantsSmoothing([9999, 9999, 9999, 9999])).toBe(false);
    expect(wantsSmoothing([0, 0, 0, 0])).toBe(false);
    expect(wantsSmoothing(null)).toBe(false);
  });
});
