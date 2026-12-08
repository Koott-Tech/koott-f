// next/font/google's own test hook: with NEXT_FONT_GOOGLE_MOCKED_RESPONSES set
// to this file, `next build` reads each Google Fonts stylesheet from here
// (mock[url]) instead of the network, and each font file from the absolute path
// written in it. The stylesheets are built from @fontsource (fonts.cjs).
// Set by e2e/support/mock/env.mjs, so the gate builds offline.
//
// Turbopack reads this as a plain object, so every next/font/google call in
// src/ needs its URL listed here (the one getGoogleFontsUrl builds). Today that
// is SessionNote's Gochi Hand; add a line when a page imports another one, or the
// build stops with "url not found".

const { googleCss, fontFile } = require('./fonts.cjs');

const URLS = [
  'https://fonts.googleapis.com/css2?family=Gochi+Hand:wght@400&display=swap',
];

module.exports = Object.fromEntries(URLS.map((url) => [url, googleCss(url, (id, file) => fontFile(id, file))]));
