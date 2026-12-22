// Home's filters and the card's language tooltip (story 3.15, requirement 9), at
// 390 and 1280: a chip opens the filter sheet on its pane; ticking changes only
// the draft; Apply narrows the cards in place (the URL stays /), the chip says
// its count and "Filters" turns active (the one filter_applied per changed
// category is Home.filters.test.jsx's); "Filters" reopens on the applied pane, Clear All and
// Apply bring everyone back. The first card's Language tile opens its tooltip
// from the keyboard, and Esc closes it with focus back on the tile.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const CARD_NAMES = (page) => page.locator('[data-therapist-card]').evaluateAll(
  (cards) => cards.map((c) => c.querySelector('[class*="name"]')?.textContent?.trim()),
);

for (const width of [390, 1280]) {
  test.describe(`Home at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`filters narrow the list in place; the language tooltip by keyboard at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });

      const chips = page.getByRole('group', { name: 'Filters' }).first();
      const sheet = page.getByRole('dialog', { name: 'Filters' });

      await test.step('Home loads with six cards, the chips and no filter', async () => {
        await page.goto('/');
        await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
        await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
        await expect(chips.getByRole('button')).toHaveText(['Filters', 'Concerns', 'Expertise', 'Language', 'Availability']);
        // One h1, the SEO doc's line in the hero's pill (D2.1, H1); the list's h2 under it.
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kerala’s First Online Counselling Platform');
        await expect(page.getByRole('heading', { level: 2, name: 'Find your Malayali Psychologist' })).toBeVisible();
        await expect(page.locator('[data-hero-line="on"]')).toHaveText('Stress less');
      });

      // D5.1: Concerns opens the Concerns pane (today's Expertise list, F1).
      await test.step('the Concerns chip opens the sheet on Concerns; ticks change only the draft', async () => {
        await chips.getByRole('button', { name: 'Concerns' }).click();
        await expect(sheet).toBeVisible();
        // D2.6: Home's sheet is the listing's, every pane of FILTER_PANES (D5.1).
        await expect(sheet.getByRole('tab')).toHaveText(['Concerns', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price', 'Mode']);
        await expect(sheet.getByRole('tab', { name: 'Concerns' })).toHaveAttribute('aria-selected', 'true');
        await expect(sheet.getByRole('button', { name: 'Clear All' })).toBeDisabled();
        await expect(sheet.getByRole('button', { name: 'Apply Filter' })).toBeDisabled();
        await sheet.locator('label', { hasText: 'Anxiety disorders' }).click();
        await expect(sheet.getByRole('button', { name: 'Clear All' })).toBeEnabled();
        await expect(sheet.getByRole('button', { name: 'Apply Filter' })).toBeEnabled();
        await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
        await scanScreen(page, `Home · filter sheet @${width}`, { include: '[role="dialog"]' });
      });

      await test.step('Apply narrows the cards in place and the chip shows its count', async () => {
        await sheet.getByRole('button', { name: 'Apply Filter' }).click();
        await expect(sheet).toBeHidden();
        expect(new URL(page.url()).pathname).toBe('/');
        expect(new URL(page.url()).search).toBe('');
        await expect(page.locator('[data-therapist-card]')).toHaveCount(2);
        expect(await CARD_NAMES(page)).toEqual(['Meera Nair', 'Rahul Menon']);
        await expect(chips.getByRole('button', { name: 'Concerns · 1' })).toHaveAttribute('data-active', '');
        await expect(chips.getByRole('button', { name: 'Filters' })).toHaveAttribute('data-active', '');
      });

      await test.step('Filters reopens on the applied pane; Clear All then Apply brings everyone back', async () => {
        await chips.getByRole('button', { name: 'Filters' }).click();
        await expect(sheet.getByRole('tab', { name: 'Concerns' })).toHaveAttribute('aria-selected', 'true');
        await sheet.getByRole('button', { name: 'Clear All' }).click();
        await expect(sheet).toBeVisible();
        await expect(page.locator('[data-therapist-card]')).toHaveCount(2);
        await sheet.getByRole('button', { name: 'Apply Filter' }).click();
        await expect(sheet).toBeHidden();
        await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
        await expect(chips.getByRole('button', { name: 'Concerns' })).not.toHaveAttribute('data-active', '');
      });

      // D9.3: the search pill opens the search overlay; a concern applies the
      // Concerns filter in place, as the sheet does (the URL stays /).
      await test.step('the search overlay: typing finds a concern; picking it narrows the cards in place', async () => {
        const overlay = page.getByRole('dialog', { name: 'Search therapists' });
        const box = overlay.getByRole('searchbox', { name: 'Search for a therapist or a concern' });
        await page.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' }).click();
        await expect(overlay).toBeVisible();
        await expect(box).toBeFocused();
        await box.fill('anxiety');
        await scanScreen(page, `Home · search overlay @${width}`, { include: '[data-search-overlay]' });
        await overlay.getByRole('button', { name: /^Anxiety disorders/ }).first().click();
        await expect(overlay).toBeHidden();
        expect(new URL(page.url()).pathname).toBe('/');
        expect(new URL(page.url()).search).toBe('');
        await expect(page.locator('[data-therapist-card]')).toHaveCount(2);
        expect(await CARD_NAMES(page)).toEqual(['Meera Nair', 'Rahul Menon']);
        await expect(chips.getByRole('button', { name: 'Concerns · 1' })).toHaveAttribute('data-active', '');
        await chips.getByRole('button', { name: 'Filters' }).click();
        await sheet.getByRole('button', { name: 'Clear All' }).click();
        await sheet.getByRole('button', { name: 'Apply Filter' }).click();
        await expect(sheet).toBeHidden();
        await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
      });

      await test.step('the Language tile opens its tooltip from the keyboard; Esc closes it', async () => {
        const tile = page.getByRole('button', { name: /^Language: / }).first();
        await tile.focus();
        await page.keyboard.press('Enter');
        const tip = page.getByRole('dialog', { name: 'Languages' });
        await expect(tip).toBeVisible();
        await expect(tip).toContainText('Malayalam, English');
        await page.keyboard.press('Tab');
        await expect(tip.getByRole('button', { name: 'Close the language list' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(tip).toBeHidden();
        await expect(tile).toBeFocused();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
