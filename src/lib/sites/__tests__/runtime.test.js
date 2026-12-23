/** @jest-environment node */
// Story 8.1 on the server: which API an address belongs to, what a call on the internal address
// says about it, and the answers the site gives by itself. The browser's half is
// browser.test.js, the rules of next.config.mjs routing.test.js.
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
import { register } from '@/instrumentation';
import { apiBase, builtSites, fileEndpointUrl, publicApiBase, siteCallHeaders, siteOfHost } from '@/lib/api/config';
import { imageAnswer } from '@/lib/api/images';
import { request } from '@/lib/api/request';
import { GET as fileLink } from '@/app/api/files/[bucket]/[...key]/route';
import { GET as paid } from '@/app/api/payment/result/route';
import { GET as own, POST as ownPost } from '@/app/api/portal/[what]/route';
import { GET as oldProfile } from '@/app/therapist-profile/route';

const ENV = { ...process.env };
const MAIN = { role: 'main', site: 'https://www.koott.test', api: 'https://api.koott.test' };
const PORTAL = { role: 'portal', site: 'https://mykoott.test', api: 'https://api.mykoott.test' };
const INTERNAL = 'http://koott-b.internal:5001/api';
const SECRET = 'made-up-made-up-made-up-made-up-1';

let calls;
const koottB = (status, body = {}) => {
  global.fetch = jest.fn(async (url, init) => {
    calls.push({ url: String(url), ...init });
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
};
const signedInAs = (role) => koottB(200, { data: { user: { id: '1', role } } });
const on = (host, path, headers = {}, init = {}) => new NextRequest(`http://localhost:3000${path}`, { ...init, headers: { ...(host ? { host } : {}), ...headers } });
const cookie = { cookie: 'koott_session=abc' };
const asks = { ...cookie, 'x-forwarded-for': '203.0.113.9, 10.0.0.2', 'x-koott-site': 'https://evil.example', 'x-koott-relay': 'guess' };
const portalAnswer = (what, req) => own(req, { params: Promise.resolve({ what }) });

beforeEach(() => {
  calls = [];
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: `${MAIN.api}/api`, KOOTT_BUILT_SITES: JSON.stringify([MAIN, PORTAL]), API_INTERNAL_URL: INTERNAL, SITE_CALL_SECRET: SECRET };
  delete process.env.NEXT_PHASE;
  signedInAs('admin');
});
afterEach(() => { process.env = { ...ENV }; delete global.fetch; });

// Every question about somebody's session says both: the address it counts on, and whose it is (story 2.4).
test.each([
  ['a staff page', () => proxy(on('mykoott.test', '/admin', asks)), '/auth/profile', PORTAL],
  ['the portal\'s start', () => portalAnswer('home', on('mykoott.test', '/', asks)), '/auth/profile', PORTAL],
  ['a hidden therapist\'s page', () => proxy(on('www.koott.test', '/book/somebody-hidden', asks)), '/clients/therapists/somebody-hidden', MAIN],
])('%s: koott-b hears the address and the visitor, never what the visitor claims', async (_, ask, path, site) => {
  process.env.CONTACT_RELAY_SECRET = SECRET.replace('-1', '-2');
  await ask();
  const { headers, redirect } = calls.find((c) => c.url === `${INTERNAL}${path}`);
  expect(headers).toMatchObject({
    'x-koott-site': site.site, 'x-koott-site-key': SECRET, 'x-koott-relay': SECRET.replace('-1', '-2'), 'x-koott-relay-direct': '1',
    'X-Forwarded-For': '203.0.113.9, 10.0.0.2',
  });
  expect(redirect).toBe('error');
});

test('a therapist page\'s inner address goes to the address that was opened', async () => {
  const res = await proxy(on('www.koott.test', '/therapist-with-query/book/meera-nair?type=couple'));
  expect([res.status, res.headers.get('location')]).toEqual([308, `${MAIN.site}/book/meera-nair?type=couple`]);
});

describe('which address', () => {
  test('by the whole name, in any letter case, whatever the port', () => {
    expect(siteOfHost('mykoott.test')).toEqual(PORTAL);
    expect(siteOfHost('WWW.koott.test:443')).toEqual(MAIN);
    for (const no of ['koott.test', 'xmykoott.test', 'mykoott.test.evil.example', 'mykoott.test@evil.example', 'mykoott.test.', '', null, undefined]) expect(siteOfHost(no)).toBeNull();
  });

  test('on the server a page drawn ahead of time reads the main address\'s API', () => {
    expect(publicApiBase()).toBe('https://api.koott.test/api');
    expect(apiBase(PORTAL)).toBe(INTERNAL);
    delete process.env.API_INTERNAL_URL;
    expect(apiBase(PORTAL)).toBe('https://api.mykoott.test/api');
    expect(apiBase()).toBe('https://api.koott.test/api');
  });

  test('with no list there is one address and nothing is said about it', async () => {
    process.env.KOOTT_BUILT_SITES = '';
    delete process.env.SITE_CALL_SECRET;
    expect(builtSites()).toEqual([]);
    expect(siteOfHost('mykoott.test')).toBeNull();
    expect(siteCallHeaders()).toEqual({});
    await request('/tags', { profile: 'plain' });
    expect(calls).toEqual([{ url: `${INTERNAL}/tags` }]);
    for (const what of ['home', 'robots', 'moved', 'unknown']) expect((await portalAnswer(what, on('mykoott.test', '/'))).status).toBe(404);
    process.env.NEXT_RUNTIME = 'nodejs';
    await expect(register()).resolves.toBeUndefined();
  });
});

describe('what koott-b is told on the internal address', () => {
  test('the address and the key; the main one when the call is about no address; and no redirect takes the key along', async () => {
    await request('/tags', { profile: 'plain', headers: { 'x-koott-site': 'https://evil.example', 'x-koott-site-key': 'guess' } });
    await request('/tags', { profile: 'plain', site: PORTAL });
    expect(calls.map((c) => c.headers)).toEqual([MAIN, PORTAL].map((s) => ({ 'x-koott-site': s.site, 'x-koott-site-key': SECRET })));
    expect(calls.map((c) => c.redirect)).toEqual(['error', 'error']);
  });

  test('nothing on a public API address, whose own name says it, nor while building', async () => {
    delete process.env.API_INTERNAL_URL;
    await request('/tags', { profile: 'plain', site: PORTAL });
    expect(calls).toEqual([{ url: 'https://api.mykoott.test/api/tags' }]);
    process.env.API_INTERNAL_URL = INTERNAL;
    process.env.NEXT_PHASE = 'phase-production-build';
    expect(siteCallHeaders()).toEqual({});
  });

  test('a missing or short secret stops the start and every call', async () => {
    process.env.NEXT_RUNTIME = 'nodejs';
    for (const secret of ['', 'short']) {
      process.env.SITE_CALL_SECRET = secret;
      await expect(register()).rejects.toThrow(/SITE_CALL_SECRET/);
      expect(() => siteCallHeaders(PORTAL)).toThrow(/SITE_CALL_SECRET/);
    }
  });

  test('a secret that no header can carry stops the start, and the message does not repeat it', () => {
    for (const bad of [`${SECRET}\n${SECRET}`, `${SECRET} ${SECRET}`, `${SECRET}\u00e9`]) {
      process.env.SITE_CALL_SECRET = bad;
      let said = '';
      try { siteCallHeaders(PORTAL); } catch (error) { said = error.message; }
      expect(said).toMatch(/SITE_CALL_SECRET/);
      expect(said).not.toContain(SECRET);
    }
  });

  test('a picture: for the address it was asked on, and what the visitor writes is not passed on', async () => {
    await imageAnswer(on('mykoott.test', '/api/images/a/b.png', { 'x-koott-site': MAIN.site, 'x-koott-site-key': 'guess', 'x-forwarded-host': 'www.koott.test' }));
    expect(calls[0].headers).toMatchObject({ 'x-koott-site': PORTAL.site, 'x-koott-site-key': SECRET });
    expect(calls[0].headers).not.toHaveProperty('x-forwarded-host');
    expect(calls[0].redirect).toBe('manual');
  });
});

describe('the staff page check', () => {
  test('asks about the session on the address the page was opened on, by Host and not X-Forwarded-Host', async () => {
    const res = await proxy(on('mykoott.test', '/admin', { ...cookie, 'x-forwarded-host': 'www.koott.test', 'x-koott-site': MAIN.site }));
    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(calls[0].headers).toEqual({ Cookie: 'koott_session=abc', 'x-koott-site': PORTAL.site, 'x-koott-site-key': SECRET });
    await proxy(on('www.koott.test', '/admin', cookie));
    expect(calls[1].headers['x-koott-site']).toBe(MAIN.site);
  });

  test('sends people on within that address', async () => {
    expect((await proxy(on('mykoott.test', '/admin?x=1'))).headers.get('location')).toBe(`${PORTAL.site}/staff-login?next=%2Fadmin%3Fx%3D1`);
    signedInAs('finance');
    expect((await proxy(on('mykoott.test', '/admin', cookie))).headers.get('location')).toBe(`${PORTAL.site}/finance`);
  });

  test('a name that is not in the list, or none, is a plain 404 and koott-b is not asked', async () => {
    for (const host of ['evil.example', '10.0.0.7:3000', null]) {
      const res = await proxy(on(host, '/admin', cookie));
      expect([res.status, await res.text()]).toEqual([404, 'Not found']);
    }
    // Next asks itself for a picture to resize, with no name.
    expect((await proxy(on(null, '/api/images/a/b%20c.png'))).headers.get('x-middleware-next')).toBe('1');
    expect(calls).toEqual([]);
  });

  test('the cookie has the name of its environment', async () => {
    process.env.SESSION_COOKIE_NAME = 'koott_session_staging';
    await proxy(on('mykoott.test', '/admin', { cookie: 'koott_session=production; koott_session_staging=here' }));
    expect(calls[0].headers.Cookie).toBe('koott_session_staging=here');
  });
});

describe('the portal\'s own answers', () => {
  const home = async (query = '', headers = {}) => (await portalAnswer('home', on('mykoott.test', `/${query}`, headers)));
  const goes = async (...a) => (await home(...a)).headers.get('location');

  test('/ signed out, or with an ended session: /login, the query kept', async () => {
    expect(await goes('?login=1&next=%2Ftasks%2Fopen')).toBe(`${PORTAL.site}/login?login=1&next=%2Ftasks%2Fopen`);
    koottB(401);
    const res = await home('', cookie);
    expect([res.status, res.headers.get('location'), res.headers.get('cache-control')]).toEqual([307, `${PORTAL.site}/login`, 'private, no-store']);
  });

  test.each([['client', '/profile'], ['psychologist', '/psychologist'], ['admin', '/admin'], ['superadmin', '/superadmin'], ['hr', '/hr']])('/ signed in as %s: %s', async (role, start) => {
    signedInAs(role);
    expect(await goes('', cookie)).toBe(PORTAL.site + start);
    expect(calls[0].headers['x-koott-site']).toBe(PORTAL.site);
  });

  test('/ keeps a page to go on to when it is one of theirs, and never leaves the address', async () => {
    signedInAs('client');
    expect(await goes('?next=%2Fprofile%2Fsessions', cookie)).toBe(`${PORTAL.site}/profile/sessions`);
    for (const bad of ['https://evil.example', '//evil.example', '/.//evil.example', '/login']) {
      expect(await goes(`?next=${encodeURIComponent(bad)}`, cookie)).toBe(`${PORTAL.site}/profile`);
    }
  });

  test('/ while koott-b cannot be asked: 503, not a ring of redirects', async () => {
    koottB(503);
    expect((await home('', cookie)).status).toBe(503);
  });

  test('robots.txt: open but for the API, and no sitemap; closed before launch', async () => {
    process.env.NEXT_PUBLIC_ALLOW_INDEXING = 'true';
    const text = async () => (await portalAnswer('robots', on('mykoott.test', '/robots.txt'))).text();
    expect(await text()).toBe('User-Agent: *\nAllow: /\nDisallow: /api/\n');
    process.env.NEXT_PUBLIC_ALLOW_INDEXING = 'false';
    expect(await text()).toBe('User-Agent: *\nDisallow: /\n');
  });

  test('a move inside the app: empty; everything else, and every other name: 404', async () => {
    expect((await portalAnswer('moved', on('mykoott.test', '/blog'))).status).toBe(204);
    for (const [what, host] of [['unknown', 'mykoott.test'], ['nothing', 'mykoott.test'], ['home', 'www.koott.test'], ['robots', 'www.koott.test'], ['moved', 'www.koott.test'], ['unknown', 'evil.example'], ['home', 'evil.example']]) {
      expect((await portalAnswer(what, on(host, '/'))).status).toBe(404);
    }
    expect((await ownPost(on('mykoott.test', '/', {}, { method: 'POST' }), { params: Promise.resolve({ what: 'home' }) })).status).toBe(404);
  });
});

describe('routes that send the browser on', () => {
  const file = (host) => fileLink(on(host, '/api/files/session-attachments/x.png', { 'x-forwarded-host': 'www.koott.test' }), { params: Promise.resolve({ bucket: 'session-attachments', key: ['x.png'] }) });

  test('a private file: the API of the address it was opened on', async () => {
    expect((await file('mykoott.test')).headers.get('location')).toBe('https://api.mykoott.test/api/files/session-attachments/x.png');
    expect((await file('www.koott.test')).headers.get('location')).toBe('https://api.koott.test/api/files/session-attachments/x.png');
    expect(fileEndpointUrl('a', '..', PORTAL)).toBeNull();
  });

  test('a payment\'s return: the address it was paid on', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.NEXT_PUBLIC_APP_URL = MAIN.site;
    const back = async (host) => (await paid(on(host, '/api/payment/result?status=failed&razorpay_order_id=o1'))).headers.get('location');
    expect(await back('mykoott.test')).toBe(`${PORTAL.site}/payment/failure?razorpay_order_id=o1`);
    expect(await back('www.koott.test')).toBe(`${MAIN.site}/payment/failure?razorpay_order_id=o1`);
  });

  test('/therapist-profile: the listing on the main address, in one step', async () => {
    expect((await oldProfile(on('mykoott.test', '/therapist-profile'))).headers.get('location')).toBe(`${MAIN.site}/book-malayali-psychologists`);
  });
});
