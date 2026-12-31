// Pages whose address may hold something private (a payment's ids, the page to return to) are
// drawn per request and kept nowhere. A page Next keeps carries the address of whoever made Next
// draw it anew, query and all, to everyone.
//
// The pages come from the build, so a new one in these folders is checked too. One is kept again
// when neither it nor a layout above it says `dynamic = 'force-dynamic'`.
//
// The staff pages and Google's return pages (/auth) are kept, but never drawn again: they read
// nothing on the server, and what the build draws has no visitor. Per request they would be slower,
// and /auth would hold the visitor's own one-time code in the page and in the tab's history
// (calendar-return.journey.mjs). A `revalidate`, or a read with one, in the page, a layout or
// app/not-found.jsx (it is built into every page) brings the drawing back, and with it the leak.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { startJourney } from './support/journey.mjs';

const PRIVATE_FOLDERS = ['/login', '/staff-login', '/payment', '/profile'];
const NEVER_AGAIN = ['/admin', '/superadmin', '/finance', '/hr', '/marketing', '/operations', '/psychologist', '/staff', '/tasks', '/auth', '/dev', '/board-kit', '/_not-found'];
const within = (folders) => (page) => folders.some((folder) => page === folder || page.startsWith(`${folder}/`));
const isPrivate = within(PRIVATE_FOLDERS);
const built = (file) => JSON.parse(fs.readFileSync(`.next-journeys/${file}`, 'utf8'));

test('no page of the private folders is kept by the build', () => {
  const { routes, dynamicRoutes } = built('prerender-manifest.json');
  expect(Object.keys(routes)).toContain('/faq'); // the file still says what is kept
  expect([...Object.keys(routes), ...Object.keys(dynamicRoutes)].filter(isPrivate), 'kept for everybody: give the page or its layout `dynamic = \'force-dynamic\'`').toEqual([]);
});

test('a staff page, a return page of Google and the 404 page are never drawn again after the build', async ({ request }) => {
  const { routes, dynamicRoutes } = built('prerender-manifest.json');
  const kept = Object.keys(routes).filter(within(NEVER_AGAIN));
  expect(kept.length).toBeGreaterThan(90);
  expect(Object.keys(dynamicRoutes).filter(within(NEVER_AGAIN)), 'drawn and kept at the first visit').toEqual([]);
  expect(kept.filter((page) => routes[page].initialRevalidateSeconds !== false), 'drawn again by age').toEqual([]);
  const readsData = (page) => JSON.parse(fs.readFileSync(`.next-journeys/server/app${page}.meta`, 'utf8')).headers['x-next-cache-tags'].split(',').some((tag) => !tag.startsWith('_N_T_'));
  expect(kept.filter(readsData), 'drawn again when staff publish something').toEqual([]);
  // Next would let caches on the way keep such a page for a year.
  const all = Object.keys(routes).filter((page) => routes[page].initialRevalidateSeconds === false && routes[page].dataRoute && !page.startsWith('/_'));
  for (const page of all) expect.soft((await request.get(page, { maxRedirects: 0 })).headers()['cache-control'], page).toMatch(/^private, no-store/);
});

test('each of them says it may not be stored, and shows nobody what stood in another’s address', async ({ request }) => {
  const pages = built('routes-manifest.json').staticRoutes.map((r) => r.page).filter(isPrivate);
  expect(pages.length).toBeGreaterThan(10);
  for (const page of pages) {
    const first = await request.get(`${page}?code=firstvisitorssecret`, { maxRedirects: 0 });
    if (first.status() === 308) continue; // an old address of next.config.mjs, answered before any page
    for (const headers of [{}, { rsc: '1' }]) {
      const next = await request.get(`${page}${headers.rsc ? '?_rsc=' : ''}`, { headers, maxRedirects: 0 });
      expect.soft(next.headers()['cache-control'], page).toMatch(/private.*no-store/);
      expect.soft(await next.text(), page).not.toContain('firstvisitorssecret');
    }
  }
});

test('after paying, the page says what happens before any script has run', async ({ request }) => {
  const html = await (await request.get('/payment/success?razorpay_order_id=order_x&razorpay_payment_id=pay_x')).text();
  expect(html.replace(/<script[\s\S]*?<\/script>/g, '')).toMatch(/Saving\s*(<!-- -->)?\s*your booking[\s\S]*Keep this page open/);
});

// An address nobody has gets the 404 page all such addresses share, which is kept: not checked here.
test('nor under another spelling of the address: the page is not stored, or it is no page', async ({ request }) => {
  for (const address of ['/%6Cogin', '/payment%2Fsuccess', '/payment/%73uccess', '/pro%66ile', '/LOGIN', '/Payment/Success', '/PROFILE']) {
    const said = await request.get(`${address}?code=firstvisitorssecret`, { maxRedirects: 0 });
    const next = await request.get(address, { maxRedirects: 0 });
    if (said.status() !== 404) expect.soft(said.headers()['cache-control'], address).toMatch(/private.*no-store/);
    expect.soft(next.status(), address).toBe(said.status());
    expect.soft(await next.text(), address).not.toContain('firstvisitorssecret');
  }
});

for (const [signedIn, address, shown] of [
  [false, '/login?next=%2Fprofile%2Fsessions', (page) => page.getByRole('textbox', { name: /WhatsApp number/ })],
  [false, '/payment/failure?razorpay_order_id=order_x', (page) => page.getByRole('heading', { name: /Let.s try that once more/ })],
  [true, '/profile', (page) => page.getByRole('button', { name: 'Account options' })],
]) {
  test(`${address} opens with its query, and hydrates without an error`, async ({ page, baseURL }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
    await startJourney(page, { baseURL, signedIn });
    await page.goto(address);
    await expect(shown(page)).toBeVisible();
    expect(page.url()).toBe(`${baseURL}${address}`);
    expect(errors).toEqual([]);
  });
}
