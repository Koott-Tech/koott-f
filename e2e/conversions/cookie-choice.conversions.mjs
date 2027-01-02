// Story 6.2 in a real browser, on this suite's build: Google, Meta and PostHog all on with
// made-up ids. What is asked for, sent and stored
//
//   1  before a choice, and after "Only necessary": nothing, on Home, a condition page and a
//      therapist's page, on this visit and the next
//   2  after a yes: the events that waited go once, with the arrival page and the ad's click
//   3  with analytics alone: nothing that needs the yes to advertising
//   4  after a yes taken back from the footer: the cookies and Koott's own ids are gone
// An older stored choice (v1) is asked again. Each state's names and counts are written to the
// test's output folder (cookie-evidence.json).

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { stubVendors } from './vendor-stubs.mjs';

const PAGES = ['/', '/anxiety-treatment', `/service-page/${THERAPIST_SLUG}`];
const OURS = ['koott_aid', 'koott_ft', 'koott_geo', 'koott_sid', 'koott_st'];
const VENDORS = /^(_ga|_gcl_|_gac_|_fb|ph_)/;

// PostHog records nothing from a browser that says it is automated.
test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' });

/** A first visit; `stored`: a choice made before; `country`: where CloudFront says it is from. */
async function visit(context, baseURL, { stored, country = null } = {}) {
  await context.route('**/api/geo', (route) => route.fulfill({ json: { country } }));
  await context.clock.install({ time: FIXED_NOW_MS });
  await context.addInitScript((choice) => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    sessionStorage.setItem('koott_splash_seen', '1');
    if (choice && !localStorage.getItem('koott_consent')) localStorage.setItem('koott_consent', JSON.stringify(choice));
  }, stored);
  const api = await installMockBackend(context, { appOrigin: baseURL });
  const vendors = await stubVendors(context);
  const posthog = [];
  await context.route(/\/posthog\//, (route) => {
    const { pathname } = new URL(route.request().url());
    posthog.push(pathname.split('/')[2]);
    return route.fulfill(/\.js$/.test(pathname) ? { contentType: 'application/javascript', body: '' } : { json: {} });
  });
  const outside = [];
  context.on('request', (r) => {
    const { hostname } = new URL(r.url());
    if (hostname && !/^(localhost|127\.0\.0\.1)$/.test(hostname)) outside.push(hostname);
  });
  const page = await context.newPage();
  return { api, vendors, posthog, outside, page };
}

const banner = (page) => page.getByRole('dialog', { name: 'Cookie choices' });
const press = (page, name) => banner(page).getByRole('button', { name, exact: true }).click();
/** The page's own timers and requests get this long to send something they should not. */
const settle = (page, ms = 4000) => page.waitForTimeout(ms);
const sentTo = (api, path) => api.requests.filter((r) => r.method === 'POST' && r.path === path).map((r) => r.body);

/** Every cookie and stored value there is, by name. */
async function stored(page) {
  const cookies = (await page.context().cookies()).map((c) => c.name);
  const storage = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  return [...cookies, ...storage].filter((n) => n !== 'koott_splash_seen').sort();
}
/** Names and counts, never values. */
async function evidence({ api, vendors, posthog, page }) {
  const count = (names) => names.reduce((all, n) => ({ ...all, [n]: (all[n] || 0) + 1 }), {});
  return {
    vendors: count(vendors.log.map((r) => r.host)),
    posthog: count(posthog),
    koott: { events: sentTo(api, '/analytics/events').length, consent: sentTo(api, '/analytics/consent').length },
    stored: await stored(page),
  };
}
const write = (info, name, facts) => fs.writeFileSync(info.outputPath('cookie-evidence.json'), JSON.stringify({ name, ...facts }, null, 1));

/** Criterion 2: nothing asked for, sent or stored but the choice itself. */
async function expectNothing(v, { choice = false } = {}) {
  expect(v.vendors.log.map((r) => r.host)).toEqual([]);
  expect(v.posthog).toEqual([]);
  expect(sentTo(v.api, '/analytics/events')).toEqual([]);
  expect(v.outside.filter((h) => /youtube|ytimg/.test(h))).toEqual([]);
  expect(await stored(v.page)).toEqual(choice ? ['koott_consent'] : []);
}

test('no choice: nothing is asked for, sent or stored, and the banner stays through pages, scrolling and Escape', async ({ context, baseURL }, info) => {
  const v = await visit(context, baseURL);
  for (const path of PAGES) {
    await v.page.goto(`${path}?gclid=TestClick1`);
    await expect(banner(v.page)).toBeVisible();
    expect(await v.page.locator('link[href*="google"], link[href*="facebook"], link[href*="youtube"]').count(), 'connection hints').toBe(0);
    await v.page.mouse.wheel(0, 900);
    await v.page.keyboard.press('Escape');
    await settle(v.page);
    await expect(banner(v.page)).toBeVisible();
    await expectNothing(v);
  }
  // On to another page without a reload: still there.
  await v.page.locator('[data-site-footer] a[href="/refundpolicy"]').click();
  await expect(v.page).toHaveURL(/\/refundpolicy$/);
  await expect(banner(v.page)).toBeVisible();
  // Leaving sends nothing either.
  await v.page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
  await settle(v.page, 1000);
  await expectNothing(v);
  expect(sentTo(v.api, '/analytics/consent')).toEqual([]);
  write(info, 'no choice', await evidence(v));
});

test('from India: no banner, every platform on, and turned off for good under "Cookie settings"', async ({ context, baseURL }, info) => {
  const v = await visit(context, baseURL, { country: 'IN' });
  await v.page.goto('/?gclid=TestClick1');
  await expect.poll(() => new Set(v.vendors.log.map((r) => r.host)).size).toBeGreaterThan(1);
  await expect.poll(() => sentTo(v.api, '/analytics/events').length).toBeGreaterThan(0);
  await settle(v.page);
  await expect(banner(v.page)).toHaveCount(0);
  expect(await stored(v.page)).toEqual(expect.arrayContaining([...OURS, 'koott_notice']));
  expect(sentTo(v.api, '/analytics/consent')).toEqual([]); // nobody chose anything
  await v.page.locator('[data-site-footer]').getByRole('button', { name: 'Cookie settings' }).click();
  for (const name of ['Analytics', 'Advertising']) {
    await expect(banner(v.page).getByRole('checkbox', { name })).toBeChecked();
    await banner(v.page).getByText(name, { exact: true }).click();
  }
  await settle(v.page);
  await press(v.page, 'Save choices');
  await expect(banner(v.page)).toHaveCount(0);
  const sent = () => [v.vendors.log.length, v.posthog.length, sentTo(v.api, '/analytics/events').length];
  const before = sent();
  await v.page.goto('/faq');
  await settle(v.page);
  expect(sent()).toEqual(before);
  await expect(banner(v.page)).toHaveCount(0);
  expect((await stored(v.page)).filter((n) => !n.startsWith('__ph_opt_in_out_'))).toEqual(['koott_consent']);
  expect(sentTo(v.api, '/analytics/consent').map((r) => [r.analytics, r.advertising, r.source])).toEqual([[false, false, 'settings']]);
  write(info, 'India', await evidence(v));
});

test('HR at work: the banner does not ask there, and with a yes from before no ad platform is told', async ({ context, baseURL }) => {
  const v = await visit(context, baseURL);
  await signIn(v.page, 'hr');
  const open = async () => { await v.page.goto('/hr'); await expect(v.page.getByRole('heading', { level: 1 }).first()).toBeVisible(); await settle(v.page); };
  await open();
  await expect(banner(v.page)).toHaveCount(0);
  await v.page.evaluate((c) => localStorage.setItem('koott_consent', JSON.stringify(c)), { analytics: true, advertising: true, version: 'v2', at: new Date(FIXED_NOW_MS).toISOString() });
  await open();
  expect(v.vendors.log.map((r) => r.host)).toEqual([]);
  expect(sentTo(v.api, '/analytics/events')).toEqual([]);
  // The same browser on a public page: there the yes counts, so the silence above says something.
  await v.page.goto('/about-us');
  await expect.poll(() => v.vendors.log.length).toBeGreaterThan(0);
});

test('"Only necessary": the same on every later page and visit, and it does not ask again', async ({ context, baseURL }, info) => {
  const v = await visit(context, baseURL);
  await v.page.goto('/?gclid=TestClick1');
  const [no, yes] = await Promise.all(['Only necessary', 'Accept all'].map(async (name) => {
    const button = banner(v.page).getByRole('button', { name, exact: true });
    const { width, height } = await button.boundingBox();
    return { width, height, look: await button.evaluate((el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.color, s.fontSize, s.fontWeight, s.boxShadow, s.borderColor]; }) };
  }));
  expect(no).toEqual(yes); // one kind, one size
  await press(v.page, 'Only necessary');
  await expect(banner(v.page)).toHaveCount(0);
  for (const path of PAGES) {
    await v.page.goto(`${path}?gclid=TestClick1`);
    await settle(v.page);
    await expect(banner(v.page)).toHaveCount(0);
    await expectNothing(v, { choice: true });
  }
  // The next visit, in a new tab.
  await context.clock.setSystemTime(FIXED_NOW_MS + 3 * 86_400_000);
  const first = v.page;
  v.page = await context.newPage();
  await v.page.goto('/');
  await settle(v.page);
  await expect(banner(v.page)).toHaveCount(0);
  await expectNothing(v, { choice: true });
  await first.close();
  const records = sentTo(v.api, '/analytics/consent');
  expect(records).toHaveLength(1);
  expect(records[0]).toMatchObject({ analytics: false, advertising: false, version: 'v2', source: 'banner' });
  write(info, 'refused', await evidence(v));
});

/** From an ad to two more pages without a reload, with no choice made. */
async function arriveAndLookAround(v) {
  await v.page.goto('/?gclid=TestClick1&utm_source=google&utm_medium=cpc');
  await v.page.evaluate(() => { window.__samePage = true; });
  for (const path of ['/refundpolicy', '/terms-and-conditions']) {
    await v.page.locator(`[data-site-footer] a[href="${path}"]`).first().click();
    await expect(v.page).toHaveURL(new RegExp(`${path}$`));
  }
  await settle(v.page);
  await expectNothing(v);
  expect(await v.page.evaluate(() => window.__samePage)).toBe(true);
}
/** The waiting events arrived once, with the page and the click the visit began with. */
async function expectArrivalKept(v) {
  const views = () => sentTo(v.api, '/analytics/events').flatMap((b) => b.events).filter((e) => e.name === 'page_view');
  await expect.poll(() => views().length).toBeGreaterThan(0);
  await settle(v.page);
  expect(views().map((e) => e.path)).toEqual(['/', '/refundpolicy', '/terms-and-conditions']);
  expect(new Set(views().map((e) => e.id)).size).toBe(3);
  for (const { context } of sentTo(v.api, '/analytics/events')) {
    expect(context).toMatchObject({ landingPath: '/', touch: { gclid: 'TestClick1', utm_source: 'google' }, first: { gclid: 'TestClick1' } });
  }
  expect(await stored(v.page)).toEqual(expect.arrayContaining(OURS));
}

test('"Accept all" on the third page: what waited goes once, with the arrival page and the ad\'s click', async ({ context, baseURL }, info) => {
  const v = await visit(context, baseURL);
  await arriveAndLookAround(v);
  await press(v.page, 'Accept all');
  await expectArrivalKept(v);
  const cookie = async (name) => (await context.cookies()).find((c) => c.name === name)?.value;
  await expect.poll(() => cookie('_gcl_aw')).toBe('GCL.1.TestClick1'); // the later sale can be tied to the ad
  expect(await stored(v.page)).toEqual(expect.arrayContaining(['_ga', '_gcl_au']));
  expect(v.posthog.length).toBeGreaterThan(0);
  write(info, 'accepted', await evidence(v));
});

test('analytics alone: the arrival is kept, and nothing that needs the yes to advertising starts', async ({ context, baseURL }, info) => {
  const v = await visit(context, baseURL);
  await arriveAndLookAround(v);
  await press(v.page, 'Choose');
  await expect(banner(v.page).getByRole('checkbox', { name: /Analytics/ })).not.toBeChecked();
  await expect(banner(v.page).getByRole('checkbox', { name: /Advertising/ })).not.toBeChecked();
  await banner(v.page).getByText('Analytics', { exact: true }).click();
  await press(v.page, 'Save choices');
  await expectArrivalKept(v);
  await v.page.goto('/');
  await settle(v.page);
  expect(v.vendors.advertising()).toEqual([]);
  expect(v.vendors.meta()).toEqual([]);
  expect((await stored(v.page)).filter((n) => /^(_gcl_|_gac_|_fb)/.test(n))).toEqual([]);
  expect(sentTo(v.api, '/analytics/consent')[0]).toMatchObject({ analytics: true, advertising: false, source: 'banner' });
  write(info, 'analytics only', await evidence(v));
});

test('"Cookie settings" at the foot of the page: a yes taken back removes the cookies and Koott\'s ids, and nothing more is sent', async ({ context, baseURL }, info) => {
  const v = await visit(context, baseURL);
  await v.page.goto('/');
  await press(v.page, 'Accept all');
  await v.page.goto('/'); // the pixel joins at the next page
  await expect.poll(async () => (await stored(v.page)).filter((n) => VENDORS.test(n)).map((n) => n.replace(/_phc.*/, '')))
    .toEqual(expect.arrayContaining(['_fbp', '_ga', '_gcl_au', 'ph']));
  expect(await stored(v.page)).toEqual(expect.arrayContaining(OURS));
  const link = v.page.locator('[data-site-footer]').getByRole('button', { name: 'Cookie settings' });
  await link.click();
  for (const name of ['Analytics', 'Advertising']) {
    const box = banner(v.page).getByRole('checkbox', { name: new RegExp(name) });
    await expect(box).toBeChecked(); // the present choice
    await banner(v.page).getByText(name, { exact: true }).click();
    await expect(box).not.toBeChecked();
  }
  await settle(v.page); // what was already under way
  await press(v.page, 'Save choices');
  await expect(banner(v.page)).toHaveCount(0);
  await expect(link).toBeFocused();
  const sent = () => [v.vendors.log.length, v.posthog.length, sentTo(v.api, '/analytics/events').length];
  const before = sent();
  // The same page load (every tag is still there), then a new one.
  await v.page.locator('[data-site-footer] a[href="/refundpolicy"]').click();
  await expect(v.page).toHaveURL(/\/refundpolicy$/);
  await settle(v.page);
  await v.page.goto('/');
  await settle(v.page);
  expect(sent()).toEqual(before);
  // Only the choice, and PostHog's own note of the no.
  expect((await stored(v.page)).filter((n) => !n.startsWith('__ph_opt_in_out_'))).toEqual(['koott_consent']);
  expect(sentTo(v.api, '/analytics/consent').map((r) => [r.analytics, r.advertising, r.source])).toEqual([[true, true, 'banner'], [false, false, 'settings']]);
  // Under the id of the yes, so that koott-b finds the no for a payment not told to Meta yet (6.1).
  expect(new Set(sentTo(v.api, '/analytics/consent').map((r) => r.anonymousId)).size).toBe(1);
  write(info, 'withdrawn', await evidence(v));
});

test('a choice stored by the old default (v1) is asked again, and the new one is stored as v2', async ({ context, baseURL }) => {
  const v = await visit(context, baseURL, { stored: { analytics: true, advertising: false, version: 'v1', at: FIXED_NOW_MS - 1 } });
  await context.addCookies([{ name: 'koott_aid', value: '11111111-1111-4111-8111-111111111111', url: baseURL }]);
  await v.page.goto('/');
  await expect(banner(v.page)).toBeVisible();
  await settle(v.page);
  await expectNothing(v, { choice: true }); // the old choice, still as it was, and nothing else
  await press(v.page, 'Only necessary');
  expect(await v.page.evaluate(() => JSON.parse(localStorage.getItem('koott_consent')))).toMatchObject({ analytics: false, advertising: false, version: 'v2' });
  await v.page.reload();
  await settle(v.page);
  await expect(banner(v.page)).toHaveCount(0);
});
