// The fixed-data koott-b over HTTP, for the Next server's own fetches (server
// components, ISR and `next build`), which page.route can't intercept.
//
//   node e2e/support/mock/server.mjs            listens on 127.0.0.1:5999
//   node e2e/support/mock/server.mjs --mode seo the same with the SEO check's data (the
//                                               old-address guard, story U1)
//
// Playwright starts it first in a config's webServer list (see
// playwright.gate.config.mjs); GET /health answers once it is up. Calls nothing
// knows about get a 404 and are logged to stderr, so a missing fixture shows up.

import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { MOCK_PORT, createMockApi } from './api.mjs';
import { SIGNED_FILE_PNG, SIGNED_PATH } from './fixtures/files.mjs';
import { NEVER } from './fixtures/ownTherapists.mjs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Requested-With',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};

/** mode: 'seo' / 'seo-no-0041' add the SEO check's data (see createMockApi); gate and journeys use the default. */
export function startMockServer({ port = MOCK_PORT, host = '127.0.0.1', log = true, mode } = {}) {
  const api = createMockApi({ mode });
  const server = http.createServer((req, res) => {
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }
    if (req.url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain', ...CORS }); res.end('ok'); return; }
    // A signed link /api/files handed out (fixtures/files.mjs, story 11.2): a picture.
    if (req.method === 'GET' && req.url.startsWith(SIGNED_PATH) && req.url.includes('token=')) {
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=0' });
      res.end(SIGNED_FILE_PNG);
      return;
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      let body = null;
      try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null; } catch { body = null; }
      // A test turns a fixture variant on or off for the Next server's reads:
      // PUT /__switch { "editedFooter": true } → the switches now in force.
      if (req.method === 'PUT' && req.url === '/__switch') {
        for (const [k, v] of Object.entries(body && typeof body === 'object' ? body : {})) api.state.switches[k] = Boolean(v);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(api.state.switches));
        return;
      }
      // What the Next server sent to one path (story 12.2: the form relays' body and headers):
      // GET /__requests?path=/leads/inbound → [{ method, path, query, body, headers }].
      if (req.method === 'GET' && req.url.startsWith('/__requests')) {
        const only = new URL(req.url, 'http://mock').searchParams.get('path');
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(api.requests.filter((r) => !only || r.path === only)));
        return;
      }
      const out = api.handle({ method: req.method, url: req.url, body, headers: req.headers });
      if (out.status === 0) { req.socket.destroy(); return; }
      if (out.status === NEVER) return; // koott-b hangs: the caller gives up by itself
      if (log && out.status === 404) process.stderr.write(`[mock-backend] 404 ${req.method} ${req.url}\n`);
      res.writeHead(out.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS, ...(out.headers || {}) });
      // A file (a receipt's PDF, story 5.1) goes as its bytes; its own Content-Type wins above.
      res.end(Buffer.isBuffer(out.body) ? out.body : JSON.stringify(out.body));
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({ server, api, close: () => new Promise((r) => server.close(r)) }));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const at = process.argv.indexOf('--mode');
  startMockServer({ mode: at > 0 ? process.argv[at + 1] : undefined }).then(() => {
    process.stdout.write(`[mock-backend] listening on http://127.0.0.1:${MOCK_PORT}\n`);
  }, (err) => {
    process.stderr.write(`[mock-backend] could not start: ${err.message}\n`);
    process.exit(1);
  });
}
