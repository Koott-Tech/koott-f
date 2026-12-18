// Captures the content-page parity fixture (epic E6, step 0 of story 6.1): for
// About, FAQ, Contact, the four legal pages and their old addresses, the blog
// (hub, 86 categories, 165 posts, 25 authors), jobs (hub and 9 roles) and events
// (/event-list, /workshops, 3 events), what a search engine or a link preview
// reads: title, description, canonical, the h1 text, og:* and twitter:*, the
// structured-data @types, the FAQ question count and the structured-data phones.
//
//   node e2e/seo/capture-content-parity.mjs            build into .next-seo, serve it
//                                                      on :3500 with the SEO mock (as
//                                                      seo:check does), print the
//                                                      record and every drift from live
//   node e2e/seo/capture-content-parity.mjs --write    also write the fixture
//   ... --reuse-build                                  skip the build when .next-seo holds one
//   ... --base-url <url>                               read a server already running
//   ... --story 6.1                                    only that story's URLs
//
// Each URL is read as a visitor reaches it: redirects are followed (one 308 at
// most, as seo:check requires) and the page it lands on is recorded. The
// fixture holds LIVE's values (e2e/seo/baseline.json, captured from koott.in;
// nothing is fetched from koott.in here) for title, description and h1 wherever
// live has them, held to the same live entry seo:check holds the page to (the
// landing URL's own entry when it is in the baseline, else the URL's own; a page
// reached only through an old address, such as /refund-policy, takes that
// address's entry). The canonical is the landing path. og, twitter, the FAQ count
// and the phones, which live has no record of, are this build's. A page whose
// render differs from live keeps live's value in the fixture: the difference is
// fixed in the story that owns the page, or held (HELD below, with its
// held-question number or owning story), never written in as the expected value.
//
// The content-pages journey (e2e/journeys/content-pages.journey.mjs) reads the
// fixture and holds each built story's pages to it with JavaScript off; 6.2 and
// 6.3 add their groups to that check as they land.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startServers } from './check.mjs';
import { pathOnly } from './compare.mjs';
import { canonicalPath, extractParity, liveDrift } from './parity.mjs';

const norm = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(here, 'fixtures/content-pages-parity.json');
const UA = 'Mozilla/5.0 (compatible; koott-seo-check/1.0)';

/** Which story owns each group of URLs (6.1 About/FAQ/Contact/Legal, 6.2 blog, 6.3 jobs and events). */
export const STORY_PAGES = {
  '6.1': ['/about-us', '/faq', '/get-in-touch', '/privacy-policy', '/terms-and-conditions', '/refund-policy', '/therapy-agreement', '/agreement', '/refundpolicy'],
  '6.2': ['/blog', { kind: 'category' }, { kind: 'post' }, { kind: 'member' }],
  '6.3': ['/jobs', { kind: 'job' }, '/event-list', '/workshops', { kind: 'event' }],
};

const BASELINE_URLS = JSON.parse(fs.readFileSync(path.join(here, 'baseline.json'), 'utf8')).urls;

/** 6.2's h1 drift, recorded at step 0 (E6 plan, finding 3): 6.2 sets live's h1 when it rebuilds the blog. */
const BLOG_H1 = '6.2: live h1 is the wordmark line "കൂട്ടക്ഷരങ്ങൾ Mental Health Updates for Kerala"; today it is the wordmark alone (/blog) or the category label; 6.2 fixes it to live';

/**
 * Differences from live recorded at capture, by URL and field, each with the
 * story that fixes it (or its held-question number); the journey skips exactly
 * these. Fields: title, description, canonical, h1. 6.1 holds none: it fixes
 * its one drift (/refund-policy's h1, reached from /refundpolicy) to live. The
 * story that fixes an entry removes it.
 * @type {Record<string, Record<string, string>>}
 */
export const HELD = Object.fromEntries([
  ['/blog', { h1: BLOG_H1 }],
  ...BASELINE_URLS.filter((e) => e.kind === 'category').map((e) => [e.url, { h1: BLOG_H1 }]),
]);

/** The URLs of one story (or all), in the order above, from the live baseline. */
export function storyUrls(baselineUrls, story) {
  const out = [];
  for (const [s, items] of Object.entries(STORY_PAGES)) {
    if (story && s !== story) continue;
    for (const item of items) {
      if (typeof item === 'string') out.push({ url: item, story: s });
      else baselineUrls.filter((e) => e.kind === item.kind).forEach((e) => out.push({ url: e.url, story: s }));
    }
  }
  return out;
}

const args = (argv) => {
  const get = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
  return { write: argv.includes('--write'), reuse: argv.includes('--reuse-build'), baseUrl: get('--base-url'), story: get('--story') };
};

/** GETs a URL, following redirects by hand; returns the hops, the landing path and the parity record. */
export async function readFollowing(base, url) {
  const origin = new URL(base).origin;
  const hops = [];
  let at = new URL(url, base).href;
  for (let i = 0; i < 5; i += 1) {
    const res = await fetch(at, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'manual' });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      const next = new URL(loc, at);
      hops.push({ status: res.status, to: next.origin === origin ? `${next.pathname}${next.search}` : next.href });
      await res.arrayBuffer().catch(() => {});
      at = next.href;
      continue;
    }
    const html = await res.text();
    return { status: res.status, hops, landing: pathOnly(new URL(at).pathname), ...extractParity(html) };
  }
  return { status: 0, hops, landing: null };
}

/**
 * The live entry a page is held to, as seo:check holds it: the landing URL's
 * own entry when the landing URL is in the baseline, else the URL's own; a
 * page with no entry of its own takes the entry of an old address that lands
 * on it (aliases: landing path → that address's entry).
 */
export function liveFor(url, landing, baseline, aliases) {
  const own = baseline.get(pathOnly(url)) || null;
  if (landing && landing !== pathOnly(url) && baseline.get(landing)) return baseline.get(landing);
  return own || aliases.get(landing) || null;
}

/**
 * Where a page differs from live, read as seo:check reads it: the canonical is
 * the landing path (a moved URL's own page), and a description where live has
 * none is an addition, not a drift. Title, description and h1 otherwise as
 * parity.mjs's liveDrift.
 * @returns {string[]}
 */
export function contentDrift(live, got) {
  const out = liveDrift(live, got).filter((line) => !line.startsWith('canonical:')
    && !(line.startsWith('description:') && !norm(live?.description)));
  if (pathOnly(got.canonical) !== got.landing) out.push(`canonical: ${got.canonical}; its own is ${got.landing}`);
  return out;
}

/** The fixture entry: live's values where live has them, this build's elsewhere. */
export function fixtureEntry(url, story, live, got) {
  const pick = (k, liveValue) => (live && liveValue != null && liveValue !== '' ? liveValue : got[k]);
  const liveH1 = live?.h1 || [];
  return {
    url,
    story,
    landing: got.landing,
    live: live ? live.url : null,
    title: pick('title', live?.title),
    description: pick('description', live?.description),
    // The landing path as a page writes it (percent-encoded, as parity.mjs reads it).
    canonical: canonicalPath(got.landing),
    // Live may carry several h1s (About has five); the page keeps one, and it is one of live's.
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
  const all = BASELINE_URLS;
  const baseline = new Map(all.map((e) => [pathOnly(e.url), e]));
  const urls = storyUrls(all, o.story);
  let servers = null;
  let base = o.baseUrl;
  if (!base) { servers = await startServers({ reuse: o.reuse, backend: '0041' }); base = servers.base; }
  const reads = [];
  try {
    for (const { url, story } of urls) reads.push({ url, story, got: await readFollowing(base, url) });
  } finally {
    if (servers) await servers.stop();
  }
  // Old addresses that land on a page with no live entry of its own (/refundpolicy → /refund-policy).
  const aliases = new Map();
  for (const { url, got } of reads) {
    const own = baseline.get(pathOnly(url));
    if (own && got.landing && got.landing !== pathOnly(url) && !baseline.get(got.landing)) aliases.set(got.landing, own);
  }
  const entries = [];
  const drifts = [];
  for (const { url, story, got } of reads) {
    const live = liveFor(url, got.landing, baseline, aliases);
    const problems = [];
    if (got.status !== 200) problems.push(`status: ${got.status}`);
    if (got.hops.length > 1) problems.push(`redirects: ${got.hops.length} hops`);
    problems.push(...contentDrift(live, got).filter((line) => !HELD[url]?.[line.split(':')[0]]));
    if (got.status === 200 && got.h1Count !== 1) problems.push(`h1 count: ${got.h1Count}`);
    if (problems.length) drifts.push({ url, story, problems });
    entries.push(fixtureEntry(url, story, live, got));
    process.stdout.write(`${problems.length ? 'DRIFT' : 'ok   '} ${story} ${url}${got.landing !== pathOnly(url) ? ` → ${got.landing}` : ''}  h1="${got.h1}"\n`);
  }
  for (const { url, story, problems } of drifts) process.stdout.write(`\n${story} ${url}\n  ${problems.join('\n  ')}\n`);
  process.stdout.write(`\n${entries.length} pages read; ${drifts.length} differ from live outside HELD\n`);
  if (o.write) {
    const doc = {
      about: 'Epic E6 parity fixture (story 6.1 step 0): what search engines and link previews read on the content pages (6.1 About, FAQ, Contact, legal; 6.2 blog hub, categories, posts, authors; 6.3 jobs and events), each read as a visitor reaches it (redirects followed). Title, description and h1 are live koott.in values (e2e/seo/baseline.json) where live has them; canonical is the landing path; og, twitter, ldTypes, faqCount and ldPhones are the render at capture time. Written by e2e/seo/capture-content-parity.mjs --write; read by e2e/journeys/content-pages.journey.mjs.',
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
