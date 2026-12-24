// Every page of the build that Next keeps, read from the build itself, so a page added later is
// asked too: one visitor opens it with a query, a second with another, then others without. What
// stood in one visitor's address is in nobody's answer, as a page or as the data of a move inside
// the app (the `rsc` header). Run: npm run kept-pages.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';

const A = 'firstvisitorssecret';
const B = 'secondvisitorssecret';
/** What Next's router asks for: a move, a link's prefetch, and one part of a prefetch. */
const RSC = { rsc: '1' };
const PREFETCH = { ...RSC, 'next-router-prefetch': '1' };
const PART = { ...PREFETCH, 'next-router-segment-prefetch': '/_tree' };
const STAFF = { cookie: `${SESSION_COOKIE}=${sessionToken(USERS.superadmin)}` };
const isStaff = (p) => /^\/(admin|superadmin|finance|hr|marketing|operations|psychologist|staff|tasks)(\/|$)/.test(p);
/** Some that must be among the kept ones, with something private in their address. */
const EXPECTED = ['/auth/callback', '/auth/google-calendar/callback', '/tasks/open', '/admin/users', '/finance/sessions', '/', '/book-malayali-psychologists', '/ads'];

const builtPages = () => {
  const { routes } = JSON.parse(fs.readFileSync('.next-kept-pages/prerender-manifest.json', 'utf8'));
  return Object.entries(routes).filter(([p, r]) => r.dataRoute && !p.startsWith('/_')).map(([p]) => p);
};
/** Not in the build: drawn, then kept, when first asked for. And addresses nobody has: the one 404 page. */
const FIRST_ASKED = ['/post/anxiety-vs-stress-whats-the-difference', '/blog/page/2', `/book/${THERAPIST_SLUG}`, `/service-page/${THERAPIST_SLUG}`];
const NOBODYS = ['/nobody-has-this', '/nobody/has/this', '/nobody.png', '/conditions/nobody', '/post/nobody', '/api/nobody', '/_next/nobody', '/_next/static/nobody.js', '/payment/%73uccess', '/auth/callbac%6B', '/%61dmin/users', '/LOGIN', '/ADMIN/users'];
/** Another spelling of a kept page. */
const SPELLED = ['/assessments/dass%2D21'];

// A text with "/" in it, quotes, a script's end and Malayalam: Next writes each in its own way.
const query = (who) => `code=${who}&next=/profile/${who}&q="</script>\u0d2e\u0d32${who}`;
/** One answer: `{ path, status, headers, all }`, `all` being everything said, headers too. */
async function ask(request, path, { who, rsc = false, method = 'GET', headers = {}, data } = {}) {
  const search = [who && query(who), rsc && '_rsc='].filter(Boolean).join('&');
  const options = { method, data, maxRedirects: 0, headers: { ...(isStaff(path) ? STAFF : {}), ...(rsc === true ? RSC : rsc || {}), ...headers } };
  let res = await request.fetch(`${path}${search ? `?${search}` : ''}`, options);
  // The router puts a checksum of its headers in `_rsc`; Next answers a wrong one with the right address.
  const to = res.status() === 307 && rsc && res.headers().location;
  if (to && to.includes('_rsc=')) res = await request.fetch(to, options);
  const all = `${JSON.stringify(res.headersArray())}\n${await res.text()}`;
  return { path, method, rsc, who, status: res.status(), headers: res.headers(), all };
}
/** Few at a time, as many visitors would. */
async function askAll(list, one) {
  const out = [];
  const left = [...list.entries()];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let next = left.shift(); next; next = left.shift()) out[next[0]] = await one(next[1], next[0]);
  }));
  return out;
}
const says = (answers, who) => answers.filter((a) => a.all.includes(who)).map((a) => `${a.method} ${a.path}${a.rsc ? ` (${Object.keys(a.rsc === true ? RSC : a.rsc).at(-1)})` : ''}: ${a.status}`);
const settle = () => new Promise((r) => { setTimeout(r, 2500); });

test('the 404 page all unknown addresses share, drawn first by a visitor the proxy never sees', async ({ request }) => {
  await ask(request, '/_next/firstvisitorspath', { who: A });
  await settle();
  const answers = [await ask(request, '/nobody-has-this'), await ask(request, '/nobody-has-this', { rsc: true }), await ask(request, '/_next/nobody')];
  expect(answers.map((a) => a.status)).toEqual([404, 404, 404]);
  expect(says(answers, A)).toEqual([]);
  expect(says(answers, 'firstvisitorspath')).toEqual([]);
});

test('no staff page opens without a session, however it is asked for', async ({ request }) => {
  const build = fs.readFileSync('.next-kept-pages/BUILD_ID', 'utf8');
  for (const p of [...builtPages().filter((page) => isStaff(page) && page !== '/marketing/login'), `/_next/data/${build}/admin.json`]) {
    for (const headers of [{}, RSC]) {
      const res = await request.get(`${p}?search=x`, { headers, maxRedirects: 0 });
      expect.soft([p, res.status()]).toEqual([p, 307]);
      expect.soft(res.headers().location || res.headers()['x-nextjs-redirect'], p).toContain('/staff-login');
    }
  }
});

test('what stood in a visitor’s address is in nobody’s page', async ({ request }) => {
  test.setTimeout(400_000);
  const pages = [...builtPages(), ...FIRST_ASKED, ...NOBODYS, ...SPELLED];
  expect(pages.length).toBeGreaterThan(250);
  for (const p of EXPECTED) expect(pages).toContain(p);

  // Half of the pages are drawn anew by a move inside the app, half by a page load.
  const first = await askAll(pages, (p, i) => ask(request, p, { who: A, rsc: i % 2 === 1 }));
  await settle();
  const second = await askAll(pages, (p) => ask(request, p, { who: B }));
  await settle();
  const plain = await askAll(pages, (p) => ask(request, p));
  const plainRsc = await askAll(pages, (p) => ask(request, p, { rsc: true }));
  const parts = [...await askAll(pages, (p) => ask(request, p, { rsc: PREFETCH })), ...await askAll(pages, (p) => ask(request, p, { rsc: PART }))];
  expect(parts.filter((a) => a.status === 200).length).toBeGreaterThan(500);

  expect.soft(says([...second, ...plain, ...plainRsc, ...parts], A), 'the first visitor’s').toEqual([]);
  expect.soft(says([...plain, ...plainRsc, ...parts], B), 'the second visitor’s').toEqual([]);
  // Their own answers too: a shared cache may keep those without looking at the query. (An old
  // address of next.config.mjs hands its query on in the redirect.)
  const kept = (a) => a.status !== 308 && !/no-store/.test(a.headers['cache-control'] || '');
  expect.soft(says(first.filter(kept), A), 'an answer others may be given').toEqual([]);
  expect.soft(says(second.filter(kept), B), 'an answer others may be given').toEqual([]);

  // The query changes nothing else.
  const line = (a) => `${a.path} ${a.status} ${a.headers['content-type']} ${(a.headers.location || '').split('?')[0]}`;
  expect.soft(second.map(line)).toEqual(plain.map(line));
  // Each copy is the build's own: its path (the shared 404 page: no path) and no query.
  const address = (a) => { const row = /(?:^|\n)0:\{"P":null,"c":(\[[^\]]*\]),"q":("[^"]*")/.exec(a.all); return row && JSON.parse(row[1]).join('/') + JSON.parse(row[2]); };
  const wrong = plainRsc.filter((a) => /x-component/.test(a.headers['content-type']) && !SPELLED.includes(a.path) && ![a.path, '/_not-found'].includes(address(a)));
  expect.soft(wrong.map((a) => `${a.path} says ${address(a)}`)).toEqual([]);
});

test('nor when both ask at the same moment for a page not drawn yet', async ({ request }) => {
  for (const p of ['/blog/tags/anxiety', '/blog/categories/nobody', '/post/example-post-1', '/post/example-post-2', '/jobs/nobody', '/members-area/nobody/profile']) {
    const [, ...others] = await Promise.all([ask(request, p, { who: A }), ask(request, p), ask(request, p, { rsc: true }), ask(request, p, { rsc: PREFETCH }), ask(request, p, { rsc: PART }), ask(request, p, { who: B })]);
    expect.soft(says(others, A), p).toEqual([]);
  }
});

test('nor by another method', async ({ request }) => {
  const all = [];
  for (const p of ['/faq', '/nobody-has-this', '/post/example-post-3', '/login']) {
    for (const how of [{ method: 'HEAD' }, { method: 'POST', data: 'x', headers: { 'content-type': 'text/plain' } }, { method: 'POST', data: 'a=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } }, { method: 'PUT', data: 'x' }, { method: 'OPTIONS' }]) {
      await ask(request, p, { who: A, ...how });
      all.push(await ask(request, p));
    }
  }
  expect(says(all, A)).toEqual([]);
});

test('a page drawn per request still reads its query on the server', async ({ request }) => {
  expect(await ask(request, '/blog?page=2')).toMatchObject({ status: 308, headers: { location: '/blog/page/2' } });
  const [one, other] = [await ask(request, '/blog?topic=ocd'), await ask(request, '/blog')];
  expect(one.status).toBe(200);
  expect(one.all).not.toBe(other.all);
  expect((await ask(request, '/api/payment/result?razorpay_order_id=order_x&status=failure')).headers.location).toContain('order_x');
});

test('compression, conditional and part requests answer as without a query', async ({ request }) => {
  const plain = await ask(request, '/faq');
  const withQuery = await ask(request, '/faq?utm_source=x', { headers: { 'accept-encoding': 'gzip' } });
  expect(withQuery.headers['content-encoding']).toBe('gzip');
  expect(withQuery.headers.etag).toBe(plain.headers.etag);
  expect((await ask(request, '/faq?utm_source=x', { headers: { 'if-none-match': plain.headers.etag } })).status).toBe(304);
  const names = (a) => Object.keys(a.headers).filter((h) => !/^(content-length|transfer-encoding|content-encoding|connection|keep-alive|date)$/.test(h)).sort();
  expect(names(withQuery)).toEqual(names(plain));
  const part = await ask(request, '/og-image.jpg?v=2', { headers: { range: 'bytes=0-99' } });
  expect([part.status, part.headers['content-range']?.split('/')[0]]).toEqual([206, 'bytes 0-99']);
});
