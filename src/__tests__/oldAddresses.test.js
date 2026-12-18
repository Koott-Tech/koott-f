/** @jest-environment node */
/**
 * Story U1, "Every old address still answers" (user rule, 18 Dec): every address
 * that worked before keeps working, either served or by ONE permanent (308)
 * redirect to the page with the same intent.
 *
 * This is the static half of the guard. It loads next.config.mjs's redirects
 * through Next's own loader (load-custom-routes: validation and the built-in
 * trailing-slash rule) and matches them as Next's router does (path-match with
 * the /_next restriction, `has` through matchHas, the Location through
 * prepareDestination), then resolves where each address lands among the
 * src/app page and route files. The runtime half, on a production build, is
 * e2e/old-addresses/old-addresses.guard.mjs.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { modifyRouteRegex } from 'next/dist/lib/redirect-status';
import { matchHas, prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination';
import { CONDITION_SLUGS } from '@/data/conditions';
import { STATIC_PAGE_SLUGS } from '@/data/koottStaticPages';

const ROOT = path.resolve(__dirname, '../..');

// ---- the redirect table, as Next loads and matches it ------------------------

/** next.config.mjs's redirects after Next's loader (a build's phase, a test API URL). */
function loadRedirects() {
  const code = `
    const m = await import('./next.config.mjs');
    const cfg = m.default('phase-production-build');
    const mod = await import('next/dist/lib/load-custom-routes.js');
    const load = mod.default.default;
    const r = await load({ ...cfg, basePath: '', trailingSlash: false, i18n: null, experimental: {} });
    process.stdout.write(JSON.stringify(r.redirects));`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, NEXT_PUBLIC_API_URL: 'https://api.koott.test/api' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

const REDIRECTS = loadRedirects().map((r) => ({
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
 * or null when none does and the address goes on to the app's routes.
 */
function redirectOf(address) {
  const url = new URL(address, 'http://app.invalid');
  const query = Object.fromEntries(url.searchParams);
  const req = { headers: {}, cookies: {} };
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
    return {
      status: rule.statusCode || (rule.permanent ? 308 : 307),
      location: `${parsedDestination.pathname}${search ? `?${search}` : ''}${parsedDestination.hash || ''}`,
      rule: rule.source,
    };
  }
  return null;
}

// ---- the app's routes ----------------------------------------------------------

/** Every page.* and route.* under src/app, as segment lists (route groups dropped). */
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
  return out;
})();

const KIND = (seg) => {
  if (/^\[\[\.\.\..+\]\]$/.test(seg)) return 3; // optional catch-all
  if (/^\[\.\.\..+\]$/.test(seg)) return 2; // catch-all
  if (/^\[.+\]$/.test(seg)) return 1; // dynamic
  return 0; // static
};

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

const SERVED_SLUGS = new Set([...CONDITION_SLUGS, ...STATIC_PAGE_SLUGS]);

/**
 * Where a path (no redirect) lands: { kind, file } with kind
 *   'page'     a static page or route file,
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

// ---- the rules story U1 adds --------------------------------------------------

describe('next.config.mjs, as Next loads it', () => {
  test('no temporary redirect is left: every rule is a 308', () => {
    expect(OWN.filter((r) => !r.permanent || r.statusCode).map((r) => r.source)).toEqual([]);
  });
});

describe('each removed page answers one 308 to the page with the same intent (items 1, 3, 4, 5, 7, 10)', () => {
  test.each([
    // item 1: not /payment/success, so nobody sees a false success
    ['/payment/complete', '/profile/sessions'],
    ['/payment/complete?order_id=k1', '/profile/sessions?order_id=k1'],
    // item 3: the Event organizer dashboard is Marketing's
    ['/event-organizer', '/marketing'],
    ['/event-organizer/events', '/marketing/event-registrations'],
    ['/event-organizer/events-cms', '/marketing/events-cms'],
    ['/event-organizer/events-cms/create', '/marketing/events-cms/create'],
    ['/event-organizer/events-cms/ev-42/edit', '/marketing/events-cms/ev-42/edit'],
    // item 4
    ['/admin/wix-discover', '/admin/bookings'],
    ['/admin/wix-therapists', '/admin/therapists'],
    // item 5
    ['/dev/blog-editor-test', '/admin/blogs/new'],
    ['/dev/marketing-preview', '/marketing'],
    // item 7: the server answers it, no move in the browser
    ['/profile/contact', '/profile/profile'],
    // item 10 (user decision 18 Dec): the page builders' list, Assessment pages
    ['/admin/counselling', '/admin/assessments'],
    ['/admin/counselling/create', '/admin/assessments'],
    ['/admin/counselling/edit/cs-7', '/admin/assessments'],
    ['/superadmin/counselling', '/admin/assessments'],
  ])('%s → %s', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map(({ status, location }) => ({ status, location }))).toEqual([{ status: 308, location: to }]);
    expect(route.kind).not.toBe('missing');
  });

  test('/events is the public events page, served (not moved)', () => {
    expect(answerOf('/events')).toMatchObject({ hops: [], route: { kind: 'page', file: 'src/app/events/page.js' } });
  });

  test('/profile/contact keeps its page file (the redirect answers first)', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/app/profile/contact/page.js'))).toBe(true);
  });
});

describe('/counselling/<slug> (item 6)', () => {
  test.each([
    ['/counselling/anxiety-sadness', '/anxiety-treatment'],
    ['/counselling/depression', '/depression-treatment'],
  ])('%s goes straight to %s, a condition page, in one 308', (from, to) => {
    expect(SERVED_SLUGS.has(to.slice(1))).toBe(true);
    expect(CONDITION_SLUGS).toContain(to.slice(1));
    const { hops, route } = answerOf(from);
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, to]]);
    expect(route).toEqual({ kind: 'page', file: 'src/app/[conditionSlug]/page.js' });
  });

  test('a condition slug still goes to its top-level page in one 308', () => {
    const { hops, route } = answerOf('/counselling/ocd-treatment');
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, '/ocd-treatment']]);
    expect(route.kind).toBe('page');
  });
});

describe('the 307s that became 308s (item 8)', () => {
  test.each([
    ['/superadmin', '/admin'],
    ['/superadmin/admin', '/admin'],
    ['/superadmin/admin/doctors', '/admin/therapists'],
    ['/superadmin/admin/today', '/admin'],
    ['/superadmin/admin/timeline', '/admin/users'],
    ['/superadmin/admin/bookings', '/admin/bookings'],
    ['/superadmin/blogs', '/admin/blogs'],
    ['/superadmin/tasks', '/admin/tasks'],
    ['/superadmin/assessments?status=draft', '/admin/assessments?status=draft'],
    ['/superadmin/better-parenting', '/admin/better-parenting'],
    ['/superadmin/finance/payouts', '/finance/payouts'],
    ['/superadmin/psychologist/sessions?x=1', '/psychologist/sessions?x=1'],
    ['/admin/today', '/admin'],
    ['/admin/timeline?client=5', '/admin/users?client=5'],
    ['/admin/doctors', '/admin/therapists'],
    ['/marketing/sections', '/marketing/reports'],
    ['/marketing/sections?section=report:realtime', '/marketing/real-time?section=report%3Arealtime'],
    ['/marketing/sections?section=report:sources', '/marketing/reports/sources?section=report%3Asources'],
    ['/marketing/sections?section=ops', '/marketing/bookings?section=ops'],
    ['/marketing/reports/realtime', '/marketing/real-time'],
  ])('%s → %s, one 308', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, to]]);
    expect(route.kind).not.toBe('missing');
  });
});

describe('/career/<slug> (item 9)', () => {
  test('a plain slug: one 308 to /jobs/<slug>, as story 6.3 left it', () => {
    expect(answerOf('/career/seo-executive-intern').hops.map((h) => [h.status, h.location]))
      .toEqual([[308, '/jobs/seo-executive-intern']]);
  });

  test.each([
    '/career/psychiatrist-%E2%80%94-part-time',
    '/career/child-behavioural-therapist-%E2%80%93-remote',
    '/career/clinical-psychologist-%e2%80%94--part-time',
  ])('%s: no config redirect; the redirect-only route answers it (one 308 to where the role is)', (p) => {
    expect(answerOf(p)).toEqual({ hops: [], lands: p, route: { kind: 'data', file: 'src/app/career/[slug]/route.js' } });
  });

  test('a slug with another encoded character still takes the config rule', () => {
    expect(answerOf('/career/a%20b').hops.map((h) => h.location)).toEqual(['/jobs/a%20b']);
  });
});

describe('the assessment questionnaires are held (user decision 18 Dec: port before go-live)', () => {
  test.each(['/assessments/big-five', '/assessments/dass-21', '/assessments/kalyana-raman'])('%s has no redirect', (p) => {
    expect(redirectOf(p)).toBeNull();
  });
});
