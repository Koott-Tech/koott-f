// The @fontsource woff2 files over HTTP on 127.0.0.1, for `next build` only.
//
// next/font/google under Turbopack downloads every font file its (mocked)
// stylesheet names and can't read a file path, so without this each next/font
// face in an offline test build falls back to Arial ("Failed to download ...
// Using a fallback font instead"). e2e/gate/serve.mjs starts this for the
// length of the build and puts its origin in E2E_FONT_ORIGIN, which
// next-font-google-mock.cjs writes into the stylesheets it hands next/font.
// Nothing leaves the machine; only files under node_modules/@fontsource are
// served (fonts.cjs › fontFile checks the names).
//
// Turbopack evaluates the mock as a plain object: a mock that require()s other
// modules is not read and every face falls back. So writeFontMock() writes the
// stylesheets out as one literal object for the build to read.

import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { fontFile, googleCss } = require('./fonts.cjs');
const { URLS } = require('./next-font-google-mock.cjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** Starts the server on a free port; resolves to { origin, close }. */
export function startFontServer() {
  const server = http.createServer((req, res) => {
    const [, id, file] = /^\/([^/]+)\/([^/?]+)$/.exec(req.url || '') || [];
    const p = id && file ? fontFile(id, file) : null;
    if (!p) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'font/woff2' });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ origin: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

/**
 * Writes next/font/google's mock as a literal object (every URL in
 * next-font-google-mock.cjs, each font file at `origin`), under
 * node_modules/.cache; returns its path for NEXT_FONT_GOOGLE_MOCKED_RESPONSES.
 */
export function writeFontMock(origin, tag) {
  const fileUrl = (id, file) => (fontFile(id, file) ? `${origin}/${id}/${file}` : null);
  const mock = Object.fromEntries(URLS.map((url) => [url, googleCss(url, fileUrl)]));
  const out = path.join(root, 'node_modules/.cache', `e2e-next-font-mock-${tag}.cjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `// Written by e2e/support/mock/fontServer.mjs for one build.\nmodule.exports = ${JSON.stringify(mock, null, 1)};\n`);
  return out;
}
