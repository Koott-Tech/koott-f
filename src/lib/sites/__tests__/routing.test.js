/** @jest-environment node */
// Story 8.1, criteria 5, 7, 8 and 10: next.config.mjs with a list of two addresses, and without
// one, as Next loads and matches it (e2e/old-addresses/resolve.mjs). The same on a production
// build: e2e/two-addresses.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { matchHas } from 'next/dist/shared/lib/router/utils/prepare-destination';
import { PORTAL_ROLES } from '@/lib/staffRoles';
import { createResolver, loadRedirects } from '../../../../e2e/old-addresses/resolve.mjs';
import { IN_PLACE } from '../routing';
import cases from './cases.json';

const ROOT = path.resolve(__dirname, '../../../..');
const MAIN = 'http://www.koott.localhost:3000';
const PORTAL = 'http://mykoott.localhost:3000';
const HOSTS = { main: 'www.koott.localhost:3000', portal: 'mykoott.localhost:3000', mainTwin: 'koott.localhost:3000', portalTwin: 'www.mykoott.localhost:3000' };
const LIST = { SITE_ADDRESSES: cases.good[0].value, NEXT_PUBLIC_API_URL: 'http://api.koott.localhost:5001/api', NEXT_PUBLIC_SITE_URL: MAIN };

const resolverFor = (env) => createResolver({ root: ROOT, redirects: loadRedirects(ROOT, env), servedSlugs: [] });
const one = resolverFor({});
const two = resolverFor(LIST);
const ask = (address, host, more = {}) => two.redirectOf(address, { host: HOSTS[host] ?? host, ...more })?.location ?? null;
const ROWS = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/old-addresses/addresses.json'), 'utf8'));

const configOf = (env) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  const c = (await import('./next.config.mjs')).default('phase-production-build');
  console.log(JSON.stringify({ env: c.env, headers: await c.headers(), rewrites: await c.rewrites() }));`], {
  cwd: ROOT, env: { PATH: process.env.PATH, NEXT_PUBLIC_API_URL: 'https://api.koott.test/api', NEXT_PUBLIC_ALLOW_INDEXING: 'true', ...env }, encoding: 'utf8',
}));

describe('with no list', () => {
  const config = configOf({});
  test('no rule looks at the name, and none is added', () => {
    expect(one.OWN.filter((r) => [...(r.has || []), ...(r.missing || [])].some((c) => c.type !== 'query'))).toEqual([]);
    expect(config.headers.filter((h) => h.has || h.missing)).toEqual([]);
    // Staff pages and Google's return pages also say that nobody may store them.
    const isNoStore = (h) => h.headers.length === 1 && h.headers[0].key === 'Cache-Control';
    expect(config.headers.filter((h) => !isNoStore(h)).map((h) => h.source)).toEqual(['/:path*', '/auth/google-calendar/callback']);
    expect(config.rewrites).toEqual([{ source: '/posthog/:path*', destination: 'https://us.i.posthog.com/:path*' }]);
    expect(config.env).toEqual({ KOOTT_BUILT_SITES: '' });
  });
});

describe('the main address, with a list', () => {
  test('every old address answers as with no list', () => {
    for (const { path: address } of ROWS) expect([address, ask(address, 'main')]).toEqual([address, one.redirectOf(address)?.location ?? null]);
  });
});

describe('the portal address', () => {
  test('every staff portal opens in place', () => {
    expect(Object.keys(PORTAL_ROLES).filter((p) => !IN_PLACE.includes(p.slice(1)))).toEqual([]);
  });

  test.each([
    '/admin', '/admin/bookings?tab=today', '/psychologist/sessions', '/tasks/open', '/staff-login?next=%2Fadmin', '/login', '/auth/callback?code=x',
    '/auth/google-calendar/callback', '/profile', '/profile/sessions/1', '/payment/success?orderId=1', '/assessments', '/assessments/dass-21',
    '/api/files/session-attachments/x.png', '/_next/static/chunks/a.js', '/_next/image?url=%2Flogo.png', '/posthog/e', '/health', '/robots.txt',
    '/favicon.ico', '/icon.png', '/logo.png', '/email%20header.png', '/design/logo/clover.svg', '/events/a.jpg', '/',
    '/therapist-profile?doctor=1', '/career/one-%E2%80%93-two',
  ])('%s is not moved', (address) => {
    expect(ask(address, 'portal')).toBeNull();
  });

  test.each([
    ['/blog?page=2', '/blog?page=2'],
    ['/post/a-post', '/post/a-post'],
    ['/book/meera-nair?x=1', '/book/meera-nair?x=1'],
    ['/post/%E0%B4%95%E0%B5%82', '/post/%E0%B4%95%E0%B5%82'],
    ['/staffing', '/staffing'],
    ['/logo.png.html', '/logo.png.html'],
    ['/sitemap.xml', '/sitemap.xml'],
    // it has another name there: one step, not two
    ['/events/workshop?x=1', '/event-details/workshop?x=1'],
    ['/blog/a-post', '/post/a-post'],
    ['/career/therapist', '/jobs/therapist'],
    ['/psychologists?x=1', '/book-malayali-psychologists?x=1&expertise=child-teen'],
    ['/counselling/anxiety-sadness', '/anxiety-treatment'],
    ['/guide', '/#how'],
    ['/refund-policy', '/refundpolicy'],
    ['/events', '/event-list'],
  ])('%s goes to the main address in one step', (address, to) => {
    expect(ask(address, 'portal')).toBe(`${MAIN}${to}`);
  });

  test('a page that changed its name and opens in place stays', () => {
    expect(ask('/payment/complete?session=1', 'portal')).toBe('/profile/sessions?session=1');
    expect(ask('/superadmin/tasks', 'portal')).toBe('/admin/tasks');
    expect(ask('/event-organizer/events-cms/7/edit', 'portal')).toBe('/marketing/events-cms/7/edit');
    expect(ask('/marketing/sections?section=report:sources', 'portal')).toMatch(/^\/marketing\/reports\/sources/);
  });

  test('a move inside the app is never redirected to the other site', () => {
    const inApp = { rsc: '1' };
    expect(ROWS.map((r) => ask(r.path, 'portal', inApp)).filter((to) => to?.startsWith('http'))).toEqual([]);
  });

  test('every old address: at most one step here, and one of another name goes to its last address at once', () => {
    for (const row of ROWS) {
      const to = ask(row.path, 'portal');
      if (to?.startsWith(MAIN)) expect([row.path, two.redirectOf(to.slice(MAIN.length), { host: HOSTS.main })]).toEqual([row.path, null]);
      else if (to) expect([row.path, ask(to, 'portal')]).toEqual([row.path, null]);
      // An address whose new name koott-b knows (an old therapist slug) gets it from the page there.
      if (to && one.redirectOf(row.path)) expect([row.path, to.replace(MAIN, '')]).toEqual([row.path, one.redirectOf(row.path).location]);
    }
  });
});

describe('the other two names, and strangers', () => {
  test.each([
    ['mainTwin', '/', `${MAIN}/`], ['mainTwin', '/blog?page=2', `${MAIN}/blog?page=2`], ['mainTwin', '/about', `${MAIN}/about-us`], ['mainTwin', '/admin', `${MAIN}/admin`],
    ['mainTwin', '/payment/complete', `${MAIN}/profile/sessions`],
    ['portalTwin', '/', `${PORTAL}/`], ['portalTwin', '/admin?x=1', `${PORTAL}/admin?x=1`], ['portalTwin', '/superadmin', `${PORTAL}/admin`],
    ['portalTwin', '/blog', `${MAIN}/blog`], ['portalTwin', '/about', `${MAIN}/about-us`], ['mainTwin', '/health', null], ['portalTwin', '/health', null],
  ])('%s %s → %s', (host, address, to) => {
    expect(ask(address, host)).toBe(to);
  });

  const { rewrites, headers } = configOf(LIST);
  const rewriteOf = (address, requestHeaders) => rewrites.beforeFiles.find((r) => {
    const params = getPathMatch(r.source, { strict: true, removeUnnamedParams: true })(address);
    return params && matchHas({ headers: requestHeaders, cookies: {} }, {}, r.has, r.missing);
  })?.destination ?? null;

  test.each(['other.example', 'www.koott.localhost.other.example', 'xmykoott.localhost', 'api.koott.localhost', '10.0.0.7:3000', 'localhost:3000', '[::1]:3000'])('%s is a 404 for all but the health check', (host) => {
    for (const address of ['/', '/admin', '/about', '/robots.txt', '/api/files/a/b', '/_next/static/a.js']) {
      expect(ask(address, host)).toBeNull();
      expect(rewriteOf(address, { host })).toBe('/api/portal/unknown');
    }
    expect(rewriteOf('/health', { host })).toBeNull();
  });

  test('X-Forwarded-Host changes nothing', () => {
    expect(rewriteOf('/', { host: 'other.example', 'x-forwarded-host': HOSTS.main })).toBe('/api/portal/unknown');
    expect(ask('/blog', 'main', { 'x-forwarded-host': HOSTS.portal })).toBeNull();
  });

  test('the portal\'s home, robots.txt and moves inside the app; the main address has none of them', () => {
    const host = HOSTS.portal;
    expect(['/', '/robots.txt', '/blog', '/admin'].map((a) => rewriteOf(a, { host }))).toEqual(['/api/portal/home', '/api/portal/robots', null, null]);
    expect(['/', '/blog', '/admin', '/login'].map((a) => rewriteOf(a, { host, rsc: '1' }))).toEqual(['/api/portal/moved', '/api/portal/moved', null, null]);
    for (const a of ['/', '/robots.txt', '/blog', '/admin']) expect(rewriteOf(a, { host: HOSTS.main })).toBeNull();
  });

  test('the policy names the API of the address, and only the portal says noindex', () => {
    const headersOn = (host) => Object.fromEntries(headers
      .filter((h) => h.source === '/:path*' && (!h.has || matchHas({ headers: { host }, cookies: {} }, {}, h.has)))
      .flatMap((h) => h.headers.map((x) => [x.key, x.value])));
    const [main, portal] = [headersOn(HOSTS.main), headersOn(HOSTS.portal)];
    const CSP = 'Content-Security-Policy-Report-Only';
    expect(main[CSP]).toContain('http://api.koott.localhost:5001');
    expect(main[CSP]).not.toContain('mykoott');
    expect(portal[CSP]).toBe(main[CSP].replaceAll('api.koott.localhost', 'api.mykoott.localhost'));
    expect(main).not.toHaveProperty('X-Robots-Tag');
    expect(portal['X-Robots-Tag']).toMatch(/^noindex/);
  });
});
