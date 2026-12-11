// The fixed-data koott-b in the browser, plus a closed door to everything else.
//
//   const api = await installMockBackend(pageOrContext, { appOrigin, overrides });
//
// Every request that is not the app itself is routed here:
//   - the mock API (http://127.0.0.1:5999/api/…) is answered from api.mjs, the same
//     route table server.mjs serves to the Next server; `overrides`
//     ({ 'GET /path': data | (ctx) => data }) win over it, and can be changed
//     between steps since the object is read on every request;
//   - Google Fonts stylesheets and files are answered from @fontsource (fonts.cjs),
//     so text is drawn in the real faces with no network;
//   - Supabase's Google OAuth step (the journeys' build only points at it) is
//     answered by supabase.mjs: no real Supabase or Google call;
//   - an image on another host is answered with one local stand-in picture;
//   - anything else (analytics, video, maps, payment scripts…) is aborted, so a
//     test can't reach a real service. `api.blocked` lists what was.
// Returns { requests, unmatched, blocked, state, supabase } — the mock's request log,
// calls no fixture answers (404), third-party URLs refused, the mock's state, and
// the calls the Supabase mock answered.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MOCK_API, createMockApi } from './api.mjs';
import { SUPABASE_E2E_URL, answerSupabase } from './supabase.mjs';

const require = createRequire(import.meta.url);
const { googleCss, fontFile } = require('./fonts.cjs');

const FONT_HOST = 'https://fonts.gstatic.com/fontsource';
const STAND_IN_IMAGE = fileURLToPath(new URL('../../../public/design/home2/hero-landscape.webp', import.meta.url));

export async function installMockBackend(target, { appOrigin, overrides = {} } = {}) {
  const api = createMockApi({ overrides });
  const blocked = [];
  const supabase = [];
  const isApp = (href) => (appOrigin ? href.startsWith(appOrigin) : /^https?:\/\/(localhost|127\.0\.0\.1):(?!5999)\d+\//.test(href));

  await target.route((url) => !isApp(url.href), async (route) => {
    const req = route.request();
    const href = req.url();

    if (href.startsWith(`${MOCK_API}/`) || href === MOCK_API) {
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } });
      if (new URL(href).pathname.startsWith('/socket.io')) return route.abort();
      let body = null;
      try { body = req.postDataJSON(); } catch { body = null; }
      const out = api.handle({ method: req.method(), url: href, body, headers: req.headers() });
      return route.fulfill({
        status: out.status,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify(out.body),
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

    // Pictures some page data still points at on other hosts (the condition copy's
    // Wix images): one fixed local picture stands in, so the layout is drawn as
    // it is with a loaded image rather than a broken one.
    if (req.resourceType() === 'image') {
      blocked.push(href);
      return route.fulfill({ status: 200, contentType: 'image/webp', body: fs.readFileSync(STAND_IN_IMAGE) });
    }

    blocked.push(href);
    return route.abort();
  });

  return { requests: api.requests, unmatched: api.unmatched, blocked, state: api.state, supabase };
}
