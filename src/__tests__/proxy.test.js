/** @jest-environment node */
// Story 10.3, requirement 3 (SF-04, AD-12): the Next server refuses staff pages to a
// missing session or the wrong role, with the role read from koott-b's
// GET /api/auth/profile (the koott_session cookie its only credential), never from
// storage. Public pages are not matched at all.
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { config, proxy } from '@/proxy';
import { LIST_FOR_MS, forgetPublicSlugs } from '@/lib/ownTherapistRoute';
import { STAFF_LOGIN, UNAVAILABLE_TEXT, staffGate } from '@/lib/staffGate';
import { PORTAL_ROLES, mayOpenPortal, staffDestination, staffPortalOf } from '@/lib/staffRoles';
import { TIMEOUT_MS, sessionRole } from '@/lib/api/staffSession';

const SITE = 'https://koott.test';
const INTERNAL = 'http://127.0.0.1:5001/api';
const ENV = { ...process.env };

let calls;
/** fetch answering GET /auth/profile with `answer` ([status, body] | Error | 'hang'). */
function koottB(answer) {
  global.fetch = jest.fn((url, init = {}) => {
    calls.push({ url: String(url), init });
    if (answer instanceof Error) return Promise.reject(answer);
    if (answer === 'hang') {
      return new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'TimeoutError' })));
      });
    }
    const [status, body] = answer;
    return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
  });
}
const signedInAs = (role) => [200, { success: true, message: 'Success', data: { user: { id: `u-${role}`, email: `${role}@e2e.test`, role, profile_picture_url: null, profile: null } } }];

const get = (path, { cookie, headers = {} } = {}) => new NextRequest(`${SITE}${path}`, {
  headers: { ...headers, ...(cookie ? { cookie } : {}) },
});

beforeEach(() => {
  calls = [];
  process.env.API_INTERNAL_URL = INTERNAL;
  delete process.env.NEXT_PHASE;
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  jest.useRealTimers();
});

describe('the matcher: staff portals and a therapist\'s pages', () => {
  const matches = (url) => unstable_doesMiddlewareMatch({ config, url });

  it.each([
    '/admin', '/admin/bookings', '/superadmin', '/superadmin/finance/payouts', '/finance', '/finance/payouts',
    '/hr', '/hr/teams', '/marketing', '/marketing/traffic', '/operations', '/operations/leads',
    '/psychologist', '/psychologist/sessions', '/staff', '/staff/training', '/tasks/open',
  ])('runs on %s', (url) => {
    expect(matches(url)).toBe(true);
  });

  it.each([
    '/', '/service-page', '/book', '/book/meera-nair/more', '/profile', '/profile/sessions', '/lp/anxiety',
    '/conditions/anxiety', '/blog', '/staff-login', '/administration', '/hrx', '/api/csp-report',
    '/auth/callback', '/therapist-profile', '/_next/static/chunks/main.js',
  ])('leaves %s alone', (url) => {
    expect(matches(url)).toBe(false);
  });

  it('runs on an address with a % in it, but not on Next\'s own files', () => {
    for (const url of ['/a%', '/service-page/%FF', '/api/images/blog-images/a%.png', '/blog/%E0%B4%95']) expect(matches(url)).toBe(true);
    expect(matches('/_next/static/chunks/app/%5Bslug%5D/page.js')).toBe(false);
  });

  it('covers every portal in PORTAL_ROLES', () => {
    for (const portal of Object.keys(PORTAL_ROLES)) expect(matches(`${portal}/x`)).toBe(true);
  });
});

describe('a therapist\'s page (story 2.4)', () => {
  const COOKIE = 'koott_session=asha; ph_id=visitor';
  const publicList = [200, { success: true, data: { psychologists: [{ id: 't1', first_name: 'Meera', last_name: 'Nair', slug: 'meera-n' }] } }];
  const nobody = [404, { success: false, error: 'Psychologist not found' }];
  const own = (shown) => [200, { success: true, data: { psychologist: { id: 't7', shown_on_site: shown, bookable: shown, can_use_paid: true } } }];
  const NEVER = new Promise(() => {});
  /** koott-b answering the public list, and /clients/therapists/:key with `mine`. */
  const answers = (list, mine) => {
    global.fetch = jest.fn((url, init = {}) => {
      calls.push({ url: String(url), init });
      const answer = String(url).includes('/clients/therapists/') ? mine : list;
      if (answer === NEVER) return NEVER;
      if (answer instanceof Error) return Promise.reject(answer);
      return Promise.resolve(new Response(JSON.stringify(answer[1]), { status: answer[0], headers: { 'Content-Type': 'application/json' } }));
    });
  };
  const settle = () => new Promise((r) => { setImmediate(r); });
  /** This process has read the list. */
  const withList = async (mine) => {
    answers(publicList, mine);
    await proxy(get('/book/someone', { cookie: COOKIE }));
    await settle();
    calls = [];
  };
  const rewrite = (res) => res.headers.get('x-middleware-rewrite');
  const isKeptPage = (res) => { expect(res.headers.get('x-middleware-next')).toBe('1'); expect(rewrite(res)).toBeNull(); };
  beforeEach(() => forgetPublicSlugs());

  it.each(['book', 'service-page'])('/%s, signed out: the public page for every name, and koott-b is asked nothing', async (page) => {
    answers(NEVER, NEVER);
    for (const slug of ['meera-nair', 'devika-raman', 'nobody-at-all']) {
      expect(unstable_doesMiddlewareMatch({ config, url: `/${page}/${slug}` })).toBe(true);
      const res = await proxy(get(`/${page}/${slug}`));
      isKeptPage(res);
      expect(res.headers.get('cache-control')).toBeNull();
    }
    expect(calls).toHaveLength(0);
  });

  it('a query never reaches the kept page: the public page is drawn for that request', async () => {
    await withList(nobody);
    for (const cookie of [undefined, COOKIE]) {
      for (const path of ['/book/meera-nair?package=cp-1', '/service-page/meera-n?utm_source=x', '/book/devika-raman?resume=1']) {
        expect(rewrite(await proxy(get(path, { cookie })))).toBe(`${SITE}/therapist-with-query${path}`);
      }
    }
    // The router's own mark is not the visitor's.
    isKeptPage(await proxy(get('/book/meera-nair?_rsc=abc12')));
  });

  it('that page has no address of its own', async () => {
    expect(unstable_doesMiddlewareMatch({ config, url: '/therapist-with-query/book/meera-nair' })).toBe(true);
    const res = await proxy(get('/therapist-with-query/book/meera-nair?type=couple'));
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe(`${SITE}/book/meera-nair?type=couple`);
  });

  it.each([
    '/therapist-with-queryhttps:evil.test/%41', '/therapist-with-queryhttp:evil.test/%41', '/therapist-with-query//evil.test/%41',
    '/therapist-with-query/%5C%5Cevil.test/%41', '/therapist-with-queryhttps:%5C%5Cevil.test', '/therapist-with-queryjavascript:alert(1)%41',
    '/therapist-with-query@evil.test/%41', '/therapist-with-query.evil.test/%41', '/therapist-with-query/book//evil.test/%41',
  ])('nothing that only begins like it sends a visitor anywhere: %s', async (path) => {
    const res = await proxy(get(path));
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('and what it redirects to is always this site', async () => {
    for (const slug of ['%5C%5Cevil.test', '%2F%2Fevil.test', 'https:evil.test', '@evil.test', '%0d%0aLocation:evil.test']) {
      const to = (await proxy(get(`/therapist-with-query/book/${slug}`))).headers.get('location');
      expect(new URL(to).origin).toBe(SITE);
      expect(new URL(to).pathname).toBe(`/book/${slug}`);
    }
  });

  it('signed in, a name on the list (stored address or name): the public page, and koott-b is not asked', async () => {
    await withList(own(false));
    for (const path of ['/book/meera-nair', '/book/Meera-Nair', '/service-page/meera-n']) {
      const res = await proxy(get(path, { cookie: COOKIE }));
      isKeptPage(res);
      expect(res.headers.get('cache-control')).toBeNull();
    }
    expect(calls).toHaveLength(0);
  });

  it('an old list is used as it is, and read again behind the request, once at a time; a failed read keeps it', async () => {
    await withList(nobody);
    const later = Date.now() + LIST_FOR_MS;
    const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
    try {
      answers(new Error('down'), NEVER);
      isKeptPage(await proxy(get('/book/meera-nair', { cookie: COOKIE })));
      await settle();
      answers(NEVER, NEVER);
      calls = [];
      isKeptPage(await proxy(get('/book/meera-nair', { cookie: COOKIE })));
      isKeptPage(await proxy(get('/book/meera-nair', { cookie: COOKIE })));
      expect(calls.map((c) => c.url)).toEqual([`${INTERNAL}/public/psychologists`]);
      expect(new Headers(calls[0].init.headers).get('cookie')).toBeNull(); // read as anybody
    } finally {
      clock.mockRestore();
    }
  });

  it('no list yet: nobody waits for it, koott-b is asked about the name; someone the site shows has the public page', async () => {
    answers(NEVER, own(true));
    const res = await proxy(get('/book/meera-nair', { cookie: COOKIE }));
    isKeptPage(res);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it.each(['book', 'service-page'])('/%s: their own client gets the private page, kept nowhere; koott-b sees only the session cookie', async (page) => {
    await withList(own(false));
    const res = await proxy(get(`/${page}/devika-raman?package=cp-1`, { cookie: COOKIE }));
    expect(rewrite(res)).toBe(`${SITE}/own-therapist/${page}/devika-raman?package=cp-1`);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(calls).toHaveLength(1);
    const { url, init } = calls[0];
    expect(url).toBe(`${INTERNAL}/clients/therapists/devika-raman`);
    expect(new Headers(init.headers).get('cookie')).toBe('koott_session=asha');
    expect(init.cache).toBe('no-store');
  });

  it.each([404, 401, 403])('koott-b says %i: the public page (its own 404), and that answer is kept nowhere', async (status) => {
    await withList([status, { success: false }]);
    const res = await proxy(get('/book/devika-raman', { cookie: COOKIE }));
    isKeptPage(res);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it.each([['an error', [500, {}]], ['a flood limit', [429, {}]], ['no connection', new Error('down')], ['an answer that is none', [200, {}]]])(
    'koott-b cannot say (%s): 503 with the words and Try again, the same for every name, never a 404',
    async (_, mine) => {
      await withList(mine);
      const seen = [];
      for (const path of ['/book/devika-raman?package=cp-secret', '/service-page/nobody-at-all']) {
        const res = await proxy(get(path, { cookie: COOKIE }));
        expect(res.status).toBe(503);
        expect(res.headers.get('cache-control')).toBe('private, no-store');
        expect(res.headers.get('x-robots-tag')).toMatch(/noindex/);
        seen.push(JSON.stringify([[...res.headers], await res.text()]));
      }
      expect(seen[0]).toBe(seen[1]);
      expect(seen[0]).toContain(UNAVAILABLE_TEXT);
      expect(seen[0]).toContain('Try again');
      // Still the page itself for a name on the list.
      isKeptPage(await proxy(get('/book/meera-nair', { cookie: COOKIE })));
    },
  );

  it('koott-b hangs: the question is given up after the time limit', async () => {
    await withList(nobody);
    const limit = jest.spyOn(AbortSignal, 'timeout');
    await proxy(get('/book/devika-raman', { cookie: COOKIE }));
    expect(limit).toHaveBeenCalledWith(TIMEOUT_MS);
    expect(calls[0].init.signal).toBe(limit.mock.results[0].value);
    limit.mockRestore();
  });
});

describe('an address that cannot be decoded', () => {
  it.each(['/a%', '/service-page/%FF', '/api/images/blog-images/a%.png', '/admin/%zz'])('%s: 400, and koott-b is not asked', async (path) => {
    koottB(signedInAs('admin'));
    const res = await proxy(get(path, { cookie: 'koott_session=x' }));
    expect(res.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it.each(['/blog/%E0%B4%95', '/service-page/a%20b', '/api/images/blog-images/100%25.png'])('%s is left alone', async (path) => {
    const res = await proxy(get(path));
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });
});

// The browser puts the page's full address (a condition page, an assessment) in the Referer
// of its own site's requests, and the sign-in cookies with it; the rewrite in
// next.config.mjs would hand both to PostHog.
describe('what goes on to PostHog', () => {
  it('goes without the page it came from and without cookies, and koott-b is not asked', async () => {
    expect(unstable_doesMiddlewareMatch({ config, url: '/posthog/e/' })).toBe(true);
    koottB(signedInAs('admin'));
    const res = await proxy(get('/posthog/e/?ip=0', { cookie: 'koott_session=x', headers: { referer: `${SITE}/assessments/dass-21`, 'content-type': 'text/plain' } }));
    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(res.headers.get('x-middleware-override-headers')).toBe('content-type');
    expect(JSON.stringify([...res.headers])).not.toMatch(/dass-21|koott_session/);
    expect(calls).toEqual([]);
  });
});

describe('proxy', () => {
  it('no session cookie: /staff-login?next=<page>, and koott-b is not asked', async () => {
    koottB(signedInAs('admin'));
    const res = await proxy(get('/admin/bookings?tab=today'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(`${SITE}/staff-login?next=${encodeURIComponent('/admin/bookings?tab=today')}`);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(calls).toEqual([]);
  });

  it('asks koott-b once with the session cookie only (no other cookie, no Authorization)', async () => {
    koottB(signedInAs('admin'));
    const res = await proxy(get('/admin', { cookie: 'ph_x=1; koott_session=abc.def.ghi; theme=light', headers: { authorization: 'Bearer stolen' } }));
    expect(res.status).toBe(200);
    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(`${INTERNAL}/auth/profile`);
    expect(calls[0].init.method).toBeUndefined();
    expect(calls[0].init.headers).toEqual({ Cookie: 'koott_session=abc.def.ghi' });
    expect(calls[0].init.cache).toBe('no-store');
    expect(calls[0].init.credentials).toBeUndefined();
  });

  it('uses NEXT_PUBLIC_API_URL when API_INTERNAL_URL is not set', async () => {
    delete process.env.API_INTERNAL_URL;
    koottB(signedInAs('admin'));
    await proxy(get('/admin', { cookie: 'koott_session=t' }));
    expect(calls[0].url).toBe(`${process.env.NEXT_PUBLIC_API_URL}/auth/profile`);
  });

  it('a client session on /admin goes home (/), whatever storage says', async () => {
    koottB(signedInAs('client'));
    const res = await proxy(get('/admin', { cookie: 'koott_session=t' }));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(`${SITE}/`);
  });

  it.each([
    ['marketing', '/admin/leads', '/marketing'],
    ['psychologist', '/finance', '/psychologist'],
    ['operations', '/hr/teams', '/operations'],
    ['admin', '/superadmin/finance', '/admin'],
    ['admin', '/psychologist/sessions', '/admin'],
    ['hr', '/staff', '/hr'],
  ])('a %s session on %s goes to its own home %s', async (role, path, home) => {
    koottB(signedInAs(role));
    const res = await proxy(get(path, { cookie: 'koott_session=t' }));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(`${SITE}${home}`);
  });

  it.each([
    ['admin', '/admin/bookings'], ['superadmin', '/admin'], ['superadmin', '/superadmin/finance'],
    ['marketing', '/marketing/traffic'], ['admin', '/marketing'], ['finance', '/finance/payouts'],
    ['hr', '/hr'], ['operations', '/operations/leads'], ['staff', '/staff/training'],
    ['psychologist', '/psychologist/sessions'], ['superadmin', '/psychologist'], ['staff', '/tasks/open'],
  ])('a %s session gets %s', async (role, path) => {
    koottB(signedInAs(role));
    const res = await proxy(get(path, { cookie: 'koott_session=t' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('an ended session (401, or 403 for an unreadable token): /staff-login?next=', async () => {
    for (const status of [401, 403]) {
      koottB([status, { success: false, code: 'UNAUTHORIZED', message: 'Access token required' }]);
      const res = await proxy(get('/hr/teams', { cookie: 'koott_session=old' }));
      expect(res.headers.get('location')).toBe(`${SITE}/staff-login?next=${encodeURIComponent('/hr/teams')}`);
    }
  });

  it('koott-b down (503, unreachable, or no answer in time): 503, no page, no redirect', async () => {
    for (const answer of [[503, { success: false }], new TypeError('fetch failed')]) {
      koottB(answer);
      const res = await proxy(get('/admin', { cookie: 'koott_session=t' }));
      expect(res.status).toBe(503);
      expect(await res.text()).toBe(UNAVAILABLE_TEXT);
      expect(res.headers.get('location')).toBeNull();
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(res.headers.get('retry-after')).toBe('10');
    }
  });

  it('gives up on koott-b after TIMEOUT_MS', async () => {
    koottB('hang');
    const started = Date.now();
    await expect(sessionRole('t')).resolves.toEqual({ status: 'unknown' });
    expect(Date.now() - started).toBeGreaterThanOrEqual(TIMEOUT_MS - 50);
  }, TIMEOUT_MS + 5000);

  it('a 200 without a role is not a sign-in', async () => {
    koottB([200, { success: true, data: { user: { id: 'x' } } }]);
    expect(await sessionRole('t')).toEqual({ status: 'unknown' });
  });

  it('/marketing/login is open: no check, koott-b not asked', async () => {
    koottB(signedInAs('client'));
    const res = await proxy(get('/marketing/login', { cookie: 'koott_session=t' }));
    expect(res.status).toBe(200);
    expect(calls).toEqual([]);
  });

  it('a client-side navigation (?_rsc=) keeps Next\'s key out of ?next=', async () => {
    const res = await proxy(get('/operations/leads?_rsc=1x2y&status=new'));
    expect(res.headers.get('location')).toBe(`${SITE}/staff-login?next=${encodeURIComponent('/operations/leads?status=new')}`);
  });
});

describe('staffGate and its parts', () => {
  const origin = SITE;
  it('passes every page that is not a portal', () => {
    for (const pathname of ['/', '/staff-login', '/marketing/login', '/profile']) {
      expect(staffGate({ pathname, origin, check: { status: 'none' } })).toEqual({ action: 'pass' });
    }
  });

  it('keeps only this site\'s page in ?next=', () => {
    expect(staffGate({ pathname: '/admin', origin, check: { status: 'none' } })).toEqual({ action: 'redirect', to: `${STAFF_LOGIN}?next=%2Fadmin` });
    // An origin it cannot read keeps no ?next= at all.
    expect(staffGate({ pathname: '/admin', search: '?x=1', origin: 'not a url', check: { status: 'none' } })).toEqual({ action: 'redirect', to: STAFF_LOGIN });
  });

  it('unknown → unavailable; a role with no dashboard → /', () => {
    expect(staffGate({ pathname: '/staff', origin, check: { status: 'unknown' } })).toEqual({ action: 'unavailable' });
    expect(staffGate({ pathname: '/staff', origin, check: { status: 'signed-in', role: 'someone' } })).toEqual({ action: 'redirect', to: '/' });
  });

  it('staffPortalOf / mayOpenPortal', () => {
    expect(staffPortalOf('/admin/x')).toBe('/admin');
    expect(staffPortalOf('/staff-login')).toBeNull();
    expect(staffPortalOf('/marketing/login')).toBeNull();
    expect(staffPortalOf('/marketing/leads')).toBe('/marketing');
    expect(mayOpenPortal('client', '/tasks')).toBe(false);
    expect(mayOpenPortal(undefined, '/admin')).toBe(false);
  });

  it('staffDestination({ next: null }) is the role\'s own home (no window needed)', () => {
    expect(staffDestination('admin', { next: null, origin })).toBe('/admin');
    expect(staffDestination('marketing', { next: '/marketing/traffic', origin })).toBe('/marketing/traffic');
    expect(staffDestination('marketing', { next: '/admin', origin })).toBe('/marketing');
    expect(staffDestination('client', { next: null, origin })).toBeNull();
  });
});

describe('koott-b is told who is asking (story 2.4)', () => {
  const XFF = '198.51.100.66, 203.0.113.9';
  it.each(['/finance', '/book/devika-raman'])('%s: the visitor\'s own X-Forwarded-For goes along; their x-koott-relay does not', async (path) => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    koottB([404, {}]);
    await proxy(get(path, { cookie: 'koott_session=s', headers: { 'x-forwarded-for': XFF, 'x-koott-relay': 'guess' } }));
    const { headers } = calls.find((c) => /auth\/profile|clients\/therapists/.test(c.url)).init;
    expect(headers).toEqual({ Cookie: 'koott_session=s', 'x-koott-relay': 'relay-s3cret', 'x-koott-relay-direct': '1', 'X-Forwarded-For': XFF });
  });
});
