/**
 * Next builds the root layout and the 404 page into every page of the site. If either reads
 * koott-b on the server, every page gets that read's lifetime and is drawn again and again, each
 * time with the address of the visitor who caused it (e2e/journeys/private-pages.journey.mjs
 * checks the build itself). So: from these files, nothing that runs on the server may reach the
 * API client. A 'use client' file ends the search: its reads happen in the browser.
 */
import fs from 'node:fs';
import path from 'node:path';

const src = path.join(process.cwd(), 'src');
const READS = path.join(src, 'lib/api/public.ts');

function fileOf(from, name) {
  const base = name.startsWith('@/') ? path.join(src, name.slice(2)) : name.startsWith('.') ? path.resolve(path.dirname(from), name) : null;
  if (!base) return null; // a package
  return ['', '.js', '.jsx', '.ts', '.tsx', '/index.js', '/index.jsx', '/index.ts', '/index.tsx']
    .map((end) => base + end).find((file) => fs.existsSync(file) && fs.statSync(file).isFile()) || null;
}

/** The way from `file` to the API client over files that run on the server, or null. */
function wayToARead(file, way = [], seen = new Set()) {
  if (!file || seen.has(file) || !/\.[jt]sx?$/.test(file)) return null;
  seen.add(file);
  const here = [...way, path.relative(src, file)];
  if (file === READS) return here;
  const code = fs.readFileSync(file, 'utf8');
  if (/^\s*(\/\*[\s\S]*?\*\/\s*|\/\/.*\s*)*['"]use client['"]/.test(code)) return null;
  for (const [, name] of code.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g)) {
    const found = wayToARead(fileOf(file, name), here, seen);
    if (found) return found;
  }
  return null;
}

test.each(['app/not-found.jsx', 'app/layout.js', 'app/template.js'])('%s reads nothing on the server', (file) => {
  expect(wayToARead(path.join(src, file))).toBeNull();
});

test('the search does find such a read: the footer of the public pages', () => {
  expect(wayToARead(path.join(src, 'components/site/PageShell/PageShell.jsx'))).toContain('components/site/SiteFooter/SiteFooter.jsx');
});
