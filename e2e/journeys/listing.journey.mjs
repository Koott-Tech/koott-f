// The therapist listing (story 4.1, requirement 15), at 390 and 1280 on the
// production build with the mock backend: the bare URL shows every fixture
// therapist; a pill opens its menu; ticking then closing changes nothing; Done
// filters the list, writes the URL, shows the choice in the pill and counts it in
// "Filters"; Clear in the row, or Clear all then Show, empties the URL; a reload keeps the
// filters; nobody matching shows the empty state; Home's applied filters ride
// "View all therapists"; /lp's Book link applies its concern; the old child
// list is one 308 to "Child & teen"; the search pill opens the search overlay
// (D9.3), where a concern writes ?expertise=, "All therapists" clears and typed
// text with Enter writes ?q=; axe at both widths.
//
// "Load more" (12 a batch, focus on the first new card) and the error state
// (Try again, Chat with us) are Listing.test.jsx's: the server reads the list
// from the shared HTTP mock, so a 30-therapist or failing list would change
// Home's journeys running beside this one. Here the six fixtures show the end line.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const LISTING = '/book-malayali-psychologists';
const CHILD = `${LISTING}?expertise=child-teen`;
const ALL = ['Meera Nair', 'Arjun Varma', 'Lakshmi Pillai', 'Rahul Menon', 'Anjali Thomas', 'Joseph Kurian'];

const names = (page) => page.locator('[data-therapist-grid] [data-therapist-card]').evaluateAll(
  (cards) => cards.map((c) => c.querySelector('[class*="name"]')?.textContent?.trim()),
);
const search = (page) => new URL(page.url()).search;

for (const width of [390, 1280]) {
  test.describe(`the therapist listing at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`chips, the staged sheet and filters in the URL at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      const chips = page.locator('[data-listing] [data-filter-chip-row]');
      const sheet = page.getByRole('dialog', { name: 'Filters' });

      await test.step('the bare URL: every therapist, Any everywhere, the hidden h1, the end line', async () => {
        await page.goto(LISTING);
        await expect.poll(() => names(page)).toEqual(ALL);
        await expect(page.getByRole('heading', { level: 1, name: 'Find your malayali psychologist' })).toHaveCount(1);
        await expect(page.getByText('That’s everyone for now')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
        await expect(chips.getByRole('button', { name: 'Filters', exact: true })).toBeVisible();
        // D9.3: the search is a pill (a button) that opens the search overlay.
        await expect(page.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' })).toHaveText('Search for therapists');
        await scanScreen(page, `Listing @${width}`);
      });

      const menu = page.getByRole('dialog', { name: 'Expertise' });
      await test.step('a pill opens its menu; See all opens the sheet there with the same ticks; closing changes nothing', async () => {
        await chips.getByRole('button', { name: 'Expertise' }).click();
        await expect(menu).toBeVisible();
        await menu.locator('label', { hasText: 'Child & teen' }).click();
        await scanScreen(page, `Listing · expertise menu @${width}`, { include: '[role="dialog"]' });
        await menu.getByRole('button', { name: 'See all' }).click();
        await expect(sheet).toBeVisible();
        await expect(sheet.getByRole('tab')).toHaveText(['Therapist type', 'Conditions', 'Expertise1', 'Approaches', 'Languages', 'Availability', 'Price']);
        await expect(sheet.getByRole('tab', { name: 'Expertise, 1 chosen' })).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
        expect(await names(page)).toEqual(ALL);
        expect(search(page)).toBe('');
      });

      await test.step('Show filters the list, writes the URL, shows the choice in the pill and the count in "Filters"', async () => {
        await chips.getByRole('button', { name: /^Filters/ }).click();
        await sheet.getByRole('tab', { name: 'Expertise' }).click();
        await expect(sheet.getByRole('searchbox')).toHaveAttribute('placeholder', 'Search expertise');
        await sheet.locator('label', { hasText: 'Child & teen' }).click();
        await scanScreen(page, `Listing · filter sheet @${width}`, { include: '[role="dialog"]' });
        await sheet.getByRole('button', { name: 'Show 1 therapist' }).click();
        await expect(sheet).toBeHidden();
        await expect.poll(() => names(page)).toEqual(['Anjali Thomas']);
        await expect.poll(() => search(page)).toBe('?expertise=child-teen');
        await expect(chips.getByRole('button', { name: 'Expertise: Child & teen' })).toHaveAttribute('data-active', '');
        await expect(chips.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
      });

      await test.step('a reload keeps the filters', async () => {
        await page.reload();
        await expect.poll(() => names(page)).toEqual(['Anjali Thomas']);
        await expect(chips.getByRole('button', { name: 'Expertise: Child & teen' })).toBeVisible();
      });

      await test.step('nobody matches: the empty state; its button clears every filter', async () => {
        await chips.getByRole('button', { name: /^Filters/ }).click();
        // "Filters" opens on the first tab with something applied.
        await expect(sheet.getByRole('tab', { name: 'Expertise, 1 chosen' })).toHaveAttribute('aria-selected', 'true');
        // The sheet names the filter to drop (D17) and its button is off.
        await sheet.getByRole('tab', { name: 'Therapist type' }).click();
        await sheet.locator('label', { hasText: 'Psychiatrist' }).click();
        await expect(sheet.getByText('No one fits all of this yet')).toBeVisible();
        await expect(sheet.getByRole('button', { name: 'Show therapists' })).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
        // The same from the row's menu: one tap applies it.
        await chips.getByRole('button', { name: 'Therapist type: All' }).click();
        await page.getByRole('dialog', { name: 'Therapist type' }).getByRole('button', { name: /^Psychiatrist/ }).click();
        await expect(page.getByRole('heading', { name: 'No one fits all of this' })).toBeVisible();
        await expect.poll(() => search(page)).toBe('?type=psychiatrists&expertise=child-teen');
        await scanScreen(page, `Listing · empty @${width}`);
        // Each filter can be taken away (1 Jan 2027 design, C16).
        await page.getByRole('button', { name: 'Remove Psychiatrist' }).click();
        await expect.poll(() => search(page)).toBe('?expertise=child-teen');
        await chips.getByRole('button', { name: 'Clear filters' }).click();
        await expect.poll(() => names(page)).toEqual(ALL);
        await expect.poll(() => search(page)).toBe('');
      });

      await test.step('Clear all then Show empties the URL', async () => {
        await chips.getByRole('button', { name: 'Expertise' }).click();
        await menu.locator('label', { hasText: 'Child & teen' }).click();
        await menu.getByRole('button', { name: 'Done' }).click();
        await expect.poll(() => search(page)).toBe('?expertise=child-teen');
        await chips.getByRole('button', { name: /^Filters/ }).click();
        await sheet.getByRole('button', { name: 'Clear all' }).click();
        await sheet.getByRole('button', { name: `Show ${ALL.length} therapists` }).click();
        await expect(sheet).toBeHidden();
        await expect.poll(() => search(page)).toBe('');
        await expect.poll(() => names(page)).toEqual(ALL);
      });

      await test.step('the search (D9.3, 1 Jan 2027 design): a topic writes its filter, typed text and Enter writes ?q=', async () => {
        const overlay = page.getByRole('dialog', { name: 'Search therapists' });
        const box = overlay.getByRole('searchbox', { name: 'Search for a therapist or a concern' });
        await page.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' }).click();
        await expect(overlay).toBeVisible();
        await expect(box).toBeFocused();
        await expect(box).toHaveAttribute('placeholder', 'Try “anxiety”');
        await expect(overlay.getByRole('heading', { name: 'Try searching for' })).toBeVisible();
        await box.fill('child');
        await overlay.getByRole('button', { name: /^Child & teen/ }).first().click();
        await expect(overlay).toBeHidden();
        await expect.poll(() => search(page)).toBe('?expertise=child-teen');
        await expect.poll(() => names(page)).toEqual(['Anjali Thomas']);
        await expect(chips.getByRole('button', { name: 'Expertise: Child & teen' })).toHaveAttribute('data-active', '');

        // The results are headed by what was searched; × clears it and opens an empty search.
        await expect(page.getByRole('heading', { name: 'Therapists for child & teen' })).toBeVisible();
        await page.getByRole('button', { name: 'Clear search' }).click();
        await expect(overlay.getByRole('heading', { name: 'Recent' })).toBeVisible();
        await expect(box).toHaveValue('');
        await page.keyboard.press('Escape');
        await expect(overlay).toBeHidden();
        await expect.poll(() => search(page)).toBe('');
        await expect.poll(() => names(page)).toEqual(ALL);

        await page.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' }).click();
        await box.fill('Meera');
        await scanScreen(page, `Listing · search overlay @${width}`, { include: '[data-search-overlay]' });
        await box.press('Enter');
        await expect(overlay).toBeHidden();
        await expect.poll(() => search(page)).toBe('?q=Meera');
        await expect.poll(() => names(page)).toEqual(['Meera Nair']);
        const trigger = page.getByRole('button', { name: 'Search: Meera' });
        await expect(trigger).toBeFocused();

        // Esc closes it with nothing changed; it opens on the applied text.
        await trigger.click();
        await expect(box).toHaveValue('Meera');
        await page.keyboard.press('Escape');
        await expect(overlay).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(search(page)).toBe('?q=Meera');
      });

      await test.step('unknown parameters and values are ignored (Any)', async () => {
        await page.goto(`${LISTING}?tab=psychiatrists&preset=english&language=Klingon`);
        await expect.poll(() => names(page)).toEqual(ALL);
        await expect(chips.getByRole('button', { name: 'Filters', exact: true })).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`Home's filters, /lp's concern and the old child list land filtered at ${width}`, async ({ page, baseURL, request }) => {
      const { api } = await startJourney(page, { baseURL });
      const chips = page.locator('[data-listing] [data-filter-chip-row]');

      await test.step('Home: Apply a filter, then "View all therapists" carries it', async () => {
        await page.goto('/');
        await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
        const homeChips = page.getByRole('group', { name: 'Filters' }).first();
        await homeChips.getByRole('button', { name: 'Availability' }).click();
        const menu = page.getByRole('dialog', { name: 'Availability' });
        await menu.locator('label', { hasText: /^Today$/ }).click();
        await menu.getByRole('button', { name: 'Done' }).click();
        await expect(menu).toBeHidden();
        const onHome = await page.locator('[data-therapist-card]').evaluateAll(
          (cards) => cards.map((c) => c.querySelector('[class*="name"]')?.textContent?.trim()),
        );
        await page.getByRole('link', { name: 'View all therapists' }).click();
        await expect(page).toHaveURL(/\/book-malayali-psychologists\?availability=today$/);
        await expect.poll(() => names(page)).toEqual(onHome);
        await expect(chips.getByRole('button', { name: 'Availability: Today' })).toBeVisible();
      });

      await test.step('/lp/anxiety-treatment: its Book links apply the concern', async () => {
        await page.goto('/lp/anxiety-treatment');
        const link = page.locator(`a[href="${LISTING}?concern=anxiety"]`).first();
        await expect(link).toBeAttached();
        await page.goto(`${LISTING}?concern=anxiety`);
        await expect.poll(() => names(page)).toEqual(['Meera Nair', 'Rahul Menon']);
        await expect(chips.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
      });

      await test.step('the old child list and its aliases: one 308 each to "Child & teen"', async () => {
        for (const from of ['/online-child-psychologist', '/online-child-psycologist', '/psychologists']) {
          const res = await request.get(from, { maxRedirects: 0 });
          expect(res.status(), from).toBe(308);
          expect(res.headers().location, from).toBe(CHILD);
        }
        // The typo rule still carries profile paths on to the profiles (D3).
        const typo = await request.get('/online-child-psycologist/someone', { maxRedirects: 0 });
        expect(typo.headers().location).toBe('/online-child-psychologist/someone');
        await page.goto('/online-child-psychologist');
        await expect(page).toHaveURL(new RegExp(`${CHILD.replace('?', '\\?')}$`));
        await expect.poll(() => names(page)).toEqual(['Anjali Thomas']);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
