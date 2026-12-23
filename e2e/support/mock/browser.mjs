// The fixed-data koott-b in the browser, plus a closed door to everything else.
//
//   const api = await installMockBackend(pageOrContext, { appOrigin, overrides });
//
// Every request that is not the app itself is routed here:
//   - the mock API (http://localhost:5999/api/…, or 127.0.0.1) is answered from api.mjs, the same
//     route table server.mjs serves to the Next server; `overrides`
//     ({ 'GET /path': data | (ctx) => data }) win over it, and can be changed
//     between steps since the object is read on every request;
//   - Google Fonts stylesheets and files are answered from @fontsource (fonts.cjs),
//     so text is drawn in the real faces with no network;
//   - Supabase's Google OAuth step (the journeys' build only points at it) is
//     answered by supabase.mjs: no real Supabase or Google call;
//   - an image on another host, or one of the site's own pictures from koott.in
//     (src/data/ownPictures.json), is answered with one local stand-in picture;
//   - anything else (analytics, video, maps, payment scripts…) is aborted, so a
//     test can't reach a real service. `api.blocked` lists what was.
// The mock's answers carry its CORS headers for a credentialed call (the page's own
// origin, Allow-Credentials) and its Set-Cookie: logins set `koott_session` as
// koott-b does (mock/session.mjs). Every report-only CSP violation a page records is
// collected in `api.cspViolations` (story 10.2: the gate and journeys expect none).
// Returns { requests, unmatched, blocked, state, supabase, cspViolations } — the mock's
// request log, calls no fixture answers (404), third-party URLs refused, the mock's
// state, the calls the Supabase mock answered, and the CSP violations seen.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createMockApi } from './api.mjs';
import { isMockApi as isMock } from './hosts.mjs';
import { SUPABASE_E2E_URL, answerSupabase } from './supabase.mjs';

const require = createRequire(import.meta.url);
const { googleCss, fontFile } = require('./fonts.cjs');

const FONT_HOST = 'https://fonts.gstatic.com/fontsource';
const OWN_PICTURES = new Set(Object.values(JSON.parse(fs.readFileSync(new URL('../../../src/data/ownPictures.json', import.meta.url), 'utf8'))).map((p) => p.path));
const STAND_IN_IMAGE = fileURLToPath(new URL('../../../public/design/home2/hero-landscape.webp', import.meta.url));

const standIn = (route) => route.fulfill({ status: 200, contentType: 'image/webp', body: fs.readFileSync(STAND_IN_IMAGE) });

export async function installMockBackend(target, { appOrigin, overrides = {} } = {}) {
  const api = createMockApi({ overrides });
  const blocked = [];
  const supabase = [];
  const cspViolations = [];
  const isApp = (href) => (appOrigin ? [appOrigin].flat().some((o) => href.startsWith(o)) : /^https?:\/\/(localhost|127\.0\.0\.1):(?!5999)\d+\//.test(href));

  // Every page (popups too) reports what the report-only CSP would have blocked.
  await target.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.info(`[csp-violation] ${JSON.stringify({ directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile, page: location.pathname })}`);
    });
  });
  target.on('console', (msg) => {
    const text = msg.text();
    if (text.startsWith('[csp-violation] ')) cspViolations.push(JSON.parse(text.slice(16)));
  });

  await target.route((url) => !isApp(url.href), async (route) => {
    const req = route.request();
    const href = req.url();

    if (isMock(href)) {
      const origin = (await req.headerValue('origin')) || undefined;
      const cors = origin
        ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin' }
        : {};
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (new URL(href).pathname.startsWith('/socket.io')) return route.abort();
      let body = null;
      try { body = req.postDataJSON(); } catch { body = null; }
      // allHeaders(): headers() leaves the Cookie header out.
      const out = api.handle({ method: req.method(), url: href, body, headers: await req.allHeaders() });
      if (out.status === 0) return route.abort('connectionreset');
      // A file (a receipt's PDF, story 5.1) goes as its bytes, typed by its own header.
      const file = Buffer.isBuffer(out.body);
      return route.fulfill({
        status: out.status,
        contentType: file ? (out.headers?.['Content-Type'] || 'application/octet-stream') : 'application/json',
        headers: { ...cors, ...(out.headers || {}) },
        body: file ? out.body : JSON.stringify(out.body),
      });
    }

    if (href.startsWith(`${SUPABASE_E2E_URL}/`)) return answerSupabase(route, supabase);

    if (href.startsWith('https://fonts.googleapis.com/css')) {
      return route.fulfill({
        status: 200,
        contentType: 'text/css; charset=utf-8',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: googleCss(href, (id, file) => `${FONT_HOST}/${id}/${file}`),
      });
    }
    if (href.startsWith(`${FONT_HOST}/`)) {
      const [id, file] = href.slice(FONT_HOST.length + 1).split('/');
      const p = fontFile(id, file);
      if (p) {
        return route.fulfill({
          status: 200,
          contentType: 'font/woff2',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: fs.readFileSync(p),
        });
      }
    }

    // Pictures page data points at on other hosts: one fixed local picture stands in, so
    // the layout is drawn as it is with a loaded image rather than a broken one.
    if (req.resourceType() === 'image') {
      blocked.push(href);
      return standIn(route);
    }

    blocked.push(href);
    return route.abort();
  });

  // The same picture for the site's own ones (story 8.3): koott-b keeps those files, and the
  // mock has none.
  await target.route((url) => isApp(url.href) && OWN_PICTURES.has(url.pathname), standIn);

  return { requests: api.requests, unmatched: api.unmatched, blocked, state: api.state, supabase, cspViolations };
}
