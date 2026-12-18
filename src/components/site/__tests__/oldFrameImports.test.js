/**
 * Story 2.1, requirement 15, and story 14.1, requirement 4: the old site frame is
 * gone. KoottHeader, KoottFooter, Menu2, WhatsAppWidget, the three wrappers,
 * ConditionalPadding, `lib/ownHeaderPaths` and ErrorBoundary were deleted in
 * 14.1 (E2 left them unused for epic 14). This test fails if any of them comes
 * back, or if any file under `src` imports one of them again.
 *
 * Reads sources only: static `import`/`export … from`, `import()` and
 * `require()`, with `@/` and relative paths resolved.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');

/** The old frame, as paths under the repo without an extension. */
const OLD = [
  'src/components/KoottHeader',
  'src/components/KoottFooter',
  'src/components/home2/Menu2',
  'src/components/WhatsAppWidget',
  'src/components/WhatsAppWidgetWrapper',
  'src/components/HeaderWrapper',
  'src/components/FooterWrapper',
  'src/components/ConditionalPadding',
  'src/lib/ownHeaderPaths',
  'src/components/ErrorBoundary',
];

const EXT = /\.(m?js|jsx|ts|tsx)$/;
const SPECIFIERS = [
  /\bimport\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g,
  /\bexport\s+[^'";]*?\s+from\s+['"]([^'"]+)['"]/g,
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g,
];

const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const noExt = (p) => p.replace(EXT, '').replace(/\/index$/, '');

/** The repo paths (no extension) a source imports. */
export function importsOf(file, code) {
  const out = new Set();
  const clean = stripComments(code);
  for (const re of SPECIFIERS) {
    for (const m of clean.matchAll(re)) {
      const spec = m[1];
      let abs = null;
      if (spec.startsWith('@/')) abs = path.join(SRC, spec.slice(2));
      else if (spec.startsWith('.')) abs = path.resolve(path.dirname(path.join(ROOT, file)), spec);
      if (abs) out.add(noExt(path.relative(ROOT, abs).split(path.sep).join('/')));
    }
  }
  return [...out];
}

/** Every old-frame import in `files` ([repoPath, code]) outside the allowed ones. */
export function oldFrameImports(files) {
  const found = [];
  for (const [file, code] of files) {
    for (const to of importsOf(file, code)) {
      if (!OLD.includes(to)) continue;
      found.push(`${file} → ${to}`);
    }
  }
  return found;
}

function sourcesUnder(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourcesUnder(full));
    else if (EXT.test(entry.name)) out.push([path.relative(ROOT, full).split(path.sep).join('/'), fs.readFileSync(full, 'utf8')]);
  }
  return out;
}

// This file's own samples (below) are not imports.
const SELF = 'src/components/site/__tests__/oldFrameImports.test.js';
const ALL = sourcesUnder(SRC).filter(([file]) => file !== SELF);

describe('the old site frame is gone (2.1 requirement 15, 14.1 requirement 4)', () => {
  test('no page, route or module imports an old frame part', () => {
    expect(oldFrameImports(ALL)).toEqual([]);
  });

  test('the old files are deleted (story 14.1)', () => {
    for (const p of OLD) {
      expect(['.jsx', '.js', '.tsx', '.ts'].filter((ext) => fs.existsSync(path.join(ROOT, `${p}${ext}`)))).toEqual([]);
    }
    expect(fs.existsSync(path.join(ROOT, 'src/components/home2'))).toBe(false);
  });

  test('the root layout renders no old frame part', () => {
    const layout = stripComments(fs.readFileSync(path.join(SRC, 'app/layout.js'), 'utf8'));
    for (const name of ['HeaderWrapper', 'FooterWrapper', 'WhatsAppWidgetWrapper', 'ConditionalPadding', 'KoottHeader', 'KoottFooter', 'WhatsAppWidget', 'ErrorBoundary']) {
      expect(layout).not.toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  // The check itself: it must fail when a page does import one.
  test.each([
    ['src/app/faq/page.js', "import KoottHeader from '@/components/KoottHeader';"],
    ['src/app/faq/page.js', "import Footer from '../../components/KoottFooter.jsx';"],
    ['src/app/layout.js', "import ConditionalPadding from '@/components/ConditionalPadding'"],
    ['src/app/layout.js', "import ErrorBoundary from '@/components/ErrorBoundary'"],
    ['src/components/features/landing/Landing.jsx', "import Menu2 from '../../home2/Menu2';"],
    ['src/components/Foo.jsx', "const W = dynamic(() => import('./WhatsAppWidget'));"],
    ['src/components/Foo.jsx', "const { hasOwnPhoneHeader } = require('@/lib/ownHeaderPaths');"],
    ['src/components/site/index.js', "export { default as HeaderWrapper } from '../HeaderWrapper';"],
    ['src/components/admin/Other.jsx', "import KoottFooter from '@/components/KoottFooter';"],
  ])('it catches %s: %s', (file, code) => {
    expect(oldFrameImports([[file, code]])).toHaveLength(1);
  });

  test('it lets a comment pass', () => {
    expect(oldFrameImports([
      ['src/components/site/links.js', "// from KoottHeader, Menu2\n/* import Menu2 from '../home2/Menu2' */"],
    ])).toEqual([]);
  });
});
