// Captures the SEO baseline from the live koott.in (story 15.1, req 1).
//
//   npm run seo:baseline                 read live koott.in, write e2e/seo/baseline.json
//   npm run seo:baseline -- --only /a,/b re-read only these URLs (the rest are kept)
//
// The URL list is e2e/seo/live-urls.json: the 414 URLs of the koott.in sitemap as
// published on 2026-12-08 (epic-seo-parity C1; a URL leaves it only by a dated
// Decision in the epic). The live sitemap is read too, and any difference from
// the list is printed, but the list is never changed by this script.
//
// For each URL it records the live status and redirect chain, and from the final
// page: title, description, canonical, robots, h1 count and texts, and the
// structured-data @types. GET only, a generic user agent, at most 4 requests at a
// time, retries on network errors, 429 and 5xx. Output is sorted and carries no
// run time (the capture date is fixed), so an unchanged live site gives the same
// file byte for byte.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractSeo, pathOf } from './extract.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const LIVE = 'https://www.koott.in';
const CAPTURED = '2026-12-08';
const UA = 'Mozilla/5.0 (compatible; seo-baseline/1.0)';
const CONCURRENCY = 4;
const MAX_HOPS = 5;
const OUT = path.join(here, 'baseline.json');
const LIST = path.join(here, 'live-urls.json');

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** GET with retries; a Cloudflare challenge or a 429/5xx is retried, then reported. */
async function get(url, { attempts = 4 } = {}) {
  let last;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' }, redirect: 'manual' });
      const challenged = res.headers.get('cf-mitigated') === 'challenge';
      if (!challenged && res.status !== 429 && res.status < 500) {
        const body = res.status >= 300 && res.status < 400 ? '' : await res.text();
        return { status: res.status, location: res.headers.get('location'), body };
      }
      await res.arrayBuffer().catch(() => {});
      last = new Error(challenged ? `challenge ${res.status}` : `HTTP ${res.status}`);
    } catch (err) {
      last = err;
    }
    await sleep(1500 * 2 ** i);
  }
  throw new Error(`${url}: ${last?.message || last}`);
}

/** The URLs of the live sitemap index and its child sitemaps, as paths. */
async function liveSitemapPaths() {
  const index = await get(`${LIVE}/sitemap.xml`);
  const locs = (xml) => [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((m) => m[1].trim().replace(/&amp;/g, '&'));
  const out = new Set();
  for (const child of locs(index.body)) {
    const res = await get(child);
    for (const u of locs(res.body)) out.add(pathOf(u, LIVE));
  }
  return [...out].sort();
}

/** Follows redirects by hand so each hop's status is kept. */
async function capture(urlPath) {
  const chain = [];
  let url = `${LIVE}${urlPath}`;
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    const res = await get(url);
    if (res.status >= 300 && res.status < 400 && res.location) {
      const next = new URL(res.location, url);
      const to = next.origin === LIVE ? `${next.pathname}${next.search}` : next.href;
      chain.push(`${res.status}->${to}`);
      url = next.href;
      continue;
    }
    const seo = res.status === 200 ? extractSeo(res.body) : null;
    return {
      status: res.status,
      chain,
      title: seo?.title ?? null,
      description: seo?.description ?? null,
      canonical: seo?.canonical ?? null,
      robots: seo?.robots ?? null,
      h1Count: seo?.h1Count ?? 0,
      h1: seo?.h1 ?? [],
      ldTypes: seo?.ldTypes ?? [],
    };
  }
  return { status: 0, chain, error: 'too many redirects' };
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  let done = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const i = next; next += 1;
      out[i] = await fn(items[i]);
      done += 1;
      if (done % 25 === 0 || done === items.length) process.stdout.write(`  ${done}/${items.length}\n`);
    }
  }));
  return out;
}

/** One URL per line, keys in a fixed order: stable and readable in a diff. */
export function serialiseBaseline(entries, meta) {
  const KEYS = ['url', 'kind', 'status', 'chain', 'title', 'description', 'canonical', 'robots', 'h1Count', 'h1', 'ldTypes', 'error'];
  const line = (e) => `    ${JSON.stringify(Object.fromEntries(KEYS.filter((k) => e[k] !== undefined).map((k) => [k, e[k]])))}`;
  return `${JSON.stringify(meta, null, 2).replace(/\n}$/, ',')}\n  "urls": [\n${entries.map(line).join(',\n')}\n  ]\n}\n`;
}

async function main() {
  const argv = process.argv.slice(2);
  const onlyArg = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
  const only = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim()).filter(Boolean)) : null;

  const list = JSON.parse(fs.readFileSync(LIST, 'utf8')).urls;
  // Compared decoded: the list keeps Wix's percent-encoded job slugs, the sitemap has the dashes.
  const known = new Set(list.map((r) => pathOf(r.url, LIVE)));

  process.stdout.write(`Reading the live sitemap (${LIVE}/sitemap.xml)\n`);
  const live = await liveSitemapPaths();
  const added = live.filter((u) => !known.has(u));
  const removed = list.map((r) => r.url).filter((u) => !live.includes(pathOf(u, LIVE)));
  process.stdout.write(`  live sitemap: ${live.length} URLs; list: ${list.length}\n`);
  if (added.length) process.stdout.write(`  in the live sitemap, not in the list (${added.length}):\n${added.map((u) => `    + ${u}`).join('\n')}\n`);
  if (removed.length) process.stdout.write(`  in the list, not in the live sitemap (${removed.length}):\n${removed.map((u) => `    - ${u}`).join('\n')}\n`);

  const previous = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).urls : [];
  const prevBy = new Map(previous.map((e) => [e.url, e]));
  const todo = only ? list.filter((r) => only.has(r.url)) : list;

  process.stdout.write(`Reading ${todo.length} pages, ${CONCURRENCY} at a time\n`);
  const results = await pool(todo, CONCURRENCY, async (r) => {
    try {
      return { url: r.url, kind: r.kind, ...(await capture(r.url)) };
    } catch (err) {
      return { url: r.url, kind: r.kind, status: 0, chain: [], error: String(err.message || err) };
    }
  });
  const byUrl = new Map(results.map((e) => [e.url, e]));
  const entries = list.map((r) => byUrl.get(r.url) || prevBy.get(r.url) || { url: r.url, kind: r.kind, status: 0, chain: [], error: 'not captured' });

  const meta = {
    source: `${LIVE} (published pages; GET only)`,
    captured: CAPTURED,
    count: entries.length,
    sitemapDiff: { added, removed },
  };
  fs.writeFileSync(OUT, serialiseBaseline(entries, meta));

  const errors = entries.filter((e) => e.error);
  const byStatus = {};
  for (const e of entries) byStatus[e.status] = (byStatus[e.status] || 0) + 1;
  process.stdout.write(`Wrote ${path.relative(process.cwd(), OUT)}: ${entries.length} URLs, status ${JSON.stringify(byStatus)}\n`);
  if (errors.length) {
    process.stdout.write(`${errors.length} could not be read:\n${errors.map((e) => `  ${e.url}: ${e.error}`).join('\n')}\n`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
