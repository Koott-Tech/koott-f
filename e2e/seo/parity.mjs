// The service-page parity record (story 7.1): what a search engine or a link
// preview reads on each of the 66 pages app/[conditionSlug] serves, plus
// /assessments and /better-parenting beside them. The capture
// (capture-service-parity.mjs) writes it to fixtures/service-pages-parity.json;
// the service-pages journey holds every page to it with JavaScript off.
//
// Pure functions, no I/O, so Jest can test them
// (src/lib/__tests__/seoParity.test.js).

import { extractSeo, tidy } from './extract.mjs';

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null;
};

/** Every <meta property|name="prefix:*"> as { key: content }, first one of a key kept. */
function metaGroup(html, prefix) {
  const out = {};
  for (const m of String(html).matchAll(/<meta\b[^>]*>/gi)) {
    const key = attr(m[0], 'property') || attr(m[0], 'name');
    if (!key || !key.toLowerCase().startsWith(`${prefix}:`)) continue;
    const k = key.slice(prefix.length + 1).toLowerCase();
    if (!(k in out)) out[k] = tidy(attr(m[0], 'content') ?? '');
  }
  return out;
}

/** The JSON-LD blocks of a page, parsed; a block that does not parse is skipped. */
function ldBlocks(html) {
  const out = [];
  for (const m of String(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if ((attr(`<x ${m[1]}>`, 'type') || '').toLowerCase() !== 'application/ld+json') continue;
    try { out.push(JSON.parse(m[2])); } catch { /* counted by extractSeo */ }
  }
  return out;
}

/** Walks every object in a JSON-LD value (arrays, @graph, nested values). */
function walk(value, visit) {
  if (Array.isArray(value)) { value.forEach((v) => walk(v, visit)); return; }
  if (!value || typeof value !== 'object') return;
  visit(value);
  Object.values(value).forEach((v) => walk(v, visit));
}

/** How many questions the page's FAQPage structured data carries (0 when none). */
export function faqCount(blocks) {
  let n = 0;
  walk(blocks, (o) => {
    const t = [].concat(o['@type'] || []);
    if (t.includes('FAQPage')) n += [].concat(o.mainEntity || []).length;
  });
  return n;
}

/** Every telephone in the structured data, in document order (the three numbers stay as they are). */
export function ldPhones(blocks) {
  const out = [];
  walk(blocks, (o) => { if (typeof o.telephone === 'string') out.push(o.telephone); });
  return out;
}

/** Canonical as a path: the origin differs by environment. */
export function canonicalPath(href) {
  if (!href) return null;
  try {
    const p = new URL(href, 'http://x.invalid').pathname.replace(/\/+$/, '');
    return p || '/';
  } catch { return null; }
}

/** Keeps a social value comparable across environments: an absolute URL on this origin → its path. */
function portable(v) {
  if (typeof v !== 'string') return v;
  try {
    const u = new URL(v);
    if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname) || /(^|\.)koott\.in$/.test(u.hostname)) return `${u.pathname}${u.search}`;
  } catch { /* not a URL */ }
  return v;
}

/** The parity record of one page's server HTML. */
export function extractParity(html) {
  const seo = extractSeo(html);
  const blocks = ldBlocks(html);
  const og = metaGroup(html, 'og');
  const twitter = metaGroup(html, 'twitter');
  for (const k of Object.keys(og)) og[k] = portable(og[k]);
  for (const k of Object.keys(twitter)) twitter[k] = portable(twitter[k]);
  return {
    title: seo.title,
    description: seo.description,
    canonical: canonicalPath(seo.canonical),
    h1Count: seo.h1Count,
    h1: seo.h1[0] ?? null,
    og,
    twitter,
    ldTypes: seo.ldTypes,
    ldErrors: seo.ldErrors,
    faqCount: faqCount(blocks),
    ldPhones: ldPhones(blocks),
  };
}

/**
 * A fixture entry with the Wix address of each share picture we have a copy of as our copy's path
 * (story 8.3): live's record stays as it was read, and the page must name the copy.
 * @param {object} want  the fixture entry
 * @param {Record<string, { path: string }>} pictures  src/data/ownPictures.json
 */
export function withOwnPictures(want, pictures) {
  const own = (group) => {
    const name = group?.image?.match(/^https:\/\/static\.wixstatic\.com\/media\/([^/?#]+)$/)?.[1].replace(/%7E/gi, '~');
    return pictures[name] ? { ...group, image: pictures[name].path } : group;
  };
  return { ...want, og: own(want.og), twitter: own(want.twitter) };
}

const norm = (s) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim());
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Where a page's record differs from what the fixture holds. Empty when it matches.
 * @param {object} want  the fixture entry
 * @param {object} got   extractParity() of the page
 * @returns {string[]}
 */
export function parityDiffs(want, got) {
  const out = [];
  for (const k of ['title', 'description', 'canonical', 'h1']) {
    if (norm(want[k]) !== norm(got[k])) out.push(`${k}: "${got[k]}"; fixture "${want[k]}"`);
  }
  if (got.h1Count !== 1) out.push(`h1: ${got.h1Count} h1 elements; exactly one`);
  if (got.ldErrors) out.push(`structured data: ${got.ldErrors} block(s) do not parse`);
  for (const k of ['og', 'twitter', 'ldTypes', 'faqCount', 'ldPhones']) {
    if (!same(want[k], got[k])) out.push(`${k}: ${JSON.stringify(got[k])}; fixture ${JSON.stringify(want[k])}`);
  }
  return out;
}

/**
 * Where today's render differs from live (e2e/seo/baseline.json): title,
 * description, canonical path, and the h1 text (one of live's h1s). Fields live
 * has no record of (og, twitter, FAQ count, phones) are not compared.
 * @param {object|null} live  the baseline entry, or null when live has none
 * @param {object} got        extractParity() of the page
 * @returns {string[]}
 */
export function liveDrift(live, got) {
  if (!live) return [];
  const out = [];
  if (norm(live.title) !== norm(got.title)) out.push(`title: "${got.title}"; live "${live.title}"`);
  if (norm(live.description) !== norm(got.description)) out.push(`description: "${got.description}"; live "${live.description}"`);
  const liveCanon = canonicalPath(live.canonical);
  if (liveCanon && liveCanon !== got.canonical) out.push(`canonical: ${got.canonical}; live ${liveCanon}`);
  const liveH1 = (live.h1 || []).map(norm);
  if (liveH1.length && !liveH1.includes(norm(got.h1))) out.push(`h1: "${got.h1}"; live ${JSON.stringify(live.h1)}`);
  return out;
}
