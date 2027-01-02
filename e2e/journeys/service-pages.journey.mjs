// The service pages (story 7.1): the 45 condition pages, the 21 ported pages
// and /assessments, /better-parenting, as the server sends them (JavaScript
// off), against the SEO parity fixture (live koott.in's values): title,
// description, canonical, h1 text, Open Graph, Twitter, JSON-LD types, FAQ
// count and phones, at zero differences outside the fixture's held items; a
// condition page's HTML also holds a therapist from the mock.
// Then, at 390 and 1280: the anxiety page (the checklist, a FAQ, a card's Book
// → booking, "View Therapist" → the listing with ?concern=anxiety),
// Kochi's therapists, and Dubai's hospital accordion, each scanned with axe.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { extractParity, parityDiffs, withOwnPictures } from '../seo/parity.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const FIXTURE = JSON.parse(fs.readFileSync(new URL('../seo/fixtures/service-pages-parity.json', import.meta.url), 'utf8'));
const OWN_PICTURES = JSON.parse(fs.readFileSync(new URL('../../src/data/ownPictures.json', import.meta.url), 'utf8'));
const ROOT = '[data-k-skin="dec12"]';

test('the 68 pages as the server sends them match the parity fixture (live koott.in)', async ({ request }) => {
  expect(FIXTURE.pages).toHaveLength(68);
  const diffs = [];
  for (const want of FIXTURE.pages) {
    const res = await request.get(want.url, { maxRedirects: 0 });
    if (res.status() !== 200) { diffs.push(`${want.url}: status ${res.status()}`); continue; }
    const html = await res.text();
    const got = extractParity(html);
    // A condition page carries its therapists in the server HTML. Since D6.3 they are the ones
    // whose Concerns match the page (else any), so the first need not be Meera Nair.
    if (got.ldTypes.includes('MedicalWebPage') && !html.includes('data-therapist-card')) diffs.push(`${want.url}: no therapist card in the server HTML`);
    const held = want.held || {};
    for (const d of parityDiffs(withOwnPictures(want, OWN_PICTURES), got)) {
      if (!Object.keys(held).some((field) => d.startsWith(`${field}:`))) diffs.push(`${want.url} ${d}`);
    }
  }
  expect(diffs, 'differences from the parity fixture').toEqual([]);
});

test('the service pages wear no legacy layer and keep their one h1 without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/anxiety-treatment', '/best-psychologist-in-kochi', '/business']) {
    await page.goto(path);
    await expect(page.locator(ROOT)).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  }
  await context.close();
});

for (const width of [390, 1280]) {
  test.describe(`service pages at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`anxiety: checklist, FAQ, Book → booking, View Therapist → the listing at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });

      await test.step('the page: one h1, the breadcrumb, the therapists in booking order', async () => {
        expect((await page.goto('/anxiety-treatment')).status()).toBe(200);
        await expect(page.locator('html')).not.toHaveClass(/\blegacy\b/);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Best online counselling for Anxiety Treatment in Malayalam');
        await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Anxiety');
        await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
        await scanScreen(page, `Service page · anxiety @${width}`, { include: ROOT });
      });

      await test.step('the checklist: three ticks give the page\'s result and Book a session', async () => {
        const list = page.getByRole('list', { name: /Common Signs/ });
        await list.scrollIntoViewIfNeeded();
        const boxes = list.getByRole('checkbox');
        await boxes.nth(0).check();
        await expect(page.getByText(/^You ticked 1 of \d+\./)).toBeVisible();
        await boxes.nth(1).check();
        await boxes.nth(2).check();
        await expect(page.getByRole('main').getByRole('link', { name: 'Book a session', exact: true })).toBeVisible();
      });

      await test.step('a FAQ opens and closes', async () => {
        const faq = page.locator('section[aria-labelledby="faq-title"]');
        const q = faq.getByRole('button').first();
        await q.scrollIntoViewIfNeeded();
        await q.click();
        await expect(q).toHaveAttribute('aria-expanded', 'true');
        await q.click();
        await expect(q).toHaveAttribute('aria-expanded', 'false');
      });

      await test.step('"View Therapist" opens the listing with the concern', async () => {
        const link = page.getByRole('link', { name: 'View Therapist', exact: true });
        await expect(link).toHaveAttribute('href', '/book-malayali-psychologists?concern=anxiety');
      });

      await test.step('a card\'s Book now, signed out, opens booking with nothing asked first; Back returns', async () => {
        const book = page.locator('[data-therapist-card]').first().getByRole('link', { name: 'Book now' });
        const href = await book.getAttribute('href');
        await book.scrollIntoViewIfNeeded();
        await book.click();
        await expect(page).toHaveURL((u) => u.pathname === new URL(href, u).pathname && u.pathname.startsWith('/book/'));
        await expect(page.getByRole('heading', { name: 'What kind of session?' })).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0); // the number comes after the plan (31 Dec)
        await page.goBack();
        await expect(page).toHaveURL((u) => u.pathname === '/anxiety-treatment');
      });

      await test.step('View Therapist reaches the listing', async () => {
        await page.getByRole('link', { name: 'View Therapist', exact: true }).click();
        await expect(page).toHaveURL((u) => u.pathname === '/book-malayali-psychologists' && u.searchParams.get('concern') === 'anxiety');
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`Kochi and Dubai: the city frame, the therapists, the hospital accordion at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });

      await test.step('Kochi: one h1, the therapists under the page\'s heading, the WhatsApp band', async () => {
        expect((await page.goto('/best-psychologist-in-kochi')).status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Online Psychologist in Kochi/);
        await expect(page.getByRole('heading', { level: 2, name: 'Talk to someone who understands what you’re going through.' })).toBeVisible();
        await expect(page.locator('[data-therapist-card]').first()).toBeVisible();
        await expect(page.getByRole('link', { name: 'Chat', exact: true })).toHaveAttribute('href', 'https://wa.me/918606040400');
        await expect(page.getByText('September 8 (06:00)')).toHaveCount(0);
        await scanScreen(page, `Service page · Kochi @${width}`, { include: ROOT });
      });

      await test.step('Dubai: a hospital row opens to its maps link; the helplines are call links', async () => {
        expect((await page.goto('/malayalam-online-counselling-in-dubai')).status()).toBe(200);
        const row = page.getByRole('button', { name: 'Rashid Hospital' });
        await row.scrollIntoViewIfNeeded();
        await expect(row).toHaveAttribute('aria-expanded', 'false');
        await row.click();
        await expect(row).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('link', { name: 'Open in Google Maps' }).first()).toBeVisible();
        await expect(page.getByRole('link', { name: /800-111/ })).toHaveAttribute('href', 'tel:800111');
        await expect(page.getByText('To play, press and hold the enter key.', { exact: false })).toHaveCount(0);
        await scanScreen(page, `Service page · Dubai @${width}`, { include: ROOT });
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
