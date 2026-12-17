/**
 * Story 16.1, requirement 5 (CM-21): the staff stylesheet (@/styles/board/admin.css,
 * BoardUI with the Koott theme) is imported once per portal, by its layout, and by
 * the development-only /board-kit page; never again by a page or a component.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');

/** Every source file that imports admin.css (comments and .md notes don't count). */
function importers(dir = SRC, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') importers(f, out); continue; }
    if (!/\.(js|jsx|ts|tsx|mjs|css)$/.test(e.name)) continue;
    const text = fs.readFileSync(f, 'utf8');
    if (/^\s*(import|@import)\s+['"][^'"]*styles\/board\/admin\.css['"]/m.test(text)) out.push(path.relative(ROOT, f));
  }
  return out;
}

const ALLOWED = [
  'src/app/admin/layout.js',
  'src/app/board-kit/page.js',
  'src/app/finance/layout.js',
  'src/app/hr/layout.js',
  'src/app/marketing/(shell)/layout.js',
  'src/app/operations/layout.js',
  'src/app/psychologist/layout.js',
  'src/app/staff/layout.js',
  'src/app/superadmin/layout.js',
  'src/app/tasks/(unknown)/layout.js',
];

test('only the portal layouts and /board-kit import the staff stylesheet', () => {
  expect(importers().sort()).toEqual(ALLOWED);
});

test('every portal layout with the shell imports it once', () => {
  for (const f of ALLOWED) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    expect([f, (text.match(/import\s+'@\/styles\/board\/admin\.css'/g) || []).length]).toEqual([f, 1]);
  }
});
