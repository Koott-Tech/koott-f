// Captures the service-page parity fixture (story 7.1, step 0): for each of the
// 66 pages app/[conditionSlug] serves, and /assessments and /better-parenting
// beside them, what a search engine or a link preview reads: title, description,
// canonical, the h1 text, og:* and twitter:*, the structured-data @types, the
// FAQ question count and the structured-data phone numbers.
//
//   node e2e/seo/capture-service-parity.mjs            build into .next-seo, serve it
//                                                      on :3500 with the SEO mock (as
//                                                      seo:check does), print the
//                                                      record and every drift from live
//   node e2e/seo/capture-service-parity.mjs --write    also write the fixture
//   ... --reuse-build                                  skip the build when .next-seo holds one
//   ... --base-url <url>                               read a server already running
//
// The fixture holds LIVE's values (e2e/seo/baseline.json, captured from koott.in;
// nothing is fetched from koott.in here) for title, description, canonical and
// h1 wherever live has them, and this build's values for what live has no record
// of (og, twitter, FAQ count, phones; and everything on /assessments and
// /better-parenting, which live does not serve). A page whose render differs from
// live keeps live's value in the fixture: the difference is either fixed in the
// code or held (HELD below, with its held-question number), never written in as
// the expected value.
//
// The service-pages journey (e2e/journeys/service-pages.journey.mjs) reads the
// fixture and holds every page to it with JavaScript off.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startServers } from './check.mjs';
import { extractParity, liveDrift } from './parity.mjs';
import { SERVICE_PAGE_SLUGS } from '../../src/data/servicePageSlugs.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(here, 'fixtures/service-pages-parity.json');
const UA = 'Mozilla/5.0 (compatible; koott-seo-check/1.0)';

/** The pages the fixture covers: the 66, then the two neighbours. */
export const PARITY_URLS = [...SERVICE_PAGE_SLUGS.map((s) => `/${s}`), '/assessments', '/better-parenting'];

/**
 * Differences from live that this story does not fix, by URL and field, each
 * with the held question that owns it. The journey skips exactly these.
 * @type {Record<string, Record<string, string>>}
 */
export const HELD = {};

const args = (argv) => {
  const get = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
  return { write: argv.includes('--write'), reuse: argv.includes('--reuse-build'), baseUrl: get('--base-url') };
};

async function read(base, url) {
  const res = await fetch(new URL(url, base), { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'manual' });
  const html = await res.text();
  return { status: res.status, ...extractParity(html) };
}

/** The fixture entry: live's values where live has them, this build's elsewhere. */
export function fixtureEntry(url, live, got) {
  const pick = (k, liveValue) => (live && liveValue != null && liveValue !== '' ? liveValue : got[k]);
  const liveH1 = live?.h1 || [];
  return {
    url,
    live: Boolean(live),
    title: pick('title', live?.title),
    description: pick('description', live?.description),
    canonical: url,
    // Live may carry several h1s (Kochi has two); the page keeps one, and it is one of live's.
    h1: liveH1.length ? (liveH1.includes(got.h1) ? got.h1 : liveH1[0]) : got.h1,
    og: got.og,
    twitter: got.twitter,
    ldTypes: got.ldTypes,
    faqCount: got.faqCount,
    ldPhones: got.ldPhones,
    ...(HELD[url] ? { held: HELD[url] } : {}),
  };
}

async function main() {
  const o = args(process.argv.slice(2));
  const baseline = new Map(JSON.parse(fs.readFileSync(path.join(here, 'baseline.json'), 'utf8')).urls.map((e) => [e.url, e]));
  let servers = null;
  let base = o.baseUrl;
  if (!base) { servers = await startServers({ reuse: o.reuse, backend: '0041' }); base = servers.base; }
  const entries = [];
  const drifts = [];
  try {
    for (const url of PARITY_URLS) {
      const got = await read(base, url);
      if (got.status !== 200) throw new Error(`${url} answered ${got.status}`);
      const live = baseline.get(url) || null;
      const d = liveDrift(live, got).filter((line) => !HELD[url]?.[line.split(':')[0]]);
      if (d.length) drifts.push({ url, d });
      entries.push(fixtureEntry(url, live, got));
      process.stdout.write(`${d.length ? 'DRIFT' : 'ok   '} ${url}  h1="${got.h1}" faq=${got.faqCount} ld=${got.ldTypes.join(',')}\n`);
    }
  } finally {
    if (servers) await servers.stop();
  }
  for (const { url, d } of drifts) process.stdout.write(`\n${url}\n  ${d.join('\n  ')}\n`);
  process.stdout.write(`\n${entries.length} pages read; ${drifts.length} differ from live outside HELD\n`);
  if (o.write) {
    const doc = {
      about: 'Story 7.1 parity fixture: what search engines and link previews read on the 66 app/[conditionSlug] pages and /assessments, /better-parenting. Title, description, canonical and h1 are live koott.in values (e2e/seo/baseline.json) where live has them; og, twitter, ldTypes, faqCount and ldPhones are the render at capture time. Written by e2e/seo/capture-service-parity.mjs --write; read by e2e/journeys/service-pages.journey.mjs.',
      pages: entries,
    };
    fs.writeFileSync(FIXTURE, `${JSON.stringify(doc, null, 2)}\n`);
    process.stdout.write(`wrote ${path.relative(process.cwd(), FIXTURE)}\n`);
  }
  if (drifts.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => { process.stderr.write(`${err.stack || err}\n`); process.exitCode = 2; });
}
