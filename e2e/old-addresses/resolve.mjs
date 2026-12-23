/**
 * Story U1 ("Every old address still answers", user rule 18 Dec): where an address
 * lands on this tree, worked out statically, as Next would answer it.
 *
 *   loadRedirects(root)       next.config.mjs's redirects after Next's own loader
 *                             (load-custom-routes: validation, the built-in
 *                             trailing-slash rule), in a child Node process
 *   createResolver({ root, redirects, servedSlugs })
 *     .redirectOf(address, headers)   the first rule that matches, as Next's router matches
 *                             it (path-match with the /_next restriction, `has`
 *                             through matchHas, the Location through
 *                             prepareDestination): { status, location, rule } or null
 *     .routeOf(address)       the src/app page or route file it lands on
 *     .answerOf(address)      the redirect chain (at most 5 hops) and where it lands
 *
 * Used by src/__tests__/oldAddresses.test.js (the static half of the guard). The
 * runtime half, on a production build, is old-addresses.guard.mjs beside this file.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match.js';
import { modifyRouteRegex } from 'next/dist/lib/redirect-status.js';
import { matchHas, prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination.js';

// ---- the redirect table, as Next loads and matches it ------------------------

/** next.config.mjs's redirects after Next's loader (a build's phase, a test API URL, more settings in `env`). */
export function loadRedirects(root, env = {}) {
  const code = `
    const m = await import('./next.config.mjs');
    const cfg = m.default('phase-production-build');
    const mod = await import('next/dist/lib/load-custom-routes.js');
    const load = mod.default.default;
    const r = await load({ ...cfg, basePath: '', trailingSlash: false, i18n: null, experimental: {} });
    process.stdout.write(JSON.stringify(r.redirects));`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], {
    cwd: root,
    env: { PATH: process.env.PATH, NEXT_PUBLIC_API_URL: 'https://api.koott.test/api', ...env },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

/**
 * @param {{ root: string, redirects: object[], servedSlugs: Iterable<string> }} o
 *   servedSlugs: the top-level slugs app/[conditionSlug] serves (its
 *   generateStaticParams; dynamicParams is false)
 */
export function createResolver({ root, redirects, servedSlugs }) {
const ROOT = root;
const REDIRECTS = redirects.map((r) => ({
  ...r,
  match: getPathMatch(r.source, {
    strict: true,
    removeUnnamedParams: true,
    regexModifier: (regex) => (r.internal ? regex : modifyRouteRegex(regex, ['/_next'])),
  }),
}));

/** The rules written in next.config.mjs (not Next's own trailing-slash rule). */
const OWN = REDIRECTS.filter((r) => !r.internal);

/**
 * What the redirect table answers for an address (path + query, percent-encoded as
 * a browser sends it): { status, location, rule } for the first rule that matches,
 * or null when none does and the address goes on to the app's routes. `headers` holds the Host,
 * for a build that serves two addresses (story 8.1); a Location on another name is whole.
 */
function redirectOf(address, headers = {}) {
  const url = new URL(address, 'http://app.invalid');
  const query = Object.fromEntries(url.searchParams);
  const req = { headers, cookies: {} };
  for (const rule of REDIRECTS) {
    let params = rule.match(url.pathname);
    if (params && (rule.has || rule.missing)) {
      const extra = matchHas(req, query, rule.has, rule.missing);
      params = extra ? { ...params, ...extra } : false;
    }
    if (!params) continue;
    const { parsedDestination } = prepareDestination({
      appendParamsToQuery: false, destination: rule.destination, params, query,
    });
    const search = new URLSearchParams(parsedDestination.query).toString();
    const to = parsedDestination.protocol
      ? `${parsedDestination.protocol}//${parsedDestination.hostname}${parsedDestination.port ? `:${parsedDestination.port}` : ''}` : '';
    return {
      status: rule.statusCode || (rule.permanent ? 308 : 307),
      location: `${to}${parsedDestination.pathname}${search ? `?${search}` : ''}${parsedDestination.hash || ''}`,
      rule: rule.source,
    };
  }
  return null;
}

// ---- the app's routes ----------------------------------------------------------

/** Next's own files at the top of src/app, and the address each one answers. */
const METADATA_FILES = { 'sitemap.js': 'sitemap.xml', 'robots.js': 'robots.txt' };

/** Every page.* and route.* under src/app, as segment lists (route groups dropped), and those. */
const ROUTES = (() => {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== '__tests__') walk(p);
      } else if (/^(page|route)\.(js|jsx|ts|tsx)$/.test(e.name)) {
        const rel = path.relative(path.join(ROOT, 'src/app'), path.dirname(p)).split(path.sep).filter(Boolean);
        out.push({ file: path.relative(ROOT, p), segments: rel.filter((s) => !/^\(.*\)$/.test(s)) });
      }
    }
  };
  walk(path.join(ROOT, 'src/app'));
  for (const [name, address] of Object.entries(METADATA_FILES)) {
    if (fs.existsSync(path.join(ROOT, 'src/app', name))) out.push({ file: `src/app/${name}`, segments: [address] });
  }
  return out;
})();

const KIND = (seg) => {
  if (/^\[\[\.\.\..+\]\]$/.test(seg)) return 3; // optional catch-all
  if (/^\[\.\.\..+\]$/.test(seg)) return 2; // catch-all
  if (/^\[.+\]$/.test(seg)) return 1; // dynamic
  return 0; // static
};

/** Every file under public/, by the address Next serves it at. */
const PUBLIC_FILES = new Set((fs.existsSync(path.join(ROOT, 'public')) ? fs.readdirSync(path.join(ROOT, 'public'), { recursive: true, withFileTypes: true }) : [])
  .filter((e) => e.isFile())
  .map((e) => path.relative(path.join(ROOT, 'public'), path.join(e.parentPath, e.name)).split(path.sep).join('/')));

function matchRoute(route, parts) {
  const segs = route.segments;
  for (let i = 0; i < segs.length; i += 1) {
    const kind = KIND(segs[i]);
    if (kind >= 2) return kind === 3 || parts.length > i;
    if (i >= parts.length) return false;
    if (kind === 0 && segs[i] !== parts[i]) return false;
  }
  return segs.length === parts.length;
}

/** The order Next picks among matching routes: segment by segment, static before dynamic before catch-all. */
const rank = (route) => route.segments.map(KIND);
const before = (a, b) => {
  const ra = rank(a);
  const rb = rank(b);
  for (let i = 0; i < Math.max(ra.length, rb.length); i += 1) {
    const x = ra[i] ?? -1;
    const y = rb[i] ?? -1;
    if (x !== y) return x - y;
  }
  return 0;
};

const SERVED_SLUGS = new Set(servedSlugs);

/**
 * Where a path (no redirect) lands: { kind, file } with kind
 *   'page'     a static page or route file, or a file under public/,
 *   'data'     a dynamic page that answers when the backend has the record
 *              (proven at runtime by the guard),
 *   'missing'  no file, a portal's not-found catch-all, or a top-level slug
 *              that is no condition or ported page (dynamicParams false).
 */
function routeOf(address) {
  const { pathname } = new URL(address, 'http://app.invalid');
  const parts = pathname.split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  if (PUBLIC_FILES.has(parts.join('/'))) return { kind: 'page', file: `public/${parts.join('/')}` };
  const hits = ROUTES.filter((r) => matchRoute(r, parts)).sort(before);
  const route = hits[0];
  if (!route) return { kind: 'missing', file: null };
  const kinds = route.segments.map(KIND);
  if (kinds.some((k) => k >= 2) && /unknownAddress/.test(route.file)) return { kind: 'missing', file: route.file };
  if (route.segments.length === 1 && route.segments[0] === '[conditionSlug]') {
    return { kind: SERVED_SLUGS.has(parts[0]) ? 'page' : 'missing', file: route.file };
  }
  return { kind: kinds.some((k) => k > 0) ? 'data' : 'page', file: route.file };
}

/** An address's whole answer: the redirect chain (at most 5 hops) and where it lands. */
function answerOf(address) {
  const hops = [];
  let at = address;
  for (let i = 0; i < 5; i += 1) {
    const r = redirectOf(at);
    if (!r) break;
    hops.push(r);
    at = r.location;
  }
  return { hops, lands: at, route: routeOf(at) };
}

return { OWN, ROUTES, redirectOf, routeOf, answerOf };
}
