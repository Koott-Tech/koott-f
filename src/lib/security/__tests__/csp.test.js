/** @jest-environment node */
// Story 10.2, requirements 8 and 9 (AD-13): one static, report-only CSP built from
// the host list in lib/security/csp; COOP; reports to the same-origin route.
// Story 10.6 (requirement 1): one COOP, same-origin-allow-popups, for every page.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { CSP_REPORT_PATH, HOSTS, buildCsp, cspDirectives, cspHeaders, imageSources, originOf } from '@/lib/security/csp';

const INPUT = {
  apiUrl: 'https://api.koott.test/api',
  supabaseUrl: 'https://project.supabase.co',
  remotePatterns: [{ protocol: 'https', hostname: 'www.koott.in' }, { protocol: 'http', hostname: 'localhost' }],
};
const ON = { googleAnalytics: { id: 'G-TEST000000' } }; // which platforms are on: analytics/platforms (story 6.1)
const directive = (name, input = INPUT) => new Map(cspDirectives(input)).get(name);

describe('lib/security/csp', () => {
  it('script-src: self, unsafe-inline (Next inline scripts), no nonce, no unsafe-eval outside dev; the Google tag when it is on, Razorpay, PostHog', () => {
    const s = directive('script-src', { ...INPUT, platforms: ON });
    expect(s.slice(0, 2)).toEqual(["'self'", "'unsafe-inline'"]);
    expect(s.join(' ')).not.toMatch(/nonce|strict-dynamic|unsafe-eval/);
    expect(s).toEqual(expect.arrayContaining(['https://www.googletagmanager.com', 'https://checkout.razorpay.com', 'https://us-assets.i.posthog.com']));
    expect(directive('script-src', { ...INPUT, dev: true })).toContain("'unsafe-eval'");
  });

  it('connect-src: the API origin (and its socket), Supabase sign-in, GA when it is on, Razorpay, PostHog', () => {
    expect(directive('connect-src', { ...INPUT, platforms: ON })).toEqual(expect.arrayContaining([
      "'self'", 'https://api.koott.test', 'wss://api.koott.test', 'https://project.supabase.co',
      'https://*.google-analytics.com', 'https://api.razorpay.com', 'https://us.i.posthog.com',
    ]));
  });

  it('a direct Google sign-in calls neither Supabase nor Google, so connect-src names neither (story 4.1)', () => {
    expect(directive('connect-src', { ...INPUT, supabaseSignIn: false }).join(' ')).not.toMatch(/supabase/);
    expect(buildCsp({ ...INPUT, supabaseUrl: '', supabaseSignIn: false })).not.toMatch(/supabase|accounts\.google/);
  });

  it('img-src: the images.remotePatterns hosts (http ones on any port), data:, blob:', () => {
    expect(directive('img-src')).toEqual(expect.arrayContaining(["'self'", 'data:', 'blob:', 'https://www.koott.in', 'http://localhost:*']));
    expect(imageSources([{ protocol: 'https', hostname: 'a.test', port: '8443' }])).toEqual(['https://a.test:8443']);
  });

  it('pictures, video and sound come from this site: neither names Supabase, whichever sign-in the build has (story 8.3)', () => {
    for (const supabaseSignIn of [true, false]) {
      for (const name of ['img-src', 'media-src']) {
        const sources = directive(name, { ...INPUT, supabaseSignIn });
        expect(sources).toContain("'self'");
        expect(sources.join(' ')).not.toMatch(/supabase/);
      }
    }
  });

  it('frame-src: the embedded-video hosts and Razorpay; object-src none; framed only by Koott', () => {
    expect(directive('frame-src')).toEqual(expect.arrayContaining(['https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://api.razorpay.com']));
    expect(directive('object-src')).toEqual(["'none'"]);
    expect(directive('frame-ancestors')).toEqual(["'self'"]);
  });

  it('reports to the same-origin route (report-uri and report-to)', () => {
    const csp = buildCsp(INPUT);
    expect(csp).toMatch(new RegExp(`report-uri ${CSP_REPORT_PATH}(;|$)`));
    expect(csp).toMatch(/report-to csp-endpoint$/);
    expect(cspHeaders(INPUT)).toEqual(expect.arrayContaining([
      { key: 'Reporting-Endpoints', value: `csp-endpoint="${CSP_REPORT_PATH}"` },
    ]));
  });

  it('is report-only, with COOP same-origin-allow-popups', () => {
    const keys = cspHeaders(INPUT).map((h) => h.key);
    expect(keys).toContain('Content-Security-Policy-Report-Only');
    expect(keys).not.toContain('Content-Security-Policy');
    expect(cspHeaders(INPUT)).toContainEqual({ key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' });
  });

  it('leaves out an origin it is not given, and never a non-http(s) one', () => {
    expect(originOf('')).toBeNull();
    expect(originOf('javascript:alert(1)')).toBeNull();
    const csp = buildCsp({});
    expect(csp).not.toMatch(/undefined|null/);
  });

  it('every host in the list is an https origin or wildcard host', () => {
    for (const vendor of Object.values(HOSTS)) {
      for (const list of Object.values(vendor)) for (const h of list) expect(h).toMatch(/^https:\/\/(\*\.)?[a-z0-9.-]+$/);
    }
  });
});

describe('next.config.mjs headers (built output)', () => {
  // next.config.mjs is ESM and imports the .ts modules natively; Node runs it here.
  const root = path.resolve(__dirname, '../../../..');
  const config = (more = {}) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
    "const m = await import('./next.config.mjs'); const c = m.default('phase-production-build'); console.log(JSON.stringify({ powered: c.poweredByHeader, headers: await c.headers() }));"], {
    cwd: root,
    env: { PATH: process.env.PATH, NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://api.koott.test/api', NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co', ...more },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }));

  it('every path gets the report-only CSP (with this build\'s API and Supabase), COOP, and no X-Powered-By', () => {
    const { powered, headers } = config();
    expect(powered).toBe(false);
    const all = headers.find((h) => h.source === '/:path*').headers;
    const csp = all.find((h) => h.key === 'Content-Security-Policy-Report-Only').value;
    expect(csp).toMatch(/connect-src [^;]*https:\/\/api\.koott\.test/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/project\.supabase\.co/);
    expect(csp).toMatch(/img-src [^;]*https:\/\/www\.koott\.in/);
    expect(csp).not.toMatch(/unsafe-eval|nonce/);
    expect(all).toContainEqual({ key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' });
    expect(all.find((h) => h.key === 'Content-Security-Policy')).toBeUndefined();
  });

  it('a direct build: no Supabase to connect to, and no address of the return page in a referrer (story 4.1)', () => {
    const { headers } = config({ NEXT_PUBLIC_GOOGLE_SIGN_IN: 'direct' });
    const csp = headers[0].headers.find((h) => h.key === 'Content-Security-Policy-Report-Only').value;
    expect(csp).not.toMatch(/connect-src [^;]*supabase/);
    const noReferrer = (source) => ({ source, headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] });
    const referrers = (all) => all.slice(1).filter((e) => e.headers.some((h) => h.key === 'Referrer-Policy'));
    expect(referrers(headers)).toEqual([noReferrer('/auth/google-calendar/callback'), noReferrer('/auth/callback')]);
    expect(referrers(config().headers)).toEqual([noReferrer('/auth/google-calendar/callback')]); // the calendar's page, in every build
    expect(config({ NEXT_PUBLIC_GOOGLE_SIGN_IN: 'supabase' })).toEqual(config());
  });

  it('staff pages and Google’s return pages may be stored by nobody on the way', () => {
    const { headers } = config();
    const kept = ['/therapists/:file(.*\\.webp)', '/design/profile3/:file(.*)']; // public pictures, the same for everyone
    const cached = headers.filter((e) => e.headers.some((h) => h.key === 'Cache-Control'));
    expect(cached.filter((e) => /^public/.test(e.headers[0].value)).map((e) => e.source)).toEqual(kept);
    const noStore = cached.filter((e) => !kept.includes(e.source));
    expect(noStore.every((e) => e.headers.length === 1 && e.headers[0].value === 'private, no-store')).toBe(true);
    const portals = Object.keys(require('../../staffRoles').PORTAL_ROLES).map((p) => `${p}/:path*`);
    expect(noStore.map((e) => e.source)).toEqual(expect.arrayContaining([...portals, '/auth/:path*']));
  });

  it('a word the Google setting does not have stops the build and names it', () => {
    expect(() => config({ NEXT_PUBLIC_GOOGLE_SIGN_IN: 'Direct' })).toThrow(/NEXT_PUBLIC_GOOGLE_SIGN_IN must be one of/);
  });

  it('exactly one entry sets COOP, the every-path one: /auth/callback answers same-origin-allow-popups like every page (story 10.6)', () => {
    const { headers } = config();
    const isCoop = (h) => h.key.toLowerCase() === 'cross-origin-opener-policy';
    const setters = headers.filter((entry) => entry.headers.some(isCoop));
    expect(setters.map((entry) => entry.source)).toEqual(['/:path*']);
    expect(setters[0].headers.filter(isCoop)).toEqual([{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' }]);
    expect(headers.find((entry) => entry.source === '/auth/callback')).toBeUndefined();
  });
});
