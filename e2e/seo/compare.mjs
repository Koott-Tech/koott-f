// The INV-5 comparison: one URL as a build serves it, against the live baseline
// (story 15.1, req 2). Pure functions, no I/O, so Jest can test every rule
// (src/lib/__tests__/seoCheck.test.js).
//
// A URL fails on:
//   status        the final answer after redirects is not 200
//   redirects     more than one redirect hop
//   temporary     any 302 or 307 hop
//   title         differs from live (an EX-8 fix in ALLOWED_TITLES is accepted)
//   description   differs from live
//   canonical     not the URL's own (compared as a path: the origin differs by
//                 environment, www.koott.in live and localhost or the demo here)
//   h1            zero or several
//   structured data  a @type the live page has is missing
//   brand         a title that names Koott twice (EX-8), unless live does
// A description where live has none is reported as added, not a failure.
// `noindex` is reported as expected (dev and demo keep it, R7), never a failure.
//
// Post, category, member, event and job URLs are labelled "missing data" when
// they answer 404, or answer with only title, description, h1 or structured
// data off: that is what the content backup (story 15.2) supplies. They still
// fail. A redirect or canonical problem on them is a plain failure.
//
// A URL that moved (one 308 or 301 hop): the page it lands on must be that
// page's own, so its canonical is the landing URL's path. Its title,
// description, h1 and structured data are compared with
//   - the landing URL's live entry, when the landing URL is itself in the
//     baseline, or stands for one there (LANDING_ALIASES: /events is live's
//     /event-list since story 6.3; /workshops and /event-list → /events, and
//     /events must look as /event-list does live);
//   - otherwise the URL's own live entry (the same content under a new path,
//     e.g. /post/<slug> → /blog/<slug>: the post keeps its live metadata).

export const CONTENT_KINDS = ['post', 'category', 'member', 'event', 'job'];

const TEMPORARY = new Set([302, 307]);
const PERMANENT = new Set([301, 308]);

const norm = (s) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim());

/** "/a/b/" and "https://x/a/b?q" → "/a/b"; null stays null. */
export function pathOnly(url) {
  if (url == null || url === '') return null;
  try {
    const u = new URL(url, 'http://x.invalid');
    let p = u.pathname;
    try { p = decodeURIComponent(p); } catch { /* keep encoded */ }
    p = p.replace(/\/+$/, '');
    return p || '/';
  } catch {
    return null;
  }
}

/** How many times a title names the brand ("Koott", "koott.in"; not "Koottukaari"). */
export const brandCount = (title) => (String(title || '').match(/\bkoott\b/gi) || []).length;

/** Fields the content backup carries (story 15.2): a content page wrong only here lacks its data. */
const DATA_FIELDS = new Set(['status', 'title', 'description', 'h1', 'structured data']);

/** Is noindex in a robots value ("noindex, nofollow" or the X-Robots-Tag header)? */
export const isNoindex = (robots) => /\bnoindex\b/i.test(String(robots || ''));

/**
 * @param {object} live     the baseline entry for this URL
 * @param {object} local    { status, chain: [{status, to}], title, description, canonical, robots, h1Count, ldTypes }
 * @param {object} ctx
 * @param {Map<string, object>} ctx.baseline   every baseline entry by URL (to find a landing URL's live entry)
 * @param {Record<string, {title: string, reason: string}>} [ctx.allowedTitles]
 * @param {Record<string, {reason: string, owner: string}>} [ctx.exceptions]
 * @param {Record<string, string>} [ctx.landingAliases]  landing path → the live URL it stands for (expectations.mjs LANDING_ALIASES)
 * @param {string[]} [ctx.needs0041]  URLs that can only answer once production has
 *   koott-b 0041's data (the no-0041 run: Neeraja, Renima); a 404 there is reported
 *   as "needs production data (0041)", not a failure and not a pass
 * @returns {{ url, kind, ok, outcome: 'pass'|'fail'|'missing data'|'exception'|'needs 0041', problems: {field, message}[], notes: string[], against: string }}
 */
export function compareUrl(live, local, { baseline = new Map(), allowedTitles = {}, exceptions = {}, needs0041 = [], landingAliases = {} } = {}) {
  const problems = [];
  const notes = [];
  const fail = (field, message) => problems.push({ field, message });
  const chain = local.chain || [];

  // Redirects.
  if (chain.length > 1) fail('redirects', `${chain.length} hops (${chain.map((h) => `${h.status}->${h.to}`).join(', ')}); one at most`);
  for (const h of chain) {
    if (TEMPORARY.has(h.status)) fail('temporary redirect', `${h.status} to ${h.to}; a moved URL answers 308`);
    else if (!PERMANENT.has(h.status)) fail('redirects', `unexpected ${h.status} hop to ${h.to}`);
  }

  // Which live entry the landing page is held to.
  const landing = chain.length ? pathOnly(chain[chain.length - 1].to) : pathOnly(live.url);
  const landingLive = chain.length && (baseline.get(landing) || baseline.get(landingAliases[landing]));
  const expected = landingLive || live;
  const against = expected === live ? live.url : expected.url;

  if (local.status !== 200) {
    fail('status', `${local.status || 'no answer'} after redirects; live answers ${live.status}`);
  } else {
    // Title.
    const want = norm(expected.title);
    const got = norm(local.title);
    const allowed = allowedTitles[landing] || allowedTitles[live.url];
    if (got !== want) {
      if (allowed && norm(allowed.title) === got) notes.push(`title: allowed improvement (${allowed.reason}); live "${want}"`);
      else fail('title', `"${got}"; live "${want}"`);
    }
    // Brand once (EX-8): a title that names Koott twice fails, unless live has it so.
    if (brandCount(got) > 1 && got !== want) fail('title', `"${got}" names Koott ${brandCount(got)} times; once`);
    // Description. One where live has none is an addition, not a loss (R1).
    const wantDesc = norm(expected.description);
    const gotDesc = norm(local.description);
    if (gotDesc !== wantDesc) {
      if (!wantDesc && gotDesc) notes.push('description: added (live has none)');
      else fail('description', `"${gotDesc}"; live "${wantDesc}"`);
    }
    // Canonical: the landing URL's own path.
    const canon = pathOnly(local.canonical);
    if (canon !== landing) fail('canonical', `${local.canonical == null ? 'none' : `"${local.canonical}"`}; its own is ${landing}`);
    // h1.
    if (local.h1Count !== 1) fail('h1', `${local.h1Count} h1 elements; exactly one`);
    // Structured data.
    const have = new Set(local.ldTypes || []);
    const missing = (expected.ldTypes || []).filter((t) => !have.has(t));
    if (missing.length) fail('structured data', `missing ${missing.join(', ')} (live has ${(expected.ldTypes || []).join(', ')})`);
    if (local.ldErrors) fail('structured data', `${local.ldErrors} JSON-LD block(s) do not parse`);
  }

  if (isNoindex(local.robots)) notes.push('noindex: expected in dev and demo');

  let outcome = problems.length ? 'fail' : 'pass';
  const exception = exceptions[live.url];
  if (outcome === 'fail' && exception) outcome = 'exception';
  else if (outcome === 'fail' && needs0041.includes(live.url) && local.status === 404 && !chain.length) {
    outcome = 'needs 0041';
    notes.push('needs production data (0041): this person is only found once 0041 and its loader run on production');
  } else if (outcome === 'pass' && needs0041.includes(live.url)) notes.push('expected to need 0041 data, but passes');
  else if (outcome === 'fail' && CONTENT_KINDS.includes(live.kind)
    && (local.status === 404 || (local.status === 200 && problems.every((p) => DATA_FIELDS.has(p.field))))) {
    // A post, category, author, event or job that answers 404, or answers with
    // only content fields off (its title, description, h1 or structured data come
    // from the backup), is waiting for story 15.2. A redirect or canonical
    // problem is the code's, and stays a plain failure.
    outcome = 'missing data';
  }
  if (exception && outcome === 'pass') notes.push(`listed as an exception (${exception.owner}) but passes: remove it`);

  return {
    url: live.url,
    kind: live.kind,
    ok: outcome === 'pass' || outcome === 'exception' || outcome === 'needs 0041',
    outcome,
    problems,
    notes,
    against,
  };
}

/**
 * Routes outside the baseline that must not borrow Home's metadata (req 5):
 * /assessments, /better-parenting, /profile. They pass with their own
 * canonical or none, never Home's, and a title naming Koott once.
 */
export const EXTRA_ROUTES = ['/assessments', '/better-parenting', '/profile'];

export function checkExtraRoute(url, local) {
  const problems = [];
  const notes = [];
  if (local.status !== 200) problems.push({ field: 'status', message: `${local.status || 'no answer'}; 200` });
  if ((local.chain || []).length) problems.push({ field: 'redirects', message: `redirects (${local.chain.map((h) => `${h.status}->${h.to}`).join(', ')})` });
  const canon = pathOnly(local.canonical);
  if (canon === '/' && url !== '/') problems.push({ field: 'canonical', message: `"${local.canonical}" is Home's` });
  else if (canon && canon !== pathOnly(url)) problems.push({ field: 'canonical', message: `"${local.canonical}"; its own is ${url}` });
  else if (!canon) notes.push('no canonical');
  if (brandCount(local.title) !== 1) problems.push({ field: 'title', message: `"${local.title}" names Koott ${brandCount(local.title)} times; once` });
  if (isNoindex(local.robots)) notes.push('noindex: expected in dev and demo');
  const outcome = problems.length ? 'fail' : 'pass';
  return { url, kind: 'route', ok: !problems.length, outcome, problems, notes, against: url };
}

/**
 * URLs that must answer a real 404, not a 200 "not found" page (a soft 404 that
 * search engines may keep): an unknown therapist slug.
 */
export const NOT_FOUND_ROUTES = ['/service-page/zzz-nobody-here', '/service-page/aswathy-balan'];

/**
 * Old name-slug URL → the live slug it must move to with one 308, then 200: by
 * the stored slug (0041), or without 0041 by the TEMPORARY map (lib/therapistSlug).
 */
export const REDIRECT_ROUTES = {
  '/service-page/irene-cherian': '/service-page/irene-mariam',
  '/service-page/liana-sameer': '/service-page/fathima-liana',
  '/service-page/dr-gayathri-v': '/service-page/dr-gayathri-vijayalakshmi',
  '/service-page/dr-sangeetha-o-s': '/service-page/dr-sangeetha-o-s-1',
  '/service-page/shuhaima-hanna-katti': '/service-page/shuhaima-katti',
  '/service-page/swathi-to': '/service-page/swathi-t-o',
};

export function checkRedirectRoute(url, local) {
  const want = REDIRECT_ROUTES[url];
  const problems = [];
  const chain = local.chain || [];
  const got = chain.map((h) => `${h.status}->${h.to}`).join(', ') || 'none';
  if (chain.length !== 1 || chain[0].status !== 308 || chain[0].to !== want) problems.push({ field: 'redirects', message: `${got}; one 308->${want}` });
  if (local.status !== 200) problems.push({ field: 'status', message: `${local.status || 'no answer'} at the end; 200` });
  const notes = isNoindex(local.robots) ? ['noindex: expected in dev and demo'] : [];
  return { url, kind: 'route', ok: !problems.length, outcome: problems.length ? 'fail' : 'pass', problems, notes, against: want };
}

export function checkNotFoundRoute(url, local) {
  const problems = [];
  if ((local.chain || []).length) problems.push({ field: 'redirects', message: `redirects (${local.chain.map((h) => `${h.status}->${h.to}`).join(', ')}); a 404 here` });
  else if (local.status !== 404) problems.push({ field: 'status', message: `${local.status || 'no answer'}; an unknown URL answers 404 (soft 404 otherwise)` });
  const notes = isNoindex(local.robots) ? ['noindex: expected in dev and demo'] : [];
  return { url, kind: 'route', ok: !problems.length, outcome: problems.length ? 'fail' : 'pass', problems, notes, against: url };
}

/**
 * No two URLs of the run land on different pages that claim the same canonical
 * (a person with two 200 profiles, each saying it is the one). `pages` is
 * { url, local } for every fetched URL; a redirect lands on its target, so a
 * moved URL shares its target's canonical without counting twice.
 */
export function checkCanonicalsUnique(pages) {
  const byCanon = new Map();
  for (const { url, local } of pages) {
    if (local.status !== 200) continue;
    const canon = pathOnly(local.canonical);
    if (!canon) continue;
    const chain = local.chain || [];
    const landing = chain.length ? pathOnly(chain[chain.length - 1].to) : pathOnly(url);
    if (!byCanon.has(canon)) byCanon.set(canon, new Set());
    byCanon.get(canon).add(landing);
  }
  const problems = [...byCanon].filter(([, set]) => set.size > 1)
    .map(([canon, set]) => ({ field: 'canonical', message: `${[...set].join(', ')} all claim ${canon}` }));
  const notes = [`${byCanon.size} canonicals over ${pages.length} URLs`];
  return { url: '(no shared canonical)', kind: 'assert', ok: !problems.length, outcome: problems.length ? 'fail' : 'pass', problems, notes, against: '(no shared canonical)' };
}

/** The sitemap's /service-page/ URLs are exactly `expected` (paths). */
export function checkSitemapTherapists(sitemapXml, expected) {
  const locs = [...String(sitemapXml || '').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => pathOnly(m[1].trim()));
  const got = new Set(locs.filter((p) => p && p.startsWith('/service-page/')));
  const want = new Set(expected);
  const problems = [];
  const extra = [...got].filter((p) => !want.has(p)).sort();
  const missing = [...want].filter((p) => !got.has(p)).sort();
  if (!locs.length) problems.push({ field: 'sitemap', message: 'no <loc> in /sitemap.xml' });
  if (extra.length) problems.push({ field: 'sitemap', message: `not expected: ${extra.join(', ')}` });
  if (missing.length) problems.push({ field: 'sitemap', message: `missing: ${missing.join(', ')}` });
  return {
    url: '/sitemap.xml (therapists)', kind: 'assert', ok: !problems.length, outcome: problems.length ? 'fail' : 'pass', problems,
    notes: [`${got.size} therapist URLs`], against: '/sitemap.xml',
  };
}

/**
 * Where a live content URL's page is canonical here: posts at /blog/<slug>
 * (koott.in's /post/<slug> 308s there), events at /events/<slug> (from
 * /event-details/<slug>); categories, members-area and jobs keep their path.
 */
export function contentCanonicalPath(url) {
  const p = pathOnly(url);
  if (!p) return null;
  return p.replace(/^\/post\//, '/blog/').replace(/^\/event-details\//, '/events/');
}

/**
 * Story 15.2, R3: /sitemap.xml lists the canonical URL of every live content
 * page (post, category, member, event, job) in the baseline. Others may be
 * listed too (posts and authors newer than the baseline).
 */
export function checkSitemapContent(sitemapXml, entries) {
  const locs = new Set([...String(sitemapXml || '').matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => pathOnly(m[1].trim().replace(/&amp;/g, '&'))));
  const want = [...new Set(entries.filter((e) => CONTENT_KINDS.includes(e.kind)).map((e) => contentCanonicalPath(e.url)))];
  const missing = want.filter((p) => !locs.has(p)).sort();
  const problems = [];
  if (!locs.size) problems.push({ field: 'sitemap', message: 'no <loc> in /sitemap.xml' });
  if (missing.length) problems.push({ field: 'sitemap', message: `missing ${missing.length}: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? ', …' : ''}` });
  return {
    url: '/sitemap.xml (content)', kind: 'assert', ok: !problems.length, outcome: problems.length ? 'fail' : 'pass', problems,
    notes: [`${want.length - missing.length}/${want.length} content URLs`], against: '/sitemap.xml',
  };
}

/** Outcomes that `--allow-missing-data` stops from failing the run (still printed and counted). */
export const DATA_OUTCOMES = ['missing data', 'needs 0041'];

/**
 * Pass / fail / missing data / exception / needs-0041 counts per kind, and the run's exit code.
 * allowMissingData (the check's `--allow-missing-data`, CI until story 15.2): "missing data"
 * and "needs production data (0041)" do not set the exit code; any other failure still does.
 */
export function summarise(results, { allowMissingData = false } = {}) {
  const byKind = {};
  for (const r of results) {
    const k = (byKind[r.kind] ||= { total: 0, pass: 0, fail: 0, 'missing data': 0, exception: 0, 'needs 0041': 0 });
    k.total += 1;
    k[r.outcome] += 1;
  }
  const failing = results.filter((r) => !r.ok);
  const blocking = allowMissingData ? failing.filter((r) => !DATA_OUTCOMES.includes(r.outcome)) : failing;
  return { byKind, failing: failing.length, blocking: blocking.length, exitCode: blocking.length ? 1 : 0 };
}

/** One line per URL: "PASS /x", "FAIL /x  title: …; h1: …". */
export function formatResult(r) {
  const tag = { pass: 'PASS', fail: 'FAIL', 'missing data': 'FAIL (missing data)', exception: 'EXCEPTION', 'needs 0041': 'NEEDS DATA (0041)' }[r.outcome];
  const vs = r.against !== r.url ? ` [held to ${r.against}]` : '';
  const why = r.problems.map((p) => `${p.field}: ${p.message}`).join('; ');
  const notes = r.notes.length ? `  (${r.notes.join('; ')})` : '';
  return `${tag.padEnd(19)} ${r.kind.padEnd(9)} ${r.url}${vs}${why ? `  ${why}` : ''}${notes}`;
}
