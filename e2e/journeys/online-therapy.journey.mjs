// Online therapy v2 at /ad-malayalipsychologist (story 3.10, requirements 4, 5
// and 10), at 390 and 1280: the page answers with one h1 and the cards; a FAQ
// tab shows its own questions and a question opens; the Expertise chip opens
// the filter sheet and Apply opens the listing with the choice in its URL (Q4);
// "Find my therapist" reaches the listing; the server HTML is the same with and
// without the koott_session cookie (requirement 2). The page's own sections are scanned
// with axe (the shared cards are Home's and are scanned there).

import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const PATH = '/ad-malayalipsychologist';

for (const width of [390, 1280]) {
  test.describe(`Online therapy at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`the ad landing reaches the listing, its FAQ tabs and filter chips work at ${width}`, async ({ page, baseURL, request }) => {
      const { api } = await startJourney(page, { baseURL });

      await test.step('the server HTML is the same with and without the koott_session cookie', async () => {
        const html = (headers) => request.get(PATH, { headers })
          .then((r) => { expect(r.status()).toBe(200); return r.text(); })
          .then((h) => h.replace(/nonce="[^"]*"/g, 'nonce=""'));
        const [signedOut, signedIn] = await Promise.all([
          html({}),
          html({ cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` }),
        ]);
        expect(signedOut).toContain('data-therapist-card');
        expect((signedOut.match(/<h1[\s>]/g) || []).length).toBe(1);
        expect(signedOut === signedIn, 'the server HTML differs for a signed-in visitor').toBe(true);
      });

      await test.step('the page loads: one h1, three cards, the chips', async () => {
        const res = await page.goto(PATH);
        expect(res.status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Therapy in Malayalam, wherever you live');
        await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
        await expect(page.locator('[data-therapist-card]')).toHaveCount(3);
        await expect(page.getByRole('group', { name: 'Filters' }).getByRole('button'))
          // D8: the ad landing uses the site's one filter, so its chips are F3's.
          .toHaveText(['Filters', 'Concerns', 'Expertise', 'Language', 'Availability']);
        await scanScreen(page, `Online therapy @${width}`, { include: '[data-k-skin="dec12"] > :not(#therapists)' });
      });

      await test.step('a FAQ tab shows its questions; a question opens and closes', async () => {
        await page.getByRole('tab', { name: 'Cost' }).click();
        const panel = page.getByRole('tabpanel');
        await expect(panel.getByRole('button', { name: 'What does a session cost?' })).toHaveAttribute('aria-expanded', 'true');
        const q = panel.getByRole('button', { name: 'Do you offer packages?' });
        await q.click();
        await expect(q).toHaveAttribute('aria-expanded', 'true');
        await q.click();
        await expect(q).toHaveAttribute('aria-expanded', 'false');
      });

      await test.step('a topic chip brings its card into view', async () => {
        await page.getByRole('group', { name: 'Topics' }).getByRole('button', { name: 'Sleep' }).click();
        await expect(page.getByRole('group', { name: 'Topics' }).getByRole('button', { name: 'Sleep' })).toHaveAttribute('aria-pressed', 'true');
        // The Sleep card comes to the start of the row (left edge within the row's padding).
        const cardOffset = () => page.getByRole('link', { name: 'Explore sleep support' }).evaluate((a) => {
          const row = a.closest('[aria-label="Topic cards"]');
          const card = [...row.children].find((c) => c.contains(a));
          return Math.round(card.getBoundingClientRect().left - row.getBoundingClientRect().left);
        });
        await expect.poll(cardOffset).toBeLessThanOrEqual(64);
        await expect.poll(cardOffset).toBeGreaterThanOrEqual(0);
      });

      // D5.1: the old Expertise list is the Concerns pane (URL key `expertise` kept); Expertise is now role and degree.
      await test.step('the Concerns chip opens the sheet; Apply opens the listing with the filter in its URL', async () => {
        await page.getByRole('group', { name: 'Filters' }).getByRole('button', { name: 'Concerns' }).click();
        const sheet = page.getByRole('dialog', { name: 'Filters' });
        await expect(sheet).toBeVisible();
        await sheet.locator('label', { hasText: 'Anxiety disorders' }).click();
        await scanScreen(page, `Online therapy · filter sheet @${width}`, { include: '[role="dialog"]' });
        await sheet.getByRole('button', { name: 'Apply Filter' }).click();
        await page.waitForURL('**/book-malayali-psychologists?**');
        const url = new URL(page.url());
        expect(url.pathname).toBe('/book-malayali-psychologists');
        expect(url.searchParams.getAll('expertise')).toHaveLength(1);
      });

      await test.step('"Find my therapist" reaches the listing', async () => {
        await page.goto(PATH);
        await page.getByRole('link', { name: 'Find my therapist' }).click();
        await page.waitForURL('**/book-malayali-psychologists');
        await expect(page.getByText('Meera Nair').first()).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
