// The web server for the gate, the client journeys and the LCP baseline: a
// production build of the app, then `next start`. Started through
// e2e/support/mock/webServers.mjs after the mock backend is up (the home page
// is prerendered at build time from it). A production build, not `next dev`: no
// dev overlay, no HMR socket, no on-demand compiling while a page is being
// captured, and the CSS and JS are what a visitor gets.
//
//   node e2e/gate/serve.mjs <port>
//
// The build goes to its own folder (NEXT_DIST_DIR, set by the config) so it
// never touches a running dev server's .next. `next build` rewrites tsconfig.json
// (it adds the build folder's types and changes the line endings) and may add to
// AGENTS.md; both are put back byte for byte once the build is done.
//
// E2E_REUSE_BUILD=1 skips the build when the folder already holds one (for
// iterating on a spec; a normal run always builds, so it tests what is checked out).
//
// E2E_AGE_PAGES=1 makes every built page older than its `revalidate`, so that the first visitor
// of each one makes Next draw it anew (playwright.kept-pages.config.mjs).

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFontServer, writeFontMock } from '../support/mock/fontServer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const port = process.argv[2] || '3200';
const KEEP = ['tsconfig.json', 'AGENTS.md'];

const NEXT = path.join(root, 'node_modules/next/dist/bin/next');
const run = (args) => new Promise((resolve) => {
  const child = spawn(process.execPath, [NEXT, ...args], { cwd: root, stdio: 'inherit', env: process.env });
  child.on('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
});

const saved = Object.fromEntries(KEEP.map((f) => [f, fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f)) : null]));
const restore = () => {
  for (const [f, bytes] of Object.entries(saved)) {
    const p = path.join(root, f);
    if (bytes === null) continue;
    if (!fs.existsSync(p) || !fs.readFileSync(p).equals(bytes)) fs.writeFileSync(p, bytes);
  }
};

const distDir = process.env.NEXT_DIST_DIR || '.next';
const reuse = process.env.E2E_REUSE_BUILD === '1' && fs.existsSync(path.join(root, distDir, 'BUILD_ID'));

let code = 0;
if (!reuse) {
  // `next build` keeps the answers of the last run in <dist>/cache/fetch-cache, and pages
  // fetch with `revalidate`: a page whose record is gone from the mock would still answer 200
  // once, and a changed one show its old words. A fresh build asks the mock afresh.
  fs.rmSync(path.join(root, distDir, 'cache', 'fetch-cache'), { recursive: true, force: true });
  // next/font/google reads a plain-object mock whose stylesheets point at this
  // server for the build (e2e/support/mock/fontServer.mjs), so the next/font
  // faces are the real @fontsource ones, not Arial fallbacks.
  const fonts = await startFontServer();
  process.env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES = writeFontMock(fonts.origin, port);
  try {
    code = await run(['build']);
  } finally {
    restore();
    await fonts.close();
  }
}
if (code !== 0) {
  process.stderr.write(`[serve] next build failed (exit ${code})\n`);
  process.exit(code);
}

if (process.env.E2E_AGE_PAGES === '1') {
  const pages = path.join(root, distDir, 'server/app');
  const then = new Date(Date.now() - 24 * 60 * 60 * 1000);
  for (const f of fs.readdirSync(pages, { recursive: true })) {
    if (/\.(html|rsc|meta|body)$/.test(f)) fs.utimesSync(path.join(pages, f), then, then);
  }
}

const server = spawn(process.execPath, [NEXT, 'start', '--port', port], { cwd: root, stdio: 'inherit', env: process.env });
const stop = () => { server.kill('SIGTERM'); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
server.on('exit', (c) => { restore(); process.exit(c ?? 0); });
