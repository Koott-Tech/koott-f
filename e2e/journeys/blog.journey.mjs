// The blog on the 12 Dec design (story 6.2), on the production build and the
// mock's blog (fixtures/blog.mjs, koott-b 6.4's shapes), at 390 and 1280:
//
//   /blog: the topics (each to /blog?topic=<slug>), "View more" opening every
//   category, the editor's pick, twenty latest posts (koott.in's page size), the
//   pages (1 current; koott.in's /blog/page/2 marks 2 and is its own canonical
//   with rel prev; the old ?page=2 moves there; past the end or a bad number is
//   a 404, D6.2); the search (results as you type, its no-match line);
//   a topic's posts under its name; a topic koott-b fails on shows the error
//   line and Try again. axe on the hub.
//   A post: one h1, Written by and Verified by, the contents list's anchors,
//   key points after the opening paragraph, the Talk to a psychologist band,
//   both people's cards, Keep reading (two posts). axe on the post. A post
//   koott-b fails on shows the site's error screen with Try again.
//   A category and an author page: their rows; axe on each.
// Every test records 0 CSP violations and no call without a fixture.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const POST = '/post/anxiety-vs-stress-whats-the-difference';
const ERROR_LINE = "We couldn't load this. Try again, or chat with us.";
const canonical = (page) => page.locator('link[rel="canonical"]').getAttribute('href');
const latest = (page) => page.getByRole('region', { name: 'Latest articles' }).getByRole('link');

for (const width of [390, 1280]) {
  test.describe(`blog at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`the hub at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/blog');

      await test.step('the hero, the topics and View more', async () => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('കൂട്ടക്ഷരങ്ങൾ Mental Health Updates for Kerala');
        await expect(page.getByRole('img', { name: 'കൂട്ടക്ഷരങ്ങൾ' })).toBeVisible();
        const topics = page.getByRole('region', { name: 'Browse by topic' });
        await expect(topics.getByRole('link', { name: 'Anxiety and stress' })).toHaveAttribute('href', '/blog?topic=anxiety-and-stress');
        await expect(topics.getByRole('link', { name: 'Relationships' })).toBeVisible();
        const sleep = page.locator('#blog-all-categories').getByRole('link', { name: 'Sleep', exact: true });
        await expect(sleep).toBeHidden();
        await page.getByRole('button', { name: 'View more' }).click();
        await expect(sleep).toBeVisible();
        await expect(page.locator('#blog-all-categories a').first()).toBeFocused();
        await expect(page.getByRole('button', { name: 'View more' })).toHaveCount(0);
      });

      await test.step("the editor's pick, twenty latest posts and the pages", async () => {
        await expect(page.getByRole('heading', { level: 3, name: /^Anxiety vs stress/ })).toBeVisible();
        await expect(page.getByText('By Adheeba Beevi BK, 30 Nov 2026')).toBeVisible();
        await expect(latest(page)).toHaveCount(20);
        const pages = page.getByRole('navigation', { name: 'Pages' });
        await expect(pages.getByRole('link')).toHaveText(['1', '2', '3', '7']);
        await expect(pages.getByRole('link', { name: 'Page 1', exact: true })).toHaveAttribute('aria-current', 'page');
        expect(await canonical(page)).toMatch(/\/blog$/);
      });

      await test.step('axe: the hub', async () => {
        const record = await scanScreen(page, `Blog hub @${width}`);
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      await test.step('/blog/page/2 is its own page; ?page=2 moves there; past the end or a bad number is a 404', async () => {
        await page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: 'Page 2', exact: true }).click();
        await expect(page).toHaveURL(/\/blog\/page\/2$/);
        await expect(page.getByRole('link', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');
        expect(await canonical(page)).toMatch(/\/blog\/page\/2$/);
        expect(new URL(await page.locator('link[rel="prev"]').getAttribute('href'), 'http://x').pathname).toBe('/blog');
        await expect(page.getByRole('region', { name: "Editor's pick" })).toHaveCount(0);
        await page.goto('/blog/page/7');
        await expect(page.getByRole('link', { name: 'Page 7', exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(latest(page)).toHaveCount(20);
        expect((await page.goto('/blog/page/8')).status()).toBe(404);
        expect((await page.goto('/blog/page/abc')).status()).toBe(404);
        await page.goto('/blog?page=3');
        await expect(page).toHaveURL(/\/blog\/page\/3$/);
      });

      await test.step('the search: results as you type, and its no-match line', async () => {
        await page.goto('/blog');
        const box = page.getByRole('searchbox', { name: 'Search articles' });
        await box.fill('ocd');
        const results = page.getByRole('region', { name: 'Search results' });
        await expect(results.getByRole('link', { name: /OCD or just being neat/ })).toBeVisible();
        await expect(page.getByRole('region', { name: 'Browse by topic' })).toHaveCount(0);
        await box.fill('zzzz');
        await expect(page.getByText('No articles match “zzzz”. Try another word, or browse the topics below.')).toBeVisible();
        await box.fill('');
        await expect(page.getByRole('region', { name: 'Browse by topic' })).toBeVisible();
      });

      await test.step('a topic lists its posts under its name; a failing one shows the error line', async () => {
        await page.goto('/blog?topic=ocd');
        await expect(page.getByRole('heading', { level: 2, name: 'OCD', exact: true })).toBeVisible();
        await expect(page.getByRole('region', { name: 'OCD', exact: true }).getByRole('link')).toHaveCount(2);
        expect(await canonical(page)).toMatch(/\/blog\?topic=ocd$/);
        await page.goto('/blog?topic=outage');
        await expect(page.getByRole('alert').filter({ hasText: ERROR_LINE })).toBeVisible();
        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(page.getByRole('alert').filter({ hasText: ERROR_LINE })).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`a post at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto(POST);

      await test.step('the head: crumbs, one h1, the people', async () => {
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText("Anxiety vs stress: what's the difference, and when should you worry?");
        const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
        await expect(crumbs.getByRole('link', { name: 'Anxiety' })).toHaveAttribute('href', '/blog/categories/anxiety');
        await expect(page.getByText('Written by', { exact: true })).toBeVisible();
        await expect(page.getByText('Verified by', { exact: true })).toBeVisible();
      });

      await test.step('the contents list jumps to its heading', async () => {
        const toc = page.getByRole('navigation', { name: 'This article includes' });
        await expect(toc.getByRole('link')).toHaveCount(5);
        await toc.getByRole('link', { name: 'When tension becomes a concern' }).click();
        await expect(page).toHaveURL(/#when-tension-becomes-a-concern$/);
        await expect(page.getByRole('heading', { level: 2, name: 'When tension becomes a concern' })).toBeInViewport();
      });

      await test.step('key points, the band, the people, Keep reading', async () => {
        await expect(page.getByRole('complementary', { name: 'Key points' }).getByRole('listitem')).toHaveCount(3);
        await expect(page.getByRole('link', { name: 'Talk to a psychologist' })).toHaveAttribute('href', '/book-malayali-psychologists');
        await expect(page.getByRole('link', { name: 'Written by Adheeba Beevi BK' })).toHaveAttribute('href', '/members-area/adheeba-beevi-bk/profile');
        await expect(page.getByRole('link', { name: 'Verified by Dr. Aswathy Usha Raman' })).toBeVisible();
        await expect(page.getByRole('region', { name: 'Keep reading' }).getByRole('link')).toHaveCount(2);
      });

      await test.step('axe: the post', async () => {
        const record = await scanScreen(page, `Blog post @${width}`);
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      await test.step('a post koott-b fails on: the error screen with Try again', async () => {
        await page.goto('/post/outage-post');
        await expect(page.getByRole('alert').first()).toBeVisible();
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`a category and an author at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/blog/categories/anxiety');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('കൂട്ടക്ഷരങ്ങൾ Mental Health Updates for Kerala');
      await expect(page.getByRole('heading', { level: 2, name: 'Anxiety' })).toBeVisible();
      await expect(page.locator('main').getByRole('link', { name: /How to stop overthinking/ })).toBeVisible();
      const category = await scanScreen(page, `Blog category @${width}`);
      expect(category.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);

      await page.goto('/members-area/adheeba-beevi-bk/profile');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adheeba Beevi BK');
      await expect(page.getByText('Counselling Psychologist')).toBeVisible();
      const author = await scanScreen(page, `Blog author @${width}`);
      expect(author.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
