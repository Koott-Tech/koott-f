/**
 * Story 9.1, req 4: BoardUI's text and focus pairs on the shared green, measured
 * with the WCAG 2.2 formula from the values in src/styles/tokens.css,
 * src/styles/board/theme.css and src/styles/board/koott-theme.css (later wins, as
 * admin.css loads them). Text needs 4.5:1, focus rings and other non-text parts 3:1.
 *
 * The user's rule (18 Dec): no colour is changed or picked for contrast; the
 * colours are DESIGN.md › Shared with BoardUI's. A pair that misses AA is LOGGED
 * in ACCEPTED below, not fixed. The test fails when a pair not on the list
 * misses, or when a listed pair stops missing (then take it off the list).
 */
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const decls = (body) => [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, n, v]) => [n, v.replace(/\s+/g, ' ').trim()]);
const blocks = (css, re) => [...css.matchAll(re)].flatMap((m) => decls(m[1]));

const tokensCss = read('src/styles/tokens.css');
const boardCss = read('src/styles/board/theme.css');
const koottCss = read('src/styles/board/koott-theme.css');

// Later entries win: tokens.css (:root), then theme.css, then koott-theme.css
// (@theme and :root), then the BoardUI scope that repoints purple/violet/indigo.
const VARS = Object.fromEntries([
  ['--color-white', '#ffffff'],
  ...blocks(tokensCss, /@theme static\s*{([\s\S]*?)\n}/g),
  ...blocks(boardCss, /@theme\s*{([\s\S]*?)\n}/g),
  ...blocks(boardCss, /\n:root\s*{([\s\S]*?)\n}/g),
  ...blocks(koottCss, /@theme\s*{([\s\S]*?)\n}/g),
  ...blocks(koottCss, /\n:root\s*{([\s\S]*?)\n}/g),
  ...blocks(koottCss, /:is\(\.board-root, :root:has\(\.board-root\)\)\s*{([\s\S]*?)\n}/g),
]);

/* ---------------------------------------------------------------- colour maths */
const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
};
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const luminance = ([r, g, b]) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const rgbToOklab = (rgb) => {
  const [r, g, b] = rgb.map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const oklabToRgb = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, fromLin(c))));
};

/** The sRGB value of a CSS colour expression: a hex, a var(), or a color-mix(in oklab, …). */
function resolve(expr, depth = 0) {
  if (depth > 20) throw new Error(`var() loop at ${expr}`);
  const v = expr.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return hexToRgb(v);
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) {
    if (!(ref[1] in VARS)) throw new Error(`${ref[1]} is not defined`);
    return resolve(VARS[ref[1]], depth + 1);
  }
  const mix = v.match(/^color-mix\(in oklab, (var\(--[\w-]+\)) (\d+(?:\.\d+)?)%, (var\(--[\w-]+\))\)$/);
  if (mix) {
    const p = Number(mix[2]) / 100;
    const a = rgbToOklab(resolve(mix[1], depth + 1));
    const b = rgbToOklab(resolve(mix[3], depth + 1));
    return oklabToRgb(a.map((x, i) => x * p + b[i] * (1 - p)));
  }
  throw new Error(`can't resolve ${v}`);
}
const color = (name) => resolve(`var(${name})`);
/** The two stops of a `linear-gradient(180deg, A 0%, B 100%)` variable. */
const stops = (name) => {
  const m = VARS[name].match(/^linear-gradient\(180deg, (var\([\w-]+\)) 0%, (var\([\w-]+\)) 100%\)$/);
  if (!m) throw new Error(`${name} is not a two-stop gradient: ${VARS[name]}`);
  return [m[1], m[2]].map((s) => s.match(/var\((--[\w-]+)\)/)[1]);
};

/* ---------------------------------------------------------------- the pairs */
const TEXT = 4.5;
const NON_TEXT = 3;
const PAIRS = [
  // The primary button's white label on its three gradients' ends.
  ...['default', 'hover', 'active'].flatMap((state) => stops(`--gradient-button-primary-${state}`).map((stop) => ({
    name: `primary button ${state}: white on ${stop}`, fg: '--color-white', bg: stop, min: TEXT,
  }))),
  // Ghost button foreground on its backgrounds.
  ...['background', 'hover', 'active'].map((bg) => ({
    name: `ghost button: --color-button-ghost-foreground on --color-button-ghost-${bg}`, fg: '--color-button-ghost-foreground', bg: `--color-button-ghost-${bg}`, min: TEXT,
  })),
  { name: 'badge-new: text on background', fg: '--color-badge-new-text', bg: '--color-badge-new-background', min: TEXT },
  // tabs.tsx: bg-tab-count-selected-background text-accent-600.
  { name: 'tab-count-selected: accent-600 on its background', fg: '--color-accent-600', bg: '--color-tab-count-selected-background', min: TEXT },
  { name: 'status-completed: text on background', fg: '--color-status-completed-text', bg: '--color-status-completed-bg', min: TEXT },
  { name: 'status-purple: text on background', fg: '--color-status-purple-text', bg: '--color-status-purple-background', min: TEXT },
  { name: 'ticket-detail-low: text on background', fg: '--color-ticket-detail-low-text', bg: '--color-ticket-detail-low-background', min: TEXT },
  { name: 'ticket-detail-low: text on hover', fg: '--color-ticket-detail-low-text', bg: '--color-ticket-detail-low-hover', min: TEXT },
  // date-picker/shared.tsx: a day's text-text-primary on the range band and its end caps.
  { name: 'date range: text-primary on the band', fg: '--color-text-primary', bg: '--color-date-range-background', min: TEXT },
  { name: 'date range: text-primary on the end caps', fg: '--color-text-primary', bg: '--color-date-range-edge-background', min: TEXT },
  // switch.tsx: the "on" chip's two ends against the white page.
  { name: 'switch on: chip start on white', fg: '--color-switch-on-chip-start', bg: '--color-white', min: NON_TEXT },
  { name: 'switch on: chip end on white', fg: '--color-switch-on-chip-end', bg: '--color-white', min: NON_TEXT },
  // The focus ring: BoardUI's only focus cue.
  { name: 'focus ring on white', fg: '--color-border-focus-ring', bg: '--color-white', min: NON_TEXT },
  { name: 'focus ring on neutral-100', fg: '--color-border-focus-ring', bg: '--color-neutral-100', min: NON_TEXT },
];

/*
 * Pairs that miss AA on DESIGN.md's mapping, kept as they are: the user's rule
 * of 18 Dec forbids changing a colour for contrast. Ratios to two decimals.
 */
const KEPT = 'kept: user rule 18 Dec, no colour change for contrast';
const ACCEPTED = [
  { pair: 'ghost button: --color-button-ghost-foreground on --color-button-ghost-background', ratio: 4.45, note: KEPT },
  { pair: 'ghost button: --color-button-ghost-foreground on --color-button-ghost-hover', ratio: 4.1, note: KEPT },
  { pair: 'ghost button: --color-button-ghost-foreground on --color-button-ghost-active', ratio: 3.54, note: KEPT },
  { pair: 'badge-new: text on background', ratio: 2.56, note: KEPT },
  { pair: 'tab-count-selected: accent-600 on its background', ratio: 2.56, note: KEPT },
  { pair: 'status-purple: text on background', ratio: 4.45, note: KEPT },
  { pair: 'switch on: chip start on white', ratio: 2.44, note: KEPT },
  { pair: 'focus ring on white', ratio: 1.41, note: KEPT },
  { pair: 'focus ring on neutral-100', ratio: 1.27, note: KEPT },
];

const measured = PAIRS.map((p) => ({ ...p, ratio: ratio(color(p.fg), color(p.bg)) }));
const round = (x) => Math.round(x * 100) / 100;

describe('BoardUI on the shared green: WCAG 2.2 AA pairs (req 4)', () => {
  it('resolves every pair from the three files', () => {
    for (const p of measured) expect(Number.isFinite(p.ratio)).toBe(true);
    // Sanity: the formula gives the documented ratios.
    expect(round(ratio(hexToRgb('#2E7D5A'), hexToRgb('#ffffff')))).toBe(5.0);
  });

  it.each(PAIRS.map((p) => [p.name]))('%s: meets its minimum, or is on the accepted list', (name) => {
    const p = measured.find((m) => m.name === name);
    const accepted = ACCEPTED.find((a) => a.pair === name);
    if (accepted) {
      // Logged, not fixed: it must still be the miss we recorded.
      expect(p.ratio).toBeLessThan(p.min);
      expect(Math.abs(p.ratio - accepted.ratio)).toBeLessThan(0.01);
      expect(accepted.note).toBe(KEPT);
    } else {
      expect(p.ratio).toBeGreaterThanOrEqual(p.min);
    }
  });

  it('every accepted entry names a measured pair', () => {
    for (const a of ACCEPTED) expect(PAIRS.map((p) => p.name)).toContain(a.pair);
  });
});
