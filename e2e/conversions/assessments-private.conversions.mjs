// Story 5.1 in a real browser, on this suite's build: indexing on, Google, Meta and PostHog
// on with made-up ids. PostHog's requests go through the site's own /posthog rewrite to a
// stand-in on this machine (posthog-to-localhost.mjs), which switches on everything PostHog's
// settings page can: web vitals, heatmaps, dead clicks, exceptions, logs, feature flags.
//
//   1  no answer, no detail, and not even which assessment or condition page it was reaches
//      PostHog, Google, Meta, the console, the address bar or the browser's storage
//   2  with indexing on, the three pages are still noindex and in no list

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { startJourney } from '../journeys/support/journey.mjs';
import { ASSESSMENTS, PERSON, button, toReview } from '../journeys/support/assessments.mjs';
import { posthogLog } from './posthog-stub.mjs';
import { stubVendors } from './vendor-stubs.mjs';

const CONDITION = '/anxiety-treatment?utm_source=google&utm_term=panic+attack+help&utm_content=worry';
const WHERE = /dass|kalyana|big-five|stress scale|anxiety|panic|worry/i;
const DETAILS = [PERSON.name, PERSON.email, PERSON.phone, PERSON.dob, 'Zebrafinch', 'Partner B', PERSON.sex];

test.describe('what leaves', () => {
  // One stand-in with one log. PostHog records nothing from a browser that says it is automated.
  test.describe.configure({ mode: 'serial' });
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' });

  for (const slug of ['dass-21', 'kalyana-raman']) {
    test(`${slug}: no answer, no detail and no name of the page`, async ({ page, baseURL }) => {
      await posthogLog.clear();
      const logged = [];
      const requests = [];
      const addresses = [];
      page.on('console', (m) => logged.push(m.text()));
      page.on('request', (r) => requests.push({ url: r.url(), body: r.postData() ?? '' }));
      page.on('framenavigated', (f) => addresses.push(f.url()));
      const { api } = await startJourney(page, { baseURL });
      const vendors = await stubVendors(page);
      // The site answers /posthog/e/ with a 308 to /posthog/e, which browsers follow; Playwright
      // loses a keepalive request there while it routes a page, so it is asked without the hop.
      await page.route(/\/posthog\/e\/(\?|$)/, (route) => route.continue({ url: route.request().url().replace('/posthog/e/', '/posthog/e') }));
      await page.addInitScript((at) => {
        Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
        Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
        localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: true, version: 'v1', at }));
      }, FIXED_NOW_MS);
      const events = async (name) => (await posthogLog.events()).filter((e) => e.event === name);

      // From a condition page into the assessment, as a visitor's first two pages.
      await page.goto(CONDITION);
      await expect.poll(async () => (await events('$pageview')).length, { timeout: 30_000 }).toBeGreaterThan(0);
      await toReview(page, slug);
      api.state.switches.assessmentServerError = true;
      await button(page, 'Submit').click();
      await expect(page.getByRole('alert').filter({ hasText: 'Something went wrong' })).toBeVisible();
      api.state.switches.assessmentServerError = false;
      await button(page, 'Submit').click();
      await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
      // An error on the page, its address in the message; then PostHog's timers get their time.
      await page.evaluate(() => { queueMicrotask(() => { throw new Error(`Failed at ${window.location.href}`); }); });
      await expect.poll(async () => (await events('$exception')).length, { timeout: 20_000 }).toBeGreaterThan(0);
      await page.waitForTimeout(6000);
      const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
      // What is sent on leaving: said to the page while it is still there, because Playwright
      // loses a routed request of a page that has gone.
      await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
      await expect.poll(async () => (await events('$pageleave')).length).toBeGreaterThan(0);
      await page.goto('/jobs');
      await expect.poll(async () => (await events('$web_vitals')).some((e) => JSON.stringify(e).includes('/assessments')), { timeout: 20_000 }).toBe(true);
      await page.waitForTimeout(3000);

      // PostHog was told of the visit, so what follows is about something.
      const log = await posthogLog.requests();
      const all = await posthogLog.events();
      const paths = all.map((e) => e.properties?.$pathname);
      expect(paths).toEqual(expect.arrayContaining(['/topic', '/assessments', '/jobs']));
      expect(all.some((e) => e.properties?.$session_entry_url?.endsWith('/topic?utm_source=google'))).toBe(true);
      // Nothing it received names the page, headers and all; no cookie; no request past before_send.
      for (const r of log) {
        expect(r.text, `${r.method} ${r.path}`).not.toMatch(WHERE);
        for (const secret of DETAILS) expect(r.text, `${r.method} ${r.path}`).not.toContain(secret);
        expect(r.headers.cookie, r.path).toBeUndefined();
        expect(r.headers.referer, r.path).toBeUndefined();
      }
      expect(log.filter((r) => /flags|decide|logs/.test(r.path) && r.method === 'POST')).toEqual([]);
      // No tap on an assessment, as a click or as a point of a heatmap.
      expect(all.filter((e) => /autocapture|click/.test(e.event) && e.properties.$pathname === '/assessments')).toEqual([]);
      expect(JSON.stringify(all.map((e) => e.properties?.$heatmap_data))).not.toContain('/assessments');

      for (const r of vendors.log) for (const secret of DETAILS) expect(r.text).not.toContain(secret);
      expect(vendors.log.map((r) => r.text).join('\n')).not.toMatch(WHERE);

      const own = (r) => r.url.includes('/api/assessment-reports/');
      expect(requests.filter(own).length).toBeGreaterThanOrEqual(2);
      expect(api.requests.some((r) => r.path === '/analytics/events')).toBe(true);
      const elsewhere = JSON.stringify([logged, addresses, stored, requests.filter((r) => !own(r)), api.requests.filter((r) => !r.path.startsWith('/assessment-reports/')).map((r) => [r.path, r.query, r.body])]);
      for (const secret of DETAILS) expect(elsewhere).not.toContain(secret);
    });
  }
});

test('with indexing on: the three pages are noindex, in no sitemap and in no menu; the CMS pages are in both', async ({ page, baseURL, request }) => {
  await startJourney(page, { baseURL });
  const get = async (address) => {
    const res = await request.get(address);
    return { header: res.headers()['x-robots-tag'], html: await res.text() };
  };
  const ROBOTS = /<meta name="robots" content="([^"]*)"/;
  const { html: sitemap } = await get('/sitemap.xml');
  // Indexing is on: another assessment is listed and may be indexed.
  expect(sitemap).toContain('/assessments/adhd-assessment</loc>');
  const other = await get('/assessments/adhd-assessment');
  expect(other.header ?? '').not.toMatch(/noindex/);
  expect(other.html.match(ROBOTS)?.[1] ?? '').not.toMatch(/noindex/);
  for (const [slug, { title }] of Object.entries(ASSESSMENTS)) {
    const { html } = await get(`/assessments/${slug}`);
    expect(html.match(ROBOTS)?.[1]).toBe('noindex, nofollow');
    expect(html).toContain('<meta name="googlebot" content="noindex, nofollow"');
    expect(html).toContain(`<title>${title} | Koott</title>`);
    expect(html).not.toMatch(/href="\/assessments\/(big-five|dass-21|kalyana-raman)"/);
    expect(sitemap).not.toContain(`/assessments/${slug}`);
  }
  for (const address of ['/assessments', '/assessments/adhd-assessment']) {
    expect((await page.goto(address)).status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.locator('a[href^="/assessments/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h) => /big-five|dass-21|kalyana-raman/.test(h)))).toEqual([]);
  }
});
