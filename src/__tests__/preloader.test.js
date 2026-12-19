/**
 * D1.1 (PL1–PL3, 18 Dec): the preloader inline in app/layout.js.
 *  - cream panel, the new clover + wordmark faded, the full-colour copy wiped in
 *    left to right (clip-path, 1400 ms since D9.1, cubic-bezier(.65,0,.35,1)),
 *    started by the script once the logo is painted (preloaderTiming.test.js);
 *  - the curtain lift keeps 1100 ms on the splash curve, which bookedCurtain reads
 *    from the same tokens (motion.css / lib/motion);
 *  - first Home visit per session, at least 1200 ms;
 *  - the white loader shows the clover;
 *  - nothing animates a layout property.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ms } from '@/lib/motion';

const root = process.cwd();
const src = fs.readFileSync(path.join(root, 'src/app/layout.js'), 'utf8');

/** Every @keyframes block's body, by name (braces balanced). */
function keyframes(css) {
  const out = {};
  for (const m of css.matchAll(/@keyframes (\w+) \{/g)) {
    let depth = 1; let i = m.index + m[0].length;
    const start = i;
    while (depth && i < css.length) { if (css[i] === '{') depth += 1; else if (css[i] === '}') depth -= 1; i += 1; }
    out[m[1]] = css.slice(start, i - 1);
  }
  return out;
}

test('cream panel, badge words in #B0AA9B and the badge at 40%', () => {
  expect(src).toMatch(/background: linear-gradient\(to bottom, var\(--k-warm-surface\) 66\.721%, var\(--k-warm-splash-end\)\)/);
  expect(src).toMatch(/\.kl-badge-t \{[^}]*color: var\(--k-warm-neutral-400\)/);
  const tokens = fs.readFileSync(path.join(root, 'src/styles/tokens.css'), 'utf8');
  expect(tokens).toMatch(/--k-warm-surface: #F8F7F1;/);
  expect(tokens).toMatch(/--k-warm-splash-end: #EFEEE2;/);
  expect(tokens).toMatch(/--k-warm-neutral-400: #B0AA9B;/);
  expect(src).toMatch(/\.kl-badge-i \{[^}]*opacity: \.4/);
  expect(src).not.toMatch(/#083226/); // the old green panel is gone
});

test('the new logo: faded clover + wordmark under the full-colour ones, all files present', () => {
  const imgs = [...src.matchAll(/src="(\/design\/[^"]+\.svg)"/g)].map(([, p]) => p);
  expect(imgs).toEqual(expect.arrayContaining([
    '/design/preloader/clover-faded.svg', '/design/preloader/wordmark-faded.svg',
    '/design/logo/clover.svg', '/design/logo/wordmark.svg', '/design/preloader/badge-award.svg',
  ]));
  imgs.forEach((p) => expect(fs.existsSync(path.join(root, 'public', p))).toBe(true));
  expect(src).not.toMatch(/klFlow/);
});

test('a straight left-to-right clip-path wipe, 1400 ms on the ease-in-out curve, only once started (D9.1)', () => {
  expect(src).toMatch(/html\.kl-wipe #koott-splash \.kl-logo-full \{\s*animation: klWipe 1400ms cubic-bezier\(\.65,0,\.35,1\) forwards;/);
  // Not on the element itself: a wipe that started before its images painted ran unseen.
  expect(src).not.toMatch(/^\s*#koott-splash \.kl-logo-full \{[^}]*animation/m);
  const frames = keyframes(src).klWipe;
  expect(frames).toMatch(/from \{ clip-path: inset\(0 100% 0 0\); \}/);
  expect(frames).toMatch(/to\s+\{ clip-path: inset\(0 0 0 0\); \}/);
});

test('the cream curtain lifts 1100 ms on bookedCurtain\'s curve, the logo and badge riding up with it (D9)', () => {
  expect(src).toMatch(/transform 1100ms cubic-bezier\(\.76, 0, \.18, 1\),\s*visibility 0s linear 1100ms;/);
  expect(ms.curtain).toBe(1100);
  // No outro of their own: they leave inside the panel, on its frame, length and curve.
  expect(src).not.toMatch(/body\.loaded #koott-splash \.kl-(mark|badge-wrap)/);
  expect(src).not.toMatch(/#koott-splash \.kl-mark, #koott-splash \.kl-badge-wrap \{\s*transition/);
});

test('at least 1200 ms, on the first Home visit of a session only', () => {
  expect(src).toMatch(/var MIN_DISPLAY_TIME = 1200;/);
  expect(src).toMatch(/var SPLASH_KEY = 'koott_splash_seen';/);
  expect(src).toMatch(/var HOLD = firstVisit && location\.pathname === '\/';/);
});

test('the white loader shows the new clover', () => {
  expect(src).toMatch(/background-image: url\('\/design\/logo\/clover\.svg'\)/);
  expect(src).not.toMatch(/loader-mark\.webp/);
});

test('keyframes and transitions in the splash move only transform, clip-path or opacity', () => {
  const css = src.slice(src.indexOf('── the preloader'), src.indexOf('@media (prefers-reduced-motion'));
  const frames = Object.values(keyframes(css)).join('\n');
  const props = [...frames.matchAll(/([a-z-]+):/g)].map(([, p]) => p);
  expect(props.length).toBeGreaterThan(0);
  props.forEach((p) => expect(['transform', 'clip-path', 'opacity']).toContain(p));
  const transitioned = [...css.matchAll(/transition:([^;]+);/g)]
    .flatMap(([, v]) => v.split(/,(?![^(]*\))/).map((t) => t.trim().split(/\s+/)[0]));
  expect(transitioned.length).toBeGreaterThan(0);
  transitioned.forEach((p) => expect(['transform', 'opacity', 'visibility', 'none']).toContain(p));
});
