// The SEO check (story 15.1, INV-5): every URL of the live baseline, as a build
// serves it, against what koott.in serves (e2e/seo/baseline.json).
//
//   npm run seo:check                         build into .next-seo, serve it on :3500
//                                             with the mock backend (SEO mode, :5998),
//                                             check every baseline URL, stop both
//   npm run seo:check -- --base-url <url>     check a server that is already running
//                                             (e.g. the demo); nothing is started
//                                             The beta asks for a shared password: give it as
//                                             SITE_PASSWORD in the environment. It goes to the
//                                             address of --base-url only, and only over https
//   npm run seo:check -- --kinds page,therapist   only these kinds (add `route` for
//                                             /assessments, /better-parenting, /profile and
//                                             an unknown therapist slug, which must be a 404)
//   npm run seo:check -- --only /a,/b          only these URLs
//   npm run seo:check -- --reuse-build        skip the build when .next-seo holds one
//   npm run seo:check -- --quiet              print failures and the summary only
//   npm run seo:check -- --backend no-0041    the mock as production's koott-b answers
//                                             before migration 0041 (list records with no
//                                             slug / seo_*, by-slug always 404; also
//                                             SEO_BACKEND=no-0041). Builds into
//                                             .next-seo-no0041 with indexing on, as
//                                             production, and also checks the sitemap's
//                                             therapist URLs are the live slugs and that
//                                             it lists every content URL's canonical. Neeraja,
//                                             Renima and any therapist newer on koott.in, who
//                                             exist only with 0041's data, are reported "needs production data (0041)".
//   npm run seo:check -- --allow-missing-data "missing data" and "needs production data
//                                             (0041)" are still printed and counted but do
//                                             not fail the run; any other failure still
//                                             exits 1. CI no longer passes it (story 15.2:
//                                             the mock serves the content, so the check
//                                             blocks); useful against a server whose
//                                             database lacks the content, e.g. production
//                                             before the OQ-4 import.
//
// In GitHub Actions ($GITHUB_STEP_SUMMARY set) the summary line is also added to
// the job's step summary.
//
// Every run also checks that no two URLs land on pages sharing a canonical.
//
// Offline by default: the build reads the mock backend, never koott-b or the
// network. Prints one line per URL (PASS / FAIL naming each failing field), a
// summary per kind, and exits 1 when any URL fails. In SEO mode the mock serves
// the recorded koott.in content (e2e/seo/fixtures/content.json, story 15.2);
// against a server without it, post, category, member, event and job URLs that
// answer 404 are labelled "missing data" and still fail. The rules are in
// compare.mjs; the allowed EX-8 title fixes and the exceptions are in
// expectations.mjs.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractSeo } from './extract.mjs';
import { passwordFor } from './password.mjs';
import {
  EXTRA_ROUTES, NOT_FOUND_ROUTES, REDIRECT_ROUTES, checkCanonicalsUnique, checkExtraRoute, checkRedirectRoute, checkNotFoundRoute,
  checkSitemapContent, checkSitemapTherapists, compareUrl, formatResult, pathOnly, summarise,
} from './compare.mjs';
import { ALLOWED_TITLES, EXCEPTIONS, LANDING_ALIASES } from './expectations.mjs';
import { startMockServer } from '../support/mock/server.mjs';
import { mockAppEnv } from '../support/mock/env.mjs';
import { psychologistList, slugOf } from '../support/mock/fixtures/therapists.mjs';
import { LIVE_SLUGS, NEEDS_0041_SLUGS, SEO_THERAPISTS_NO_0041 } from '../support/mock/fixtures/seoTherapists.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const PORT = 3500;
const MOCK_PORT = 5998;
const DIST = '.next-seo';
const DIST_NO_0041 = '.next-seo-no0041';
const BACKENDS = ['0041', 'no-0041'];
const UA = 'Mozilla/5.0 (compatible; koott-seo-check/1.0)';
const CONCURRENCY = 6;
const MAX_HOPS = 5;

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

function args(argv) {
  const get = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
  const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : null);
  return {
    baseUrl: get('--base-url'),
    kinds: list(get('--kinds')),
    only: list(get('--only')),
    reuse: argv.includes('--reuse-build'),
    quiet: argv.includes('--quiet'),
    json: get('--json'),
    allowMissingData: argv.includes('--allow-missing-data'),
    backend: get('--backend') || process.env.SEO_BACKEND || '0041',
  };
}

/** GETs a URL on the build, following redirects by hand so each hop is seen. */
export async function fetchLocal(base, urlPath) {
  const origin = new URL(base).origin;
  const chain = [];
  let url = new URL(urlPath, base).href;
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    let res;
    for (let attempt = 0; ; attempt += 1) {
      try {
        res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html', ...passwordFor(url, base) }, redirect: 'manual' });
        break;
      } catch (err) {
        if (attempt >= 2) return { status: 0, chain, error: String(err.message || err) };
        await sleep(500 * (attempt + 1));
      }
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      const next = new URL(res.headers.get('location'), url);
      chain.push({ status: res.status, to: next.origin === origin ? `${next.pathname}${next.search}` : next.href });
      await res.arrayBuffer().catch(() => {});
      url = next.href;
      continue;
    }
    const html = await res.text();
    const seo = extractSeo(html);
    const header = res.headers.get('x-robots-tag');
    return {
      status: res.status,
      chain,
      ...seo,
      robots: [seo.robots, header].filter(Boolean).join(', ') || null,
    };
  }
  return { status: 0, chain, error: 'too many redirects' };
}

async function waitFor(url, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const r = await fetch(url, { redirect: 'manual' }); await r.arrayBuffer(); return; } catch { /* not up yet */ }
    await sleep(1000);
  }
  throw new Error(`${url} did not answer within ${Math.round(ms / 1000)} s`);
}

/** The mock backend in SEO mode, then a production build served on PORT. */
async function answers(url) {
  try { const r = await fetch(url, { redirect: 'manual' }); await r.arrayBuffer(); return true; } catch { return false; }
}

export async function startServers({ reuse, backend }) {
  const no0041 = backend === 'no-0041';
  const dist = no0041 ? DIST_NO_0041 : DIST;
  const mockOrigin = `http://127.0.0.1:${MOCK_PORT}`;
  // Something already on the port would be checked instead of this build.
  if (await answers(`http://localhost:${PORT}`)) throw new Error(`port ${PORT} is already in use; stop what runs there first`);
  const mock = await startMockServer({ port: MOCK_PORT, mode: no0041 ? 'seo-no-0041' : 'seo', log: false });
  const appOrigin = `http://localhost:${PORT}`;
  const env = {
    ...process.env,
    ...mockAppEnv({ appOrigin, mockOrigin }),
    NEXT_DIST_DIR: dist,
    // As production: the sitemap lists URLs only with indexing on.
    ...(no0041 ? { NEXT_PUBLIC_ALLOW_INDEXING: 'true' } : {}),
    ...(reuse ? { E2E_REUSE_BUILD: '1' } : {}),
  };
  process.stdout.write(`Building into ${dist} and serving on ${appOrigin} (mock backend ${mockOrigin}, SEO mode${no0041 ? ', no 0041' : ''})\n`);
  // Its own process group, so stopping it also stops the Next server it starts
  // (as Playwright does for the gate's webServer).
  const server = spawn(process.execPath, [path.join(root, 'e2e/gate/serve.mjs'), String(PORT)], {
    cwd: root, env, stdio: ['ignore', 'ignore', 'pipe'], detached: true,
  });
  const killGroup = (sig) => { try { process.kill(-server.pid, sig); } catch { /* already gone */ } };
  process.once('SIGINT', () => { killGroup('SIGTERM'); process.exit(130); });
  let stderr = '';
  server.stderr.on('data', (c) => { stderr += c; if (stderr.length > 20000) stderr = stderr.slice(-20000); });
  const exited = new Promise((resolve) => { server.on('exit', (code) => resolve(code)); });
  const up = waitFor(appOrigin, 900_000);
  const first = await Promise.race([up.then(() => 'up'), exited.then((c) => `exit ${c}`)]);
  if (first !== 'up') {
    killGroup('SIGTERM');
    await mock.close();
    throw new Error(`the build or server stopped (${first})\n${stderr.slice(-4000)}`);
  }
  const stop = async () => {
    killGroup('SIGTERM');
    await Promise.race([exited, sleep(5000)]);
    killGroup('SIGKILL');
    await mock.close();
  };
  return { base: appOrigin, stop };
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) { const i = next; next += 1; out[i] = await fn(items[i]); }
  }));
  return out;
}

/**
 * The sitemap's therapist URLs a backend without 0041 must give: each listed
 * person at their live slug (by name, as the 0041 loader matches), anyone with
 * no live page at the name's slug. Neeraja and Renima are not listed there.
 */
const keyOf = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function expectedNo0041SitemapTherapists() {
  const liveByName = new Map(Object.entries(LIVE_SLUGS).map(([slug, name]) => [keyOf(name), slug]));
  const rows = [...psychologistList().psychologists, ...SEO_THERAPISTS_NO_0041];
  return [...new Set(rows.map((t) => `/service-page/${liveByName.get(keyOf(t.name)) || slugOf(t)}`))];
}

export async function runCheck({ base, entries, baseline, extra = [], backend = '0041' }) {
  const needs0041 = backend === 'no-0041' ? NEEDS_0041_SLUGS.map((s) => `/service-page/${s}`) : [];
  const pages = [];
  const results = await pool(entries, CONCURRENCY, async (live) => {
    const local = await fetchLocal(base, live.url);
    pages.push({ url: live.url, local });
    return compareUrl(live, local, { baseline, allowedTitles: ALLOWED_TITLES, exceptions: EXCEPTIONS, needs0041, landingAliases: LANDING_ALIASES });
  });
  for (const url of extra) {
    const local = await fetchLocal(base, url);
    pages.push({ url, local });
    if (REDIRECT_ROUTES[url]) results.push(checkRedirectRoute(url, local));
    else results.push(NOT_FOUND_ROUTES.includes(url) ? checkNotFoundRoute(url, local) : checkExtraRoute(url, local));
  }
  results.push(checkCanonicalsUnique(pages));
  if (backend === 'no-0041') {
    const res = await fetch(new URL('/sitemap.xml', base), { headers: passwordFor(new URL('/sitemap.xml', base), base) });
    const xml = res.ok ? await res.text() : '';
    results.push(checkSitemapTherapists(xml, expectedNo0041SitemapTherapists()));
    // Story 15.2, R3: every baseline content URL's canonical is listed.
    results.push(checkSitemapContent(xml, entries));
  }
  return results;
}

async function main() {
  const o = args(process.argv.slice(2));
  if (!BACKENDS.includes(o.backend)) throw new Error(`--backend is one of ${BACKENDS.join(', ')}`);
  const all = JSON.parse(fs.readFileSync(path.join(here, 'baseline.json'), 'utf8')).urls;
  const baseline = new Map(all.map((e) => [pathOnly(e.url), e]));
  let entries = all;
  if (o.kinds) entries = entries.filter((e) => o.kinds.includes(e.kind));
  if (o.only) entries = entries.filter((e) => o.only.includes(e.url));

  let servers = null;
  let base = o.baseUrl;
  if (!base) { servers = await startServers({ reuse: o.reuse, backend: o.backend }); base = servers.base; }

  let results;
  try {
    const first = await fetchLocal(base, '/');
    if (first.status === 401) throw new Error(`${base} asks for a password: ${process.env.SITE_PASSWORD ? 'the one in SITE_PASSWORD is not right' : 'set SITE_PASSWORD'}`);
    const extra = o.only || (o.kinds && !o.kinds.includes('route')) ? [] : [...EXTRA_ROUTES, ...NOT_FOUND_ROUTES, ...Object.keys(REDIRECT_ROUTES)];
    process.stdout.write(`Checking ${entries.length} baseline URLs and ${extra.length} other routes against ${base}\n`);
    results = await runCheck({ base, entries, baseline, extra, backend: o.backend });
  } finally {
    if (servers) await servers.stop();
  }

  for (const r of results) if (!o.quiet || r.outcome !== 'pass') process.stdout.write(`${formatResult(r)}\n`);
  const s = summarise(results, { allowMissingData: o.allowMissingData });
  const kinds = Object.keys(s.byKind).sort();
  process.stdout.write('\nkind       total  pass  fail  missing-data  exception  needs-0041\n');
  for (const k of kinds) {
    const c = s.byKind[k];
    process.stdout.write(`${k.padEnd(10)} ${String(c.total).padStart(5)} ${String(c.pass).padStart(5)} ${String(c.fail).padStart(5)} ${String(c['missing data']).padStart(13)} ${String(c.exception).padStart(10)} ${String(c['needs 0041']).padStart(11)}\n`);
  }
  const noindex = results.filter((r) => r.notes.some((n) => n.startsWith('noindex'))).length;
  const passed = results.filter((r) => r.outcome === 'pass').length;
  const needs = results.filter((r) => r.outcome === 'needs 0041').length;
  const missing = results.filter((r) => r.outcome === 'missing data').length;
  const line = `SEO check${o.backend === 'no-0041' ? ' (backend without 0041)' : ''}: ${passed}/${results.length} pass, ${s.failing} fail (${missing} missing data), ${results.filter((r) => r.outcome === 'exception').length} exception(s)${needs ? `, ${needs} needs production data (0041)` : ''}; noindex reported as expected on ${noindex}`;
  const allowed = o.allowMissingData && (missing || needs)
    ? `--allow-missing-data: ${missing + needs} missing-data / needs-0041 result(s) do not fail the run; ${s.blocking} other failure(s)`
    : null;
  process.stdout.write(`\n${line}\n${allowed ? `${allowed}\n` : ''}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${s.exitCode ? 'FAIL' : 'pass'} · ${line}${allowed ? ` (${allowed})` : ''}\n`);
  }
  if (o.json) fs.writeFileSync(o.json, `${JSON.stringify(results, null, 2)}\n`);
  process.exitCode = s.exitCode;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => { process.stderr.write(`${err.stack || err}\n`); process.exitCode = 2; });
}
