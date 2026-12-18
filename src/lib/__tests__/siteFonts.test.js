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

  // Story 14.1 (R14): the old site's two faces are gone. styles/fonts.js loads
  // only Figtree and Noto Sans Malayalam (the next/font calls are the only font
  // files a page can ask for: no <link> and no @font-face elsewhere), and no
  // file in src/ names the old faces, in CSS or in a comment.
  test('styles/fonts.js loads only Figtree and Noto Sans Malayalam', () => {
    const src = read('src/styles/fonts.js');
    const families = [...src.match(/import \{([^}]+)\} from 'next\/font\/google'/)[1].split(',')]
      .map((s) => s.trim().split(/\s+as\s+/)[0]);
    expect(families.sort()).toEqual(['Figtree', 'Noto_Sans_Malayalam']);
    expect(src).toMatch(/fontVariables = \[figtree, notoSansMalayalam\]/);
    const { URLS } = require('../../../e2e/support/mock/next-font-google-mock.cjs');
    expect(URLS.filter((u) => /family=(Inter|Poppins)\b/.test(u))).toEqual([]);
  });

  test('nothing in src/ loads a font file or @font-face of its own', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (/\.(js|jsx|ts|tsx|css)$/.test(e.name)) files.push(p);
    });
    walk(path.join(root, 'src'));
    const hits = files.filter((f) => /@font-face|fonts\.googleapis\.com\/css/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(root, f));
    // SessionNote's Gochi Hand is a staff note face, loaded by next/font where it is used.
    expect(hits).toEqual([]);
  });

  test('no file in src/ names Poppins or Inter', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (/\.(c|m)?(js|jsx|ts|tsx|css|json)$/.test(e.name)) files.push(p);
    });
    walk(path.join(root, 'src'));
    const self = __filename;
    const hits = files.filter((f) => f !== self && /Poppins|\bInter\b|--font-inter|--font-poppins/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });
});
