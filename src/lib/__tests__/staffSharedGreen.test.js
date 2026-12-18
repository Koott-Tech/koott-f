/**
 * Story 9.1: staff pages use the shared green (DESIGN.md › Shared with BoardUI).
 *
 * Req 1: BoardUI's colour variables in src/styles/board/koott-theme.css read the
 *        primitives and roles of src/styles/tokens.css (names unchanged).
 * Req 2: the old greens are gone from the staff theme; BoardUI's purple, violet
 *        and indigo scales draw the shared green inside BoardUI only.
 * Req 3: staff code uses no purple-, violet- or indigo- colour class outside
 *        BoardUI's own files (src/components/board/).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const themeSrc = read('src/styles/board/koott-theme.css');
const theme = stripComments(themeSrc);
const vars = (body) => Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, n, v]) => [n, v.replace(/\s+/g, ' ').trim()]));
const block = (re) => {
  const m = theme.match(re);
  if (!m) throw new Error(`no block ${re} in koott-theme.css`);
  return vars(m[1]);
};
const themeBlock = block(/@theme\s*{([\s\S]*?)\n}/);
const rootBlock = block(/\n:root\s*{([\s\S]*?)\n}/);
const greenBlock = block(/:is\(\.board-root, :root:has\(\.board-root\)\)\s*{([\s\S]*?)\n}/);

const tokens = vars(stripComments(read('src/styles/tokens.css')).match(/@theme static\s*{([\s\S]*?)\n}/)[1]);

describe('koott-theme.css: BoardUI reads tokens.css (req 1)', () => {
  const steps = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];

  it('accent-50 … 950 read green-50 … 950 step for step (accent-700 is #2E7D5A)', () => {
    for (const s of steps) expect(themeBlock[`--color-accent-${s}`]).toBe(`var(--k-green-${s})`);
    expect(tokens['--k-green-700']).toBe('#2E7D5A');
  });

  it('neutral-25 … 950 read the --k-neutral step of the same number; 925 (not in tokens.css) keeps its value', () => {
    const names = Object.keys(themeBlock).filter((n) => n.startsWith('--color-neutral-'));
    expect(names.sort()).toEqual(['25', '50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '925', '950'].map((s) => `--color-neutral-${s}`).sort());
    for (const n of names) {
      const step = n.replace('--color-neutral-', '');
      if (step === '925') {
        expect(tokens['--k-neutral-925']).toBeUndefined();
        expect(themeBlock[n]).toBe('#0e1311');
      } else {
        expect(tokens[`--k-neutral-${step}`]).toBeDefined();
        expect(themeBlock[n]).toBe(`var(--k-neutral-${step})`);
      }
    }
  });

  it('the primary button runs green-700→800, 800→900 and 900→950 through accent-*', () => {
    expect(rootBlock['--gradient-button-primary-default']).toBe('linear-gradient(180deg, var(--color-accent-700) 0%, var(--color-accent-800) 100%)');
    expect(rootBlock['--gradient-button-primary-hover']).toBe('linear-gradient(180deg, var(--color-accent-800) 0%, var(--color-accent-900) 100%)');
    expect(rootBlock['--gradient-button-primary-active']).toBe('linear-gradient(180deg, var(--color-accent-900) 0%, var(--color-accent-950) 100%)');
  });

  it('the danger button runs red-600 → red-700; hover, active and disabled stay BoardUI\'s', () => {
    expect(rootBlock['--gradient-button-danger-default']).toBe('linear-gradient(180deg, var(--k-red-600) 0%, var(--k-red-700) 100%)');
    for (const s of ['hover', 'active', 'disabled']) expect(rootBlock[`--gradient-button-danger-${s}`]).toBeUndefined();
  });

  it('text roles and the focus ring read the shared roles', () => {
    expect(rootBlock).toMatchObject({
      '--color-text-secondary': 'var(--color-k-text-secondary)',
      '--color-text-tertiary': 'var(--color-k-text-tertiary)',
      '--color-text-placeholder': 'var(--color-k-text-tertiary)',
      // DESIGN.md › Shared with BoardUI's table (the 18 Dec rule: no contrast picks).
      '--color-border-focus-ring': 'var(--color-k-focus-ring)',
    });
    for (const role of ['--color-k-text-secondary', '--color-k-text-tertiary', '--color-k-focus-ring']) expect(tokens[role]).toBeDefined();
  });

  it('BoardUI\'s own theme.css is not edited by the Koott theme (it keeps its names)', () => {
    const board = read('src/styles/board/theme.css');
    expect(board).toContain('--color-border-focus-ring:       var(--color-accent-500);');
    expect(board).toContain('--color-accent-700: var(--color-blue-700);');
  });
});

describe('koott-theme.css: the old greens are gone (req 2)', () => {
  const OLD = ['025545', '189e4f', '012f23', 'f2fff1', 'd7fec5'];

  it('no old green anywhere in src/styles/board', () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'src/styles/board'))) {
      const css = read(`src/styles/board/${f}`).toLowerCase();
      for (const hex of OLD) expect(`${f}: ${css.includes(hex) ? hex : 'clean'}`).toBe(`${f}: clean`);
    }
  });

  it('the @theme block no longer names purple, violet or indigo (no :root copy that outlives a staff page)', () => {
    expect(Object.keys(themeBlock).filter((n) => /--color-(purple|violet|indigo)-/.test(n))).toEqual([]);
  });

  it('inside BoardUI, purple/violet/indigo draw the shared green of the same role', () => {
    const want = { 50: 50, 100: 100, 200: 200, 300: 600, 400: 600, 500: 600, 600: 700, 700: 700, 800: 950, 900: 950 };
    const expected = {};
    for (const scale of ['purple', 'violet', 'indigo']) {
      for (const [step, green] of Object.entries(want)) expected[`--color-${scale}-${step}`] = `var(--k-green-${green})`;
    }
    expect(greenBlock).toEqual(expected);
  });

  it('the staff colour aliases live here; the site\'s old copy is gone (story 14.1)', () => {
    expect(themeSrc).toMatch(/staff colour aliases/);
    // That the old layer is gone, and named nowhere, is noLegacyLayer.test.js's.
  });
});

describe('staff code: no purple-, violet- or indigo- colour class outside BoardUI (req 3)', () => {
  // STAFF_DIRS from scripts/lint/style-guard.mjs (read as text: importing it runs the guard).
  const guard = read('scripts/lint/style-guard.mjs');
  const STAFF_DIRS = [...guard.match(/export const STAFF_DIRS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const CLASS_RE = /(?<![\w-])(?:[\w-]+:)*-?(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|outline|divide|from|via|to|fill|stroke|decoration|shadow|accent|caret|placeholder)-(?:purple|violet|indigo)-\d{2,3}\b/g;

  const walk = (dir) => {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) return [];
    return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) => {
      const rel = path.posix.join(dir, d.name);
      if (d.isDirectory()) return d.name === '__tests__' ? [] : walk(rel);
      return /\.(jsx?|tsx?|mjs|css)$/.test(d.name) && !/\.(test|spec)\./.test(d.name) ? [rel] : [];
    });
  };

  it('finds the staff folders', () => {
    expect(STAFF_DIRS.length).toBeGreaterThan(10);
    expect(STAFF_DIRS).toContain('src/components/board/');
  });

  it('the pattern catches the classes it should', () => {
    const hits = (s) => s.match(CLASS_RE) || [];
    expect(hits('bg-violet-100 text-indigo-700 hover:ring-purple-200 border-indigo-200 bg-indigo-50/50')).toHaveLength(5);
    expect(hits('chip: "purple", data-accent="violet" --color-purple-100 bg-accent-700')).toHaveLength(0);
  });

  it('no staff file outside src/components/board/ uses one', () => {
    const files = STAFF_DIRS.filter((d) => d !== 'src/components/board/').flatMap((d) => walk(d.replace(/\/$/, '')));
    expect(files.length).toBeGreaterThan(100);
    const found = files.flatMap((f) => (read(f).match(CLASS_RE) || []).map((c) => `${f}: ${c}`));
    expect(found).toEqual([]);
  });
});
