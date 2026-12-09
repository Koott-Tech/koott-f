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
//     baseline (two live URLs consolidated, e.g. /workshops → /event-list: the
//     visitor lands on /event-list, and /event-list must look as it does live);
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
 * @returns {{ url, kind, ok, outcome: 'pass'|'fail'|'missing data'|'exception', problems: {field, message}[], notes: string[], against: string }}
 */
export function compareUrl(live, local, { baseline = new Map(), allowedTitles = {}, exceptions = {} } = {}) {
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
  const landingLive = chain.length && baseline.get(landing);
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
    ok: outcome === 'pass' || outcome === 'exception',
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

/** Old name-slug URL → the stored slug it must move to with one 308, then 200. */
export const REDIRECT_ROUTES = { '/service-page/irene-cherian': '/service-page/irene-mariam' };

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

/** Pass / fail / missing data / exception counts per kind, and the run's exit code. */
export function summarise(results) {
  const byKind = {};
  for (const r of results) {
    const k = (byKind[r.kind] ||= { total: 0, pass: 0, fail: 0, 'missing data': 0, exception: 0 });
    k.total += 1;
    k[r.outcome] += 1;
  }
  const failing = results.filter((r) => !r.ok);
  return { byKind, failing: failing.length, exitCode: failing.length ? 1 : 0 };
}

/** One line per URL: "PASS /x", "FAIL /x  title: …; h1: …". */
export function formatResult(r) {
  const tag = { pass: 'PASS', fail: 'FAIL', 'missing data': 'FAIL (missing data)', exception: 'EXCEPTION' }[r.outcome];
  const vs = r.against !== r.url ? ` [held to ${r.against}]` : '';
  const why = r.problems.map((p) => `${p.field}: ${p.message}`).join('; ');
  const notes = r.notes.length ? `  (${r.notes.join('; ')})` : '';
  return `${tag.padEnd(19)} ${r.kind.padEnd(9)} ${r.url}${vs}${why ? `  ${why}` : ''}${notes}`;
}
