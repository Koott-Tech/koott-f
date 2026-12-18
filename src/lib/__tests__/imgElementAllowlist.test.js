/**
 * Story 14.2 requirement 2 (CH-16): `@next/next/no-img-element` is an error in
 * the ported public and client code (eslint.config.mjs, IMG_FILES). The files
 * that still draw a raw <img> are allowed in eslint/img-element-allowlist.json,
 * which may only shrink.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'eslint', 'img-element-allowlist.json'), 'utf8'));

describe('raw <img> allow-list (14.2, CH-16)', () => {
  test('never grows past the 14.2 baseline of 65 files', () => {
    expect(list.baseline).toBe(65);
    expect(list.files.length).toBeLessThanOrEqual(list.baseline);
  });

  test('is sorted and has no repeats', () => {
    expect(list.files).toEqual([...new Set(list.files)].sort());
  });

  test('every entry still draws a raw <img> (delete the line once it does not)', () => {
    const stale = list.files.filter((f) => {
      const p = path.join(ROOT, f);
      return !fs.existsSync(p) || !/<img\b/.test(fs.readFileSync(p, 'utf8'));
    });
    expect(stale).toEqual([]);
  });

  test('the rule is an error for the ported folders and the public app routes', () => {
    const config = fs.readFileSync(path.join(ROOT, 'eslint.config.mjs'), 'utf8');
    expect(config).toMatch(/"@next\/next\/no-img-element": "error"/);
    expect(config).toMatch(/src\/components\/\{primitives,composites,sections,templates,features,site\}/);
  });
});
