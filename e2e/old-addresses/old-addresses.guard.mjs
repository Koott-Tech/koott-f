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
//   expect 302            /api/payment/result, the payment flow's return: left alone
//   hold                  a known exception, not asked: the three assessment
//                         questionnaires, "port before go-live (deferred-work.md, 18 Dec)"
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

/** The three held questionnaires (user decision 18 Dec). */
const HELD = ['/assessments/big-five', '/assessments/dass-21', '/assessments/kalyana-raman'];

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

test('the list holds the audit: 546 old addresses plus U1’s own, the three questionnaires held', () => {
  expect(ROWS.length).toBeGreaterThanOrEqual(556);
  expect(new Set(ROWS.map((r) => r.path)).size).toBe(ROWS.length);
  expect(ROWS.filter((r) => r.hold).map((r) => r.path)).toEqual(HELD);
});

for (const row of ROWS) {
  const method = row.method || 'GET';
  if (row.hold) {
    test(`${row.path}: held, ${row.hold}`, () => {
      test.skip(true, row.hold);
    });
    continue;
  }
  const what = row.expect === 308 ? `one 308 to ${row.to}` : String(row.expect);
  test(`${method} ${row.path} → ${what}`, async ({ request }) => {
    const res = await request.fetch(row.path, {
      method,
      headers: { ...headersFor(row.path), ...(row.body ? { 'content-type': 'application/json' } : {}) },
      ...(row.body ? { data: JSON.stringify(row.body) } : {}),
      maxRedirects: 0,
    });
    if (row.expect !== 308) {
      expect(res.status(), `${method} ${row.path}`).toBe(row.expect);
      return;
    }
    expect(res.status(), `${row.path} answers a permanent redirect`).toBe(308);
    expect(locationOf(res), `${row.path} goes to the page with the same intent`).toBe(row.to);
    const next = await request.get(row.to, { headers: headersFor(row.to), maxRedirects: 0 });
    expect(next.status(), `${row.to} answers itself: exactly one hop`).toBe(200);
  });
}
