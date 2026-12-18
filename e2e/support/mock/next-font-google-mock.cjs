// next/font/google's own test hook: with NEXT_FONT_GOOGLE_MOCKED_RESPONSES set,
// `next build` reads each Google Fonts stylesheet from the mock (mock[url])
// instead of the network. The stylesheets are built from @fontsource (fonts.cjs).
// Set by e2e/support/mock/env.mjs, so the test builds run offline.
//
// Every next/font/google call in src/ needs its URL listed here (the one
// getGoogleFontsUrl builds): SessionNote's Gochi Hand and the site fonts in
// src/styles/fonts.js. Add a line when a page imports another one, or the build
// stops with "url not found".

const { googleCss, fontFile } = require('./fonts.cjs');

const URLS = [
  'https://fonts.googleapis.com/css2?family=Gochi+Hand:wght@400&display=swap',
  // src/styles/fonts.js (story 1.1)
  'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@100..900&display=swap',
  // src/styles/homeFont.js: the About card's caption (D2.4) and the trust badges'
  // numbers (D2.5); no @fontsource package for either, so the offline build falls back
  'https://fonts.googleapis.com/css2?family=Homemade+Apple:wght@400&display=swap',
  'https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@600&display=swap',
];

// Turbopack reads only a plain object (this file require()s, so on its own it
// leaves every face on its fallback) and downloads each font file over HTTP: the
// screenshot builds (e2e/gate/serve.mjs) write these stylesheets out as a
// literal object pointing at a local font server instead (fontServer.mjs).
module.exports = Object.fromEntries(URLS.map((url) => [url, googleCss(url, (id, file) => fontFile(id, file))]));
module.exports.URLS = URLS;
