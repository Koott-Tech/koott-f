/**
 * Story 14.1, requirement 2: the old site-wide legacy layer is gone, and stays
 * gone. Its stylesheet, its scope list and the component that toggled it were
 * deleted; nothing in the app, its tests, the e2e suites or the scripts may
 * name them again or put the `legacy` class back on an element.
 *
 * The two held pages (/ads, /online-child-psychologist/<slug>) keep the rules
 * they still use in styles/held-pages.css, scoped to `.k-held-page`; only their
 * own layouts may wear that class.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');
const DIRS = ['src', 'e2e', 'scripts'];
const SKIP_DIRS = new Set(['node_modules', '__screenshots__', '.next']);
const EXT = /\.(c|m)?(j|t)sx?$|\.css$/;
const SELF = path.relative(ROOT, __filename);

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(p);
  return EXT.test(e.name) ? [p] : [];
});
const FILES = DIRS.flatMap((d) => walk(path.join(ROOT, d)))
  .map((p) => path.relative(ROOT, p))
  .filter((p) => p !== SELF);

const BANNED = [
  ['the old stylesheet', /legacy\.css/],
  ['the old scope list', /legacyScope/],
  ['the old scope toggle', /LegacyScope/],
  ['the legacy class on an element', /className=["'`{][^>\n]*(?<![-\w])legacy(?![-\w])/],
  ['the legacy class set from script', /classList\.(add|toggle|replace)\([^)]*['"`]legacy['"`]/],
  ['a rule scoped to the legacy class', /:where\(\.legacy\b|:global\(\.legacy\)/],
];

describe('the legacy layer is gone (story 14.1)', () => {
  it.each([
    'src/styles/legacy.css',
    'src/lib/legacyScope.js',
    'src/components/LegacyScope.jsx',
  ])('%s does not exist', (file) => {
    expect(fs.existsSync(path.join(ROOT, file))).toBe(false);
  });

  it.each(BANNED)('nothing names %s', (_what, re) => {
    const hits = FILES.filter((f) => re.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
    expect(hits).toEqual([]);
  });

  it('globals.css imports no legacy layer', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
    expect(css).not.toMatch(/legacy/i);
  });

  it('only the two held pages wear .k-held-page', () => {
    const wearers = FILES.filter((f) => /\.(j|t)sx?$/.test(f) && !f.includes('__tests__'))
      .filter((f) => /className=["'`]k-held-page["'`]/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
    expect(wearers.sort()).toEqual([
      'src/app/ads/layout.js',
      'src/app/online-child-psychologist/[slug]/layout.tsx',
    ]);
  });

  it('the banned patterns would catch the old code', () => {
    const old = [
      'import "../styles/legacy.css";',
      "import { LEGACY_CLASS } from '@/lib/legacyScope';",
      'import LegacyScope from "@/components/LegacyScope";',
      '<div id="koott-splash" className="legacy">',
      '<div className="kcb legacy" role="dialog">',
      "document.documentElement.classList.add('legacy')",
      ':where(.legacy) h1 { color: red }',
    ];
    for (const line of old) expect(BANNED.some(([, re]) => re.test(line))).toBe(true);
    // and pass the names that only look alike
    for (const line of ['<div className="board-legacy">', 'className="legacy-btn"', '<div className="k-held-page">']) {
      expect(BANNED.some(([, re]) => re.test(line))).toBe(false);
    }
  });
});
