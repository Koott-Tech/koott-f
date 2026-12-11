// The kit page (story 1.3, requirements 2, 6, 7, 8, 9): /kit at 390 and 1280.
//
// - axe: zero serious or critical violations that are not logged exceptions
//   (the primary button's white label is CX-1). Unlike the client journeys,
//   which only report, this one fails on any. The scans also go into the axe
//   report, so `npm run axe:check` counts them (they add nothing to the totals).
// - keyboard: Tab reaches every interactive part (one stop per arrow-key group),
//   and each stop shows the 2px focus-outline.
// - a loading Button keeps its width and ignores a press; Try again re-runs the
//   StateBlock demo's loader without a reload; reduced motion stills Skeleton
//   and makes press motion instant.
// - noindex, no canonical, and it stands without the legacy style layer.
//
// Runs with the journeys (npm run journeys): the same offline production build
// and mock backend, no secrets. To scan a new part, put it on the kit page.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const FOCUS_OUTLINE = 'rgb(46, 125, 90)'; // --color-k-focus-outline (green-700)

for (const width of [390, 1280]) {
  test.describe(`kit page at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`every part, axe and keyboard at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });

      await test.step('the kit loads: noindex, no canonical, no legacy layer', async () => {
        await page.goto('/kit');
        await expect(page.getByRole('heading', { level: 1, name: 'Kit' })).toBeVisible();
        await expect(page.locator('[data-testid="state-demo"]')).toHaveAttribute('data-state', 'ready');
        expect(await page.locator('meta[name="robots"]').getAttribute('content')).toMatch(/noindex/);
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.classList.contains('legacy'))).toBe(false);
      });

      await test.step('axe: no serious or critical violation outside the logged exceptions', async () => {
        const record = await scanScreen(page, `Kit @${width}`, { include: '#kit' });
        const open = record.violations.filter((v) => !v.exception);
        expect(open, 'serious or critical axe violations on the kit page').toEqual([]);
        // The primary label is the one exception, and it is marked CX-1.
        const marked = [...record.violations, ...record.unmeasured].filter((v) => v.exception);
        expect(marked.every((v) => v.exception === 'CX-1')).toBe(true);
      });

      await test.step('Tab reaches every interactive part, each with the 2px focus-outline', async () => {
        // Start just before the kit's first control (the site header sits above it).
        await page.locator('#kit h1').evaluate((h1) => { h1.tabIndex = -1; h1.focus(); });
        const seen = [];
        for (let i = 0; i < 400; i += 1) {
          await page.keyboard.press('Tab');
          const stop = await page.evaluate((colour) => {
            const el = document.activeElement;
            if (!el || !document.getElementById('kit')?.contains(el)) return null;
            el.setAttribute('data-kit-seen', '');
            // A radio's visible control is its label (Stars input).
            const shown = el.matches('input') ? el.closest('label') || el : el;
            const cs = getComputedStyle(shown);
            return {
              what: `${el.tagName.toLowerCase()} ${el.getAttribute('role') || ''} ${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}`,
              outline: cs.outlineStyle === 'solid' && cs.outlineWidth === '2px' && cs.outlineColor === colour,
            };
          }, FOCUS_OUTLINE);
          if (!stop) {
            if (seen.length) break; // left the kit
            continue;
          }
          seen.push(stop);
        }
        expect(seen.length).toBeGreaterThan(40);
        expect(seen.filter((s) => !s.outline).map((s) => s.what), 'focus stops without the focus-outline').toEqual([]);

        const missed = await page.evaluate(() => {
          const kit = document.getElementById('kit');
          const GROUPS = '[role="radiogroup"], [role="tablist"], [role="toolbar"]';
          const candidates = kit.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]');
          return [...candidates].filter((el) => {
            if (el.hasAttribute('data-kit-seen')) return false;
            const group = el.closest(GROUPS);
            return !(group && group.querySelector('[data-kit-seen]'));
          }).map((el) => el.outerHTML.slice(0, 120));
        });
        expect(missed, 'interactive parts Tab never reached').toEqual([]);
      });

      await test.step('a loading Button keeps its width and ignores a press', async () => {
        const button = page.getByTestId('width-demo');
        const before = await button.boundingBox();
        await button.click();
        await expect(page.getByTestId('width-demo-presses')).toHaveText('Pressed 1 times');
        await page.getByRole('button', { name: 'Loading', exact: true }).click();
        await expect(button).toHaveAttribute('data-pending', 'true');
        const after = await button.boundingBox();
        expect(after.width).toBe(before.width);
        expect(after.height).toBe(before.height);
        await button.click({ force: true });
        await expect(page.getByTestId('width-demo-presses')).toHaveText('Pressed 1 times');
      });

      await test.step('StateBlock: the four states, and Try again re-runs the loader in place', async () => {
        const demo = page.getByTestId('state-demo');
        const switcher = page.getByRole('radiogroup', { name: 'Fake loader answers with' });
        await page.evaluate(() => { window.__kitNoReload = true; });

        await switcher.getByRole('radio', { name: 'Loading' }).click();
        await expect(demo).toHaveAttribute('data-state', 'loading');
        await expect(demo.locator('[aria-busy="true"]')).toBeVisible();

        await switcher.getByRole('radio', { name: 'Empty' }).click();
        await expect(demo).toHaveAttribute('data-state', 'empty');
        await expect(demo.getByText('No sessions yet.')).toBeVisible();
        await expect(demo.getByRole('link', { name: 'Book a session' })).toBeVisible();

        await switcher.getByRole('radio', { name: 'Error' }).click();
        await expect(demo).toHaveAttribute('data-state', 'error');
        await expect(demo.getByRole('alert')).toHaveText("We couldn't load this. Try again, or chat with us.");
        await expect(demo.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+$/);
        await scanScreen(page, `Kit · StateBlock error @${width}`, { include: '[data-testid="state-demo"]' })
          .then((r) => expect(r.violations.filter((v) => !v.exception)).toEqual([]));

        const runs = Number((await page.getByTestId('loader-runs').textContent()).match(/\d+/)[0]);
        await demo.getByRole('button', { name: 'Try again' }).click();
        await expect(page.getByTestId('loader-runs')).toHaveText(`Loader runs: ${runs + 1}`);
        await expect(demo).toHaveAttribute('data-state', 'error');
        expect(await page.evaluate(() => window.__kitNoReload)).toBe(true);

        await switcher.getByRole('radio', { name: 'Ready' }).click();
        await expect(demo.getByRole('list', { name: 'Sessions' })).toBeVisible();
      });

      await test.step('reduced motion: Skeleton is still, press and toast are instant', async () => {
        const skeleton = page.getByTestId('skeleton-demo').locator('span[aria-hidden="true"]').first();
        expect(await skeleton.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
        const press = await page.getByTestId('width-demo').evaluate((el) => getComputedStyle(el).transitionDuration);
        expect(press.split(',').every((d) => parseFloat(d) === 0)).toBe(true);
        await page.getByRole('button', { name: 'Show a toast' }).click();
        const toast = page.getByRole('region', { name: /Notifications/ }).getByText('Link copied');
        await expect(toast).toBeVisible();
        expect(await toast.evaluate((el) => getComputedStyle(el.closest('[role="alertdialog"], [class*="toast"]')).animationName)).toBe('none');
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });
  });
}
