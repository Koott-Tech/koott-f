// Story 7.2: the Concerns hub at /counselling and the CMS service pages.
//
// As the server sends them (JavaScript off): the hub's one h1 and its rows to
// the condition pages, /assessments and /better-parenting with their published
// pages listed (200, no redirect, their own canonical), one CMS page under each
// (200, the CMS title as the h1) and an unknown slug (404); a CMS page's HTML is
// the same with a session cookie as without (AD-5).
// Then, at 390 and 1280: the hub (search "sleep", tap the row → the condition
// page) and the assessment page (a card's Book → booking; the profile
// link), each scanned with axe.

import { expect, test } from '@playwright/test';
import { SESSION_COOKIE } from '../support/mock/session.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const ROOT = '[data-k-skin="dec12"]';

/** The template root's markup in a server answer, nonces aside. */
const rootOf = (html) => {
  const at = html.indexOf('data-k-skin="dec12"');
  const end = html.indexOf('<footer', at);
  return html.slice(at, end > at ? end : undefined).replace(/\snonce="[^"]*"/g, '');
};

test('the hub and the CMS pages as the server sends them', async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();

  await test.step('/counselling: one h1 "All conditions", the rows link to condition pages', async () => {
    expect((await page.goto('/counselling')).status()).toBe(200);
    await expect(page.locator(ROOT)).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All conditions');
    await expect(page.getByRole('heading', { level: 2, name: "What's on your mind?" })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/counselling$/);
    await expect(page).toHaveTitle('All Conditions | Online Counselling in Malayalam | Koott');
    const hrefs = await page.locator(`${ROOT} a[href^="/"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs).toContain('/sleep-disorder-treatment');
    expect(hrefs).toContain('/book-malayali-psychologists?concern=loneliness');
    expect(hrefs.filter((h) => h.startsWith('/conditions/'))).toEqual([]);
  });

  for (const [index, h1, label, item] of [
    ['/assessments', 'Psychological assessments that point somewhere', 'Available assessments', '/assessments/adhd-assessment'],
    ['/better-parenting', 'Support for the part of parenting nobody hands you a manual for', 'Parenting programmes', '/better-parenting/calm-mornings'],
  ]) {
    await test.step(`${index}: 200, no redirect, its h1 and canonical, its published pages listed`, async () => {
      const res = await request.get(index, { maxRedirects: 0 });
      expect(res.status()).toBe(200);
      expect((await page.goto(index)).status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${index}$`));
      await expect(page.getByRole('list', { name: label }).getByRole('link')).toHaveCount(1);
      await expect(page.getByRole('list', { name: label }).getByRole('link')).toHaveAttribute('href', item);
    });
  }

  for (const [path, h1] of [
    ['/assessments/adhd-assessment', 'ADHD assessment for children'],
    ['/better-parenting/calm-mornings', 'Calm mornings with young children'],
  ]) {
    await test.step(`${path}: 200, the CMS title as the h1, the same HTML signed in or not`, async () => {
      expect((await page.goto(path)).status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://www.koott.in${path}`);
      const plain = await (await request.get(path)).text();
      const withCookie = await (await request.get(path, { headers: { cookie: `${SESSION_COOKIE}=e2e-token` } })).text();
      expect(rootOf(withCookie)).toBe(rootOf(plain));
    });
  }

  await test.step('an unknown slug is a 404 under each', async () => {
    expect((await request.get('/assessments/no-such-page-e2e')).status()).toBe(404);
    expect((await request.get('/better-parenting/no-such-page-e2e')).status()).toBe(404);
  });

  await context.close();
});

for (const width of [390, 1280]) {
  test.describe(`hub and CMS pages at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`the Concerns hub: search "sleep", tap the row → the condition page at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });

      await test.step('the hub: its headline, the start-here cards, the topics', async () => {
        expect((await page.goto('/counselling')).status()).toBe(200);
        await expect(page.locator('html')).not.toHaveClass(/\blegacy\b/);
        await expect(page.getByRole('heading', { level: 2, name: "What's on your mind?" })).toBeVisible();
        await expect(page.getByRole('list', { name: 'People often start here' })).toBeVisible();
        await expect(page.getByRole('region', { name: 'Feelings' })).toBeVisible();
        await scanScreen(page, `Concerns hub @${width}`, { include: ROOT });
      });

      await test.step('typing "sleep" leaves the sleep row; nothing matching shows the WhatsApp line', async () => {
        const box = page.getByRole('searchbox', { name: 'Search concerns' });
        await box.fill('zzzz');
        await expect(page.getByText(/Nothing matches that yet/)).toBeVisible();
        await expect(page.getByRole('link', { name: 'Chat on WhatsApp' }).first()).toHaveAttribute('href', /^https:\/\/wa\.me\//);
        await box.fill('sleep');
        const rows = page.getByRole('region', { name: 'Browse by topic' }).getByRole('link');
        await expect(rows).toHaveCount(1);
        await expect(rows).toHaveText('Sleep Disorder');
        await scanScreen(page, `Concerns hub · search @${width}`, { include: ROOT });
        await rows.click();
        await expect(page).toHaveURL((u) => u.pathname === '/sleep-disorder-treatment');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`an assessment page: Book → booking, the profile link at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });

      await test.step('the page: the CMS h1, the card with its form link, the therapists', async () => {
        expect((await page.goto('/assessments/adhd-assessment')).status()).toBe(200);
        await expect(page.locator('html')).not.toHaveClass(/\blegacy\b/);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('ADHD assessment for children');
        await expect(page.getByRole('link', { name: /Book Assessment Now/ })).toHaveAttribute('href', /^https:\/\/docs\.google\.com\/forms\//);
        await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
        await scanScreen(page, `CMS page · assessment @${width}`, { include: ROOT });
      });

      await test.step('a card\'s profile link goes to /service-page/<slug>', async () => {
        const card = page.locator('[data-therapist-card]').first();
        const profile = card.getByRole('link', { name: /View Profile/ });
        await expect(profile).toHaveAttribute('href', /^\/service-page\//);
      });

      await test.step('a card\'s Book now, signed out, opens booking with nothing asked first', async () => {
        const book = page.locator('[data-therapist-card]').first().getByRole('link', { name: 'Book now' });
        const href = await book.getAttribute('href');
        await book.scrollIntoViewIfNeeded();
        await book.click();
        await expect(page).toHaveURL((u) => u.pathname === new URL(href, u).pathname && u.pathname.startsWith('/book/'));
        await expect(page.getByRole('heading', { name: 'What kind of session?' })).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0); // the number comes after the plan (31 Dec)
      });

      await test.step('the better-parenting page draws too', async () => {
        expect((await page.goto('/better-parenting/calm-mornings')).status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calm mornings with young children');
        await scanScreen(page, `CMS page · better parenting @${width}`, { include: ROOT });
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
