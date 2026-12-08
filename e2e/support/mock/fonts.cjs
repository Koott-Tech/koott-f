// Google Fonts without Google: answers a fonts.googleapis.com/css2 URL with the
// same families and weights from the @fontsource/* packages (devDependencies),
// written the way Google writes it (one @font-face per subset, a `/* subset */`
// comment above each, woff2 only). Used twice:
//   - browser.mjs: the root layout's <link> tags and the pages' @import url(...)
//     are answered from here and the woff2 files served from node_modules;
//   - next-font-google-mock.cjs: next/font/google (SessionNote's Gochi Hand)
//     fetches at build time, so `next build` is pointed at this instead.
// A family with no @fontsource package gets an empty stylesheet (the page falls
// back to its next font, the same on every run). CommonJS because Next require()s
// the next/font mock.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../../node_modules/@fontsource');

const idOf = (family) => family.trim().toLowerCase().replace(/\s+/g, '-');

/** 'Poppins:wght@300;400' | 'Inter:ital,wght@0,400;1,700' | 'Varela Round' → [{ family, weight, italic }] */
function parseFamily(spec) {
  const [name, axes = ''] = spec.split(':');
  const [keys = '', values = ''] = axes.split('@');
  const k = keys.split(',');
  const out = [];
  if (!values) return [{ family: name, weight: 400, italic: false }];
  for (const tuple of values.split(';')) {
    const v = tuple.split(',');
    const ital = k.includes('ital') ? v[k.indexOf('ital')] === '1' : false;
    const w = k.includes('wght') ? v[k.indexOf('wght')] : '400';
    // A range ("100..900") asks for a variable font: give the common static weights.
    const weights = w.includes('..') ? [300, 400, 500, 600, 700] : [Number(w)];
    weights.forEach((weight) => out.push({ family: name, weight, italic: ital }));
  }
  return out;
}

/** The families a css2 URL asks for. */
function requested(cssUrl) {
  const u = new URL(cssUrl);
  return u.searchParams.getAll('family').flatMap(parseFamily);
}

/**
 * The stylesheet for a css2 URL. `fileUrl(id, file)` says where the browser (or
 * next/font) should fetch each woff2 from.
 */
function googleCss(cssUrl, fileUrl) {
  const parts = [];
  for (const { family, weight, italic } of requested(cssUrl)) {
    const id = idOf(family);
    const sheet = path.join(ROOT, id, `${weight}${italic ? '-italic' : ''}.css`);
    if (!fs.existsSync(sheet)) {
      parts.push(`/* no @fontsource/${id} ${weight}${italic ? ' italic' : ''}: left to the fallback font */`);
      continue;
    }
    const css = fs.readFileSync(sheet, 'utf8');
    // /* figtree-latin-ext-400-normal */ @font-face { ... src: url(./files/x.woff2) format('woff2'), url(...woff) ...; unicode-range: ...; }
    const re = /\/\*\s*([^*]+?)\s*\*\/\s*@font-face\s*{([^}]*)}/g;
    let m;
    while ((m = re.exec(css))) {
      const label = m[1];
      const body = m[2];
      const subset = label.replace(`${id}-`, '').replace(/-\d+-(normal|italic)$/, '');
      const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(body)?.[1];
      const range = /unicode-range:\s*([^;]+);/.exec(body)?.[1];
      if (!file) continue;
      parts.push([
        `/* ${subset} */`,
        '@font-face {',
        `  font-family: '${family}';`,
        `  font-style: ${italic ? 'italic' : 'normal'};`,
        `  font-weight: ${weight};`,
        '  font-display: swap;',
        `  src: url(${fileUrl(id, file)}) format('woff2');`,
        range ? `  unicode-range: ${range};` : '',
        '}',
      ].filter(Boolean).join('\n'));
    }
  }
  return `${parts.join('\n')}\n`;
}

/** Absolute path of a font file, or null if it isn't one of ours. */
function fontFile(id, file) {
  if (!/^[a-z0-9-]+$/.test(id) || !/^[a-z0-9-]+\.woff2$/.test(file)) return null;
  const p = path.join(ROOT, id, 'files', file);
  return fs.existsSync(p) ? p : null;
}

module.exports = { googleCss, fontFile, requested };
