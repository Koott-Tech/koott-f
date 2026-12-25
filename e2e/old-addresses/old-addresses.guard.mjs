// Story U1, "Every old address still answers" (user rule, 18 Dec: no existing URL may
// stop working). Run: npm run urls:guard (playwright.old-addresses.config.mjs; a
// production build with the mock backend in SEO mode). Per the 18 Dec check policy the
// runner runs it once, after the demo deploy.
//
// addresses.json lists every address of the URL audit (run-plan/url-audit-18dec.md):
// koott-frontend's 120 production routes (dynamic segments filled with records the
// mock serves), the pages koott-f removed since 1 Dec, the 415 koott.in live URLs
// (e2e/seo/live-urls.json), and U1's own rows (the two old /counselling CMS links,
// the dashed /career addresses). Each row says what it must answer:
//   expect 200            served: 200, no redirect
//   expect 308, to        exactly one 308 whose Location is `to`, and `to` answers 200
//                         itself (no second hop)
//   expect 307, to        the same, for a page that comes back: only where someone decided it
//   dropsQuery            a 308 of a kept page (a closed role, a member's number): it cannot know the
//                         query, and no ad opens it
//   expect 302            /api/payment/result, the payment flow's return: left alone
//   method, body          the request to send (the two form relays take POST)
// Staff addresses are asked with a superadmin's session cookie (the mock answers who
// it belongs to; every portal opens to a superadmin), so the answer is the page's,
// not the staff gate's. The static half is src/__tests__/oldAddresses.test.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROWS = JSON.parse(fs.readFileSync(path.join(here, 'addresses.json'), 'utf8'));

const STAFF = /^\/(admin|superadmin|finance|hr|marketing|operations|psychologist|staff|tasks)(\/|$)/;
const pathnameOf = (address) => new URL(address, 'http://app.invalid').pathname;
const headersFor = (address) => (STAFF.test(pathnameOf(address))
  ? { cookie: `${SESSION_COOKIE}=${sessionToken(USERS.superadmin)}` }
  : {});

/** A Location as path, query and hash (Next may answer it absolute). */
const locationOf = (res) => {
  const u = new URL(res.headers().location, 'http://app.invalid');
  return `${u.pathname}${u.search}${u.hash}`;
};

test('the list holds the audit: 546 old addresses plus U1’s own, and none is held back', () => {
  expect(ROWS.length).toBeGreaterThanOrEqual(556);
  expect(new Set(ROWS.map((r) => r.path)).size).toBe(ROWS.length);
  expect(ROWS.filter((r) => !r.expect).map((r) => r.path)).toEqual([]);
});

// Google's and Meta's click ids and the campaign: without them the visit counts as coming from nowhere.
const AD = { gclid: 'Ab-1_c', gbraid: 'Gb-1', wbraid: 'Wb-1', fbclid: 'Fb.1', utm_source: 'google', utm_campaign: 'two words & more' };

test('every redirect takes an ad’s parameters along, in the same single step', async ({ request }) => {
  const lost = [];
  const moved = ROWS.filter((r) => [307, 308].includes(r.expect));
  expect(moved.length).toBeGreaterThan(200);
  for (const row of moved.filter((r) => !r.dropsQuery)) {
    const address = `${row.path}${row.path.includes('?') ? '&' : '?'}${new URLSearchParams(AD)}`;
    const res = await request.fetch(address, { headers: headersFor(row.path), maxRedirects: 0 });
    const to = new URL(res.headers().location || '/no-location', 'http://app.invalid');
    const recorded = new URL(row.to, 'http://app.invalid');
    const wanted = [...recorded.searchParams, ...Object.entries(AD)];
    const same = res.status() === row.expect && to.pathname === recorded.pathname && to.hash === recorded.hash;
    if (!same || !wanted.every(([k, v]) => to.searchParams.getAll(k).includes(v))) lost.push(`${row.path}: ${res.status()} ${to.pathname}${to.search}${to.hash}`);
  }
  expect(lost).toEqual([]);
});

for (const row of ROWS) {
  const method = row.method || 'GET';
  const moved = [307, 308].includes(row.expect);
  const what = moved ? `one ${row.expect} to ${row.to}` : String(row.expect);
  test(`${method} ${row.path} → ${what}`, async ({ request }) => {
    const res = await request.fetch(row.path, {
      method,
      headers: { ...headersFor(row.path), ...(row.body ? { 'content-type': 'application/json' } : {}) },
      ...(row.body ? { data: JSON.stringify(row.body) } : {}),
      maxRedirects: 0,
    });
    if (!moved) {
      expect(res.status(), `${method} ${row.path}`).toBe(row.expect);
      return;
    }
    expect(res.status(), `${row.path} answers one redirect, permanent or, where the list says so, temporary`).toBe(row.expect);
    expect(locationOf(res), `${row.path} goes to the page with the same intent`).toBe(row.to);
    const next = await request.get(row.to, { headers: headersFor(row.to), maxRedirects: 0 });
    expect(next.status(), `${row.to} answers itself: exactly one hop`).toBe(200);
  });
}
