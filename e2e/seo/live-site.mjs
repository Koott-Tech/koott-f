// Reads the live koott.in as a visitor (stories 15.1 and 8.2): which addresses it has, and
// what each one says to a search engine. Used by live-check.mjs; nothing here writes a file
// except the raw answers a run is asked to keep.
//
// Where addresses come from: the live sitemap, the saved list (live-urls.json), the
// old-address list (../old-addresses/addresses.json), hidden-pages.json, the links on every
// page that is read, Wix's own list of the site's pages (in the data of every page: it also
// names pages nothing links to), and the numbered pages of the blog, its categories and tags,
// worked out from the number of posts (koott.in's own list pages link to none of them).
// Some pages show a few therapists picked anew at each visit, so a
// therapist's booking page (/booking-calendar/<slug>) is asked for each therapist, linked that
// time or not. An address is its path: percent-encoded and decoded forms, a slash
// at the end, a query or a #part make no second one. Each is asked once.
//
// GET only, a generic user agent, at most 4 reads at a time for the whole run (the sitemap's
// too), with a pause after each. A refusal (401, 403, 408, 425, 429, 5xx, a Cloudflare
// challenge, no answer, half a page) is tried again after a wait, then counted as unreadable.
// The run stops with an error, never a short list, when any part of the sitemap cannot be
// read or when more than 1 in 100 addresses cannot. The result is sorted and carries no run
// time, so an unchanged site gives the same result.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { attr, decodeEntities, extractSeo } from './extract.mjs';

export const LIVE = 'https://www.koott.in';
export const AT_ONCE = 4;
/** More than this share of unreadable addresses stops the run. */
export const MAX_UNREADABLE = 0.01;
const UA = 'Mozilla/5.0 (compatible; seo-baseline/1.0)';
const MAX_HOPS = 5;
/** Far above the site's size (about 800): a site that keeps making addresses stops the run. */
const MAX_ADDRESSES = 5000;

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// ---- addresses --------------------------------------------------------------------

/** An address as one key: its path, decoded, with no slash at the end. */
export function addressKey(url, base = LIVE) {
  const { pathname } = new URL(url, base);
  let p = pathname;
  try { p = decodeURIComponent(pathname); } catch { /* not valid UTF-8: kept as sent */ }
  return p.normalize('NFC').replace(/\/+$/, '') || '/';
}

/** The form a new address is written and asked in: percent-encoded, as Wix's own job links are. */
const encoded = (key) => key.split('/').map(encodeURIComponent).join('/');

export function kindOf(key) {
  if (/^\/post\/[^/]+$/.test(key)) return 'post';
  if (/^\/service-page\/[^/]+$/.test(key)) return 'therapist';
  if (/^\/blog\/categories\/[^/]+$/.test(key)) return 'category';
  if (/^\/members-area\/[^/]+\/profile$/.test(key)) return 'member';
  if (/^\/event-details\/[^/]+$/.test(key)) return 'event';
  if (/^\/jobs\/[^/]+$/.test(key)) return 'job';
  return 'page';
}

/**
 * Addresses that are not pages, by rule. They are left out when only a link or the
 * old-address list names them; an address in the sitemap, the saved list or
 * hidden-pages.json is always read.
 */
export const NOT_PAGES = [
  ['files and pictures', /\.(pdf|jpe?g|png|webp|gif|svg|avif|ico|mp4|webm|mp3|css|js|json|xml|txt|zip|docx?|xlsx?|pptx?|ics|vcf|woff2?)$/i],
  ['Wix and site services', /^\/(_[a-z]|api\/)/i],
  ['cart and checkout', /^\/(cart|cart-page|checkout|ecom)(\/|$)/i],
  ['account pages', /^\/(account|login|signup)(\/|$)/i],
];
const FILES = NOT_PAGES[0][0];
/** Files kept on koott.in itself: a PDF under /_files, the feed. They must keep working too. */
const isFile = (key) => NOT_PAGES[0][1].test(key) || key.startsWith('/_files/');
const ruleFor = (key) => NOT_PAGES.find(([, re]) => re.test(key))?.[0] || null;

/**
 * Wix answers 200 with this page where a page was switched off: 67 of its own list on 23
 * December. It says there is no page, so it is not one.
 */
export const isNotFoundPage = (page) => page.status === 200 && /^404\b/.test(page.title || '');

/** The page links in a page's HTML, and its feed, as URLs on this site (its bare domain counts as it). */
export function linksOf(html, at, origin = LIVE) {
  const here = new URL(origin);
  const hosts = new Set([here.host, here.host.replace(/^www\./, '')]);
  const body = String(html).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, '');
  const out = new Set();
  for (const [tag] of body.matchAll(/<(?:a|area|link)\s(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    if (/^<link/i.test(tag) && !/^application\/(rss|atom)\+xml$/i.test(attr(tag, 'type') || '')) continue;
    const href = decodeEntities(attr(tag, 'href'));
    if (!href) continue;
    let u;
    try { u = new URL(href.trim(), at); } catch { continue; }
    if (/^https?:$/.test(u.protocol) && hosts.has(u.host)) out.add(u.pathname);
  }
  return [...out];
}

/** The pages Wix says the site has: its routes, and the address each page has for search engines. */
export function wixPagesOf(html) {
  const names = [...html.matchAll(/"\.\\?\/([^"\\/]+)":\{"type"/g), ...html.matchAll(/"pageUriSEO":"([^"\\/]+)"/g)].map((m) => m[1]);
  return [...new Set(names)].map((n) => `/${n}`);
}

const POSTS_A_BLOG_PAGE = 20;
/** Pages 2 and on of each category and tag a page's data names, with its number of posts. */
export function numberedPagesOf(html) {
  const size = Number(html.match(/--pagination-category-pageSize:\s*(\d+)/)?.[1]);
  if (!size) return [];
  const data = html.replace(/\\"/g, '"').replace(/\\\//g, '/');
  const out = new Set();
  for (const [, posts, at] of data.matchAll(/"postCount":(\d+),"url":\{"base":"[^"]*","path":"(\/blog\/(?:categories|tags)\/[^"/]+)"/g)) {
    for (let n = 2; n <= Math.ceil(posts / size); n += 1) out.add(`${at}/page/${n}`);
  }
  return [...out];
}

// ---- reading ----------------------------------------------------------------------

const refused = (status) => [401, 403, 408, 425, 429].includes(status) || status >= 500;

/**
 * Cloudflare answers bots with a challenge; a page cut short lacks its last tag; and Wix now and
 * then answers 200 with the page's shell, no title and no words (4 of 857 on 23 December, whole
 * again a minute later). An empty answer, or one that does not say what it is, is no better.
 * None of them says what the page is.
 */
function whyUnreadable(res, body) {
  if (res.headers.get('cf-mitigated') === 'challenge') return `challenge ${res.status}`;
  if (refused(res.status)) return `HTTP ${res.status}`;
  const type = res.headers.get('content-type') || '';
  if (res.status === 200 && !body.trim()) return 'an empty answer';
  if (res.status === 200 && !type) return 'an answer of no named type';
  if (res.status === 200 && /html/.test(type) && !(/<\/html\s*>/i.test(body) && /<title[^>]*>[^<]/i.test(body))) return 'half a page';
  return null;
}

/**
 * @param {object} o
 * @param {string} [o.origin]
 * @param {number} [o.attempts]  tries per address
 * @param {number} [o.waitMs]    the first wait after a refusal; it doubles each time
 * @param {number} [o.pauseMs]   the pause after each read
 * @param {string|null} [o.rawDir]  keep each answer here, and take one already kept instead of asking again
 */
export function createReader({ origin = LIVE, attempts = 5, waitMs = 2000, pauseMs = 300, rawDir = null } = {}) {
  let free = AT_ONCE;
  const waiting = [];
  const count = { asked: 0, kept: 0 };
  const take = () => (free > 0 ? (free -= 1, Promise.resolve()) : new Promise((r) => { waiting.push(r); }));
  const give = () => { const next = waiting.shift(); if (next) next(); else free += 1; };

  async function ask(url) {
    let last;
    for (let i = 0; i < attempts; i += 1) {
      let wait = waitMs * 2 ** i;
      try {
        count.asked += 1;
        const res = await fetch(url, {
          headers: { 'user-agent': UA, accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' },
          redirect: 'manual', signal: AbortSignal.timeout(60_000),
        });
        const body = await res.text();
        last = whyUnreadable(res, body);
        if (!last) {
          return { status: res.status, location: res.headers.get('location'), type: res.headers.get('content-type') || '', body };
        }
        wait = Math.max(wait, Math.min(Number(res.headers.get('retry-after')) || 0, 120) * 1000);
      } catch (err) {
        last = err.name === 'TimeoutError' ? 'no answer in 60 s' : `no answer (${err.cause?.code || err.message})`;
      }
      if (i < attempts - 1) await sleep(wait);
    }
    throw new Error(last);
  }

  /** One GET, inside the run's 4 places. Throws the reason when it cannot be read. */
  async function get(url) {
    const file = rawDir && path.join(rawDir, `${crypto.createHash('sha1').update(url).digest('hex')}.json.gz`);
    if (file && fs.existsSync(file)) {
      count.kept += 1;
      return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
    }
    await take();
    try {
      const res = await ask(url);
      if (file) {
        fs.mkdirSync(rawDir, { recursive: true });
        fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ url, ...res })));
      }
      await sleep(pauseMs);
      return res;
    } finally { give(); }
  }

  // A page is asked once however many addresses redirect to it; only what is needed is held.
  const pages = new Map();
  function page(url) {
    if (!pages.has(url)) {
      pages.set(url, get(url).then((res) => {
        const html = res.status === 200 && /html/.test(res.type);
        return {
          status: res.status, location: res.location, file: res.status === 200 && !html,
          seo: html ? extractSeo(res.body) : null, links: html ? linksOf(res.body, url, origin) : [],
          listed: html ? wixPagesOf(res.body) : [], numbered: html ? numberedPagesOf(res.body) : [],
        };
      }));
    }
    return pages.get(url);
  }
  return { origin, get, page, count };
}

/**
 * Every address in the live sitemap, and how many each part of it names: a part that empties
 * is a fault nobody would see in the total. Any part that cannot be read is an error.
 * @returns {Promise<{ urls: string[], parts: Record<string, number> }>}
 */
export async function readSitemap(reader) {
  const locs = async (url, tag) => {
    let res;
    try { res = await reader.get(url); } catch (err) { throw new Error(`the sitemap cannot be read: ${url}: ${err.message}`, { cause: err }); }
    if (res.status !== 200 || !new RegExp(`</${tag}>\\s*$`).test(res.body)) throw new Error(`the sitemap cannot be read: ${url}: HTTP ${res.status}, no whole <${tag}>`);
    return [...res.body.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((m) => decodeEntities(m[1].trim()));
  };
  const parts = await locs(`${reader.origin}/sitemap.xml`, 'sitemapindex');
  if (!parts.length) throw new Error('the sitemap cannot be read: its index names no part');
  const all = await Promise.all(parts.map((u) => locs(u, 'urlset')));
  if (!all.flat().length) throw new Error('the sitemap cannot be read: it names no page');
  return { urls: all.flat(), parts: Object.fromEntries(parts.map((u, i) => [addressKey(u, reader.origin), all[i].length]).sort(([a], [b]) => (a < b ? -1 : 1))) };
}

/** One address: its redirects, followed by hand on this site only, and the page it ends on. */
async function readAddress(reader, address) {
  const chain = [];
  let url = `${reader.origin}${address}`;
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    const res = await reader.page(url);
    if (res.status < 300 || res.status >= 400 || !res.location) {
      return {
        status: res.status,
        chain,
        title: res.seo?.title ?? null,
        description: res.seo?.description ?? null,
        canonical: res.seo?.canonical ?? null,
        robots: res.seo?.robots ?? null,
        h1Count: res.seo?.h1Count ?? 0,
        h1: res.seo?.h1 ?? [],
        ldTypes: res.seo?.ldTypes ?? [],
        file: res.file,
        links: chain.length ? [] : res.links, // a moved address's target is read in its own right
        listed: res.listed, numbered: res.numbered,
      };
    }
    const next = new URL(res.location, url);
    const here = next.origin === reader.origin;
    chain.push(`${res.status}->${here ? `${next.pathname}${next.search}` : next.href}`);
    if (!here) return { status: res.status, chain, links: [], leaves: true };
    url = next.href;
  }
  return { status: 0, chain, error: 'too many redirects', links: [] };
}

/**
 * The live site as it is now.
 * @param {ReturnType<typeof createReader>} reader
 * @param {{ saved: string[], old: string[], hidden: string[] }} starts
 * @returns {Promise<{ source: string, sitemap: number, sitemapParts: Record<string, number>, files: string[], leftOut: Record<string, string[]>, pages: object[] }>}
 *   files: what a live page links to on koott.in that is no page, and the sitemap's own parts
 */
export async function readLiveSite(reader, { saved, old, hidden }, { log = () => {} } = {}) {
  const { urls: sitemap, parts: sitemapParts } = await readSitemap(reader);
  const files = new Set(['/sitemap.xml', ...Object.keys(sitemapParts)]);
  const found = new Map(); // key → { url, kind, linkedFrom }
  const leftOut = new Map();
  let queue = [];
  const add = (url, { always = false, keep = false, from = null, listed = false } = {}) => {
    const key = addressKey(url, reader.origin);
    const rule = always ? null : ruleFor(key);
    if (from && isFile(key)) files.add(key);
    if (rule && !found.has(key)) { leftOut.set(key, rule); return; }
    if (!found.has(key)) {
      found.set(key, { key, url: keep ? url : encoded(key), linkedFrom: new Set() });
      leftOut.delete(key);
      queue.push(key);
    }
    if (from && from !== key) found.get(key).linkedFrom.add(from);
    if (listed) found.get(key).listed = true;
  };
  saved.forEach((u) => add(u, { always: true, keep: true }));
  const inSitemap = new Set(sitemap.map((u) => addressKey(u, reader.origin)));
  sitemap.forEach((u) => add(u, { always: true }));
  hidden.forEach((u) => add(u, { always: true }));
  old.forEach((u) => add(u));
  const posts = [...inSitemap].filter((k) => kindOf(k) === 'post').length;
  for (let n = 2; n <= Math.ceil(posts / POSTS_A_BLOG_PAGE); n += 1) add(`/blog/page/${n}`);
  log(`  sitemap ${inSitemap.size}, saved list ${saved.length}, old-address list ${old.length}, hidden pages ${hidden.length}: ${found.size} addresses to start from`);

  const starts = new Set(found.keys());
  let unreadable = 0;
  let done = 0;
  let refusing = false;
  const tooMany = () => unreadable > found.size * MAX_UNREADABLE;
  const stop = () => new Error(`${unreadable} of ${found.size} addresses cannot be read, more than 1 in 100: ${[...found.values()].filter((p) => p.error).map((p) => `${p.url} (${p.error})`).sort().slice(0, 5).join(', ')}`);
  while (queue.length) {
    const round = queue.sort();
    queue = [];
    let next = 0;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      while (next < round.length && !refusing) {
        const page = found.get(round[next]);
        next += 1;
        try {
          const { listed: names, ...answer } = await readAddress(reader, page.url);
          Object.assign(page, answer, { names });
        } catch (err) {
          Object.assign(page, { status: 0, chain: [], error: err.message, links: [] });
        }
        if (page.error) unreadable += 1;
        // A site that refuses us is left alone early, not asked for the rest.
        if (unreadable >= 10 && tooMany()) refusing = true;
        done += 1;
        if (done % 50 === 0) log(`  ${done} of ${found.size} read`);
      }
    }));
    if (refusing) throw stop();
    for (const key of round) {
      const page = found.get(key);
      page.links.forEach((u) => add(u, { from: key }));
      (page.names || []).forEach((u) => add(u, { listed: true }));
      (page.numbered || []).forEach((u) => add(u));
      if (page.status === 200 && kindOf(key) === 'therapist') add(key.replace('/service-page/', '/booking-calendar/'));
      page.chain.filter((c) => /->\//.test(c)).forEach((c) => add(c.replace(/^\d+->/, '')));
    }
    if (found.size > MAX_ADDRESSES) throw new Error(`more than ${MAX_ADDRESSES} addresses: the site keeps making new ones, for example ${queue.slice(0, 3).join(', ')}`);
  }
  if (tooMany()) throw stop();

  // A link that answers with a file is a file, whatever its name.
  for (const [key, page] of found) if (page.file) { found.delete(key); leftOut.set(key, FILES); files.add(key); }
  // A page that moves on, or says its own address is another one, is no post or person of its own.
  const isItself = (p) => !p.chain?.length && (!p.canonical || addressKey(p.canonical, reader.origin) === p.key);
  const byKey = (a, b) => (a < b ? -1 : 1);
  const KEYS = ['url', 'kind', 'inSitemap', 'status', 'chain', 'title', 'description', 'canonical', 'robots', 'h1Count', 'h1', 'ldTypes', 'leaves', 'error', 'listed', 'linkedFrom'];
  const pages = [...found.values()].sort((a, b) => byKey(a.key, b.key)).map((p) => {
    const row = {
      ...p, listed: starts.has(p.key) ? undefined : p.listed, kind: isItself(p) ? kindOf(p.key) : 'page', inSitemap: inSitemap.has(p.key),
      // Only where a link is how it was found: the links to a known page change with each visit.
      linkedFrom: starts.has(p.key) || /^\/booking-calendar\//.test(p.key) ? [] : [...p.linkedFrom].sort().slice(0, 3).map((k) => found.get(k).url),
    };
    return Object.fromEntries(KEYS.filter((k) => row[k] !== undefined).map((k) => [k, row[k]]));
  });
  return {
    source: reader.origin,
    sitemap: inSitemap.size,
    sitemapParts,
    files: [...files].sort(),
    leftOut: Object.fromEntries(NOT_PAGES.map(([rule]) => [rule, [...leftOut].filter(([, r]) => r === rule).map(([k]) => k).sort()])),
    pages,
  };
}
