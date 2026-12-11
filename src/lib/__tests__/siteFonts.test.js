// Story 1.1: the site fonts come from next/font (src/styles/fonts.js), not from
// render-blocking Google Fonts <link>s, and the offline test build can serve
// every one of them (e2e/support/mock/next-font-google-mock.cjs).
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../../..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

describe('site fonts', () => {
  test('the root layout asks fonts.googleapis.com for nothing', () => {
    const layout = read('src/app/layout.js');
    expect(layout).not.toMatch(/href="https:\/\/fonts\.googleapis\.com/);
    expect(layout).not.toMatch(/fonts\.gstatic\.com/);
    expect(layout).toMatch(/fontVariables/);
  });

  test('Varela Round is not loaded anywhere', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (/\.(js|jsx|css)$/.test(e.name)) files.push(p);
    });
    walk(path.join(root, 'src'));
    const hits = files.filter((f) => /Varela/.test(fs.readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });

  test('every next/font/google family in styles/fonts.js has a mocked stylesheet', () => {
    const src = read('src/styles/fonts.js');
    const families = [...src.match(/import \{([^}]+)\} from 'next\/font\/google'/)[1].split(',')]
      .map((s) => s.trim().split(/\s+as\s+/)[0].replace(/_/g, '+'));
    const { URLS } = require('../../../e2e/support/mock/next-font-google-mock.cjs');
    for (const fam of families) {
      expect(URLS.some((u) => u.includes(`family=${fam}:`))).toBe(true);
    }
    expect(families).toEqual(expect.arrayContaining(['Figtree', 'Noto+Sans+Malayalam']));
  });
});
