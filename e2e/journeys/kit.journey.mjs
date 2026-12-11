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
// Story 1.4 adds, at 390 and 1280: axe on the form sections, the open sheet and
// the open Select list; a real paste into the OtpField; Tab stays inside the
// open sheet, Esc closes it and focus returns, and the second sheet replaces
// the first; Continue on the empty sample form focuses the linked error; the
// Select opens a sheet list at 390 and a popover at 1280; and at 390 every
// control in the new sections has a hit area of at least 44×44.
//
// Runs with the journeys (npm run journeys): the same offline production build
// and mock backend, no secrets. To scan a new part, put it on the kit page.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const FOCUS_OUTLINE = 'rgb(46, 125, 90)'; // --color-k-focus-outline (green-700)
// The kit sections story 1.4 added (the ids of their h2s, without "-title").
const FORM_SECTIONS = ['input', 'text-area', 'otp-field', 'phone-field', 'select', 'checkbox', 'option-card', 'sample-form', 'sheet', 'accordion'];
const sectionOf = (id) => `#kit section[aria-labelledby="${id}-title"]`;

/** Every control's hit area in `root`: its box, or a larger ::before/::after hit extension; a hidden input counts as its label. */
async function hitAreas(page, root) {
  return page.evaluate((sel) => {
    const roots = [...document.querySelectorAll(sel)];
    const controls = roots.flatMap((r) => [...r.querySelectorAll('button, a[href], input, textarea, [role="option"]')]);
    return controls.filter((el) => {
      // react-aria's 1px "Dismiss" buttons for screen readers are not touch targets.
      const r = el.getBoundingClientRect();
      return el.matches('input') || (r.width > 1 && r.height > 1);
    }).map((el) => {
      const shown = el.matches('input[type="checkbox"], input[type="radio"]') ? el.closest('label') || el : el;
      const r = shown.getBoundingClientRect();
      let w = r.width;
      let h = r.height;
      for (const pseudo of ['::before', '::after']) {
        const cs = getComputedStyle(shown, pseudo);
        if (cs.content && cs.content !== 'none' && cs.position === 'absolute') {
          w = Math.max(w, parseFloat(cs.width) || 0);
          h = Math.max(h, parseFloat(cs.height) || 0);
        }
      }
      const name = (el.getAttribute('aria-label') || shown.textContent || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 40);
      return { name, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 };
    });
  }, root);
}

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
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`forms, sheet and accordion at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      await expect(page.getByRole('heading', { level: 2, name: 'Accordion' })).toBeVisible();
      const sheets = page.locator('[data-k-sheet]');

      await test.step('axe: the form sections have no serious or critical violation', async () => {
        const record = await scanScreen(page, `Kit · forms @${width}`, { include: FORM_SECTIONS.map(sectionOf) });
        expect(record.violations.filter((v) => !v.exception), 'axe violations in the form sections').toEqual([]);
      });

      await test.step('OtpField: a real paste into the first box fills all six and focuses the last', async () => {
        const boxes = page.getByTestId('otp-states').locator('[data-state="rest"] input');
        await expect(boxes).toHaveCount(6);
        await expect(boxes.first()).toHaveAttribute('autocomplete', 'one-time-code');
        await expect(boxes.first()).toHaveAttribute('inputmode', 'numeric');
        await boxes.first().focus();
        await boxes.first().evaluate((el) => {
          const data = new DataTransfer();
          data.setData('text/plain', '123456');
          el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        });
        for (let i = 0; i < 6; i += 1) await expect(boxes.nth(i)).toHaveValue(String(i + 1));
        await expect(boxes.nth(5)).toBeFocused();
        await page.keyboard.press('Backspace');
        await expect(boxes.nth(5)).toHaveValue('');
        await page.keyboard.press('Backspace');
        await expect(boxes.nth(4)).toBeFocused();
        await expect(boxes.nth(4)).toHaveValue('');
      });

      await test.step('PhoneField: +91 preset, phone keypad', async () => {
        const rest = page.getByTestId('phone-states').locator('[data-state="rest"]');
        await expect(rest.getByRole('button', { name: /Country code/ })).toContainText('+91');
        const number = rest.getByRole('textbox', { name: 'Mobile number' });
        await expect(number).toHaveAttribute('type', 'tel');
        await expect(number).toHaveAttribute('inputmode', 'tel');
      });

      await test.step('sample form: Continue on an empty phone shows the linked error and focuses the field', async () => {
        const form = page.getByTestId('sample-form');
        const go = form.getByRole('button', { name: 'Continue' });
        await expect(go).toBeEnabled();
        await go.click();
        const error = form.getByText('Enter a 10-digit mobile number.');
        await expect(error).toBeVisible();
        const number = form.getByRole('textbox', { name: 'Mobile number' });
        await expect(number).toBeFocused();
        const errorId = await error.evaluate((el) => el.closest('[id]').id);
        expect((await number.getAttribute('aria-describedby')).split(' ')).toContain(errorId);
        // The error sits under the field.
        expect((await error.boundingBox()).y).toBeGreaterThan((await number.boundingBox()).y);
      });

      await test.step('Select: a sheet list at 390, a popover at 1280; arrow keys choose', async () => {
        const rest = page.getByTestId('select-states').locator('[data-state="rest"]');
        const trigger = rest.getByRole('button', { name: /Preferred language/ });
        await trigger.click();
        const list = page.getByRole('listbox');
        await expect(list).toBeVisible();
        if (width < 600) {
          await expect(sheets).toHaveCount(1);
          await expect(sheets.getByRole('listbox')).toBeVisible();
        } else {
          await expect(sheets).toHaveCount(0);
          await expect(page.locator('[data-trigger="Select"]')).toContainText('Malayalam');
        }
        const scan = await scanScreen(page, `Kit · Select open @${width}`, { include: width < 600 ? '[data-k-sheet]' : '[data-trigger="Select"]' });
        expect(scan.violations.filter((v) => !v.exception)).toEqual([]);
        if (width < 600) {
          const areas = await hitAreas(page, '[data-k-sheet]');
          expect(areas.filter((a) => a.w < 44 || a.h < 44), 'sheet list controls under 44×44').toEqual([]);
        }
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(list).toHaveCount(0);
        await expect(trigger).toContainText('English');
        await expect(trigger).toBeFocused();
      });

      await test.step('Sheet: focus moves in, Tab stays inside, Esc closes and focus returns', async () => {
        const opener = page.getByTestId('open-sheet');
        await opener.focus();
        await page.keyboard.press('Enter');
        const sheet = page.getByRole('dialog', { name: 'Log in to book' });
        await expect(sheet).toBeVisible();
        expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
        const box = await sheets.first().boundingBox();
        const viewport = page.viewportSize();
        if (width < 600) {
          expect(Math.round(box.width)).toBe(viewport.width);
          expect(Math.round(box.y + box.height)).toBe(viewport.height);
          await expect(page.getByTestId('sheet-grip')).toBeVisible();
        } else {
          expect(Math.round(box.width)).toBe(440);
          expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(2);
          await expect(page.getByTestId('sheet-grip')).toBeHidden();
        }
        const scan = await scanScreen(page, `Kit · Sheet open @${width}`, { include: '[data-k-sheet]' });
        expect(scan.violations.filter((v) => !v.exception)).toEqual([]);
        for (let i = 0; i < 12; i += 1) {
          await page.keyboard.press(i % 4 === 3 ? 'Shift+Tab' : 'Tab');
          expect(await sheet.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} left the sheet`).toBe(true);
        }
        if (width < 600) {
          const areas = await hitAreas(page, '[data-k-sheet]');
          expect(areas.filter((a) => a.w < 44 || a.h < 44), 'sheet controls under 44×44').toEqual([]);
        }
        await page.keyboard.press('Escape');
        await expect(sheets).toHaveCount(0);
        await expect(opener).toBeFocused();
      });

      await test.step('Sheet: a tap on the veil closes it; the second sheet replaces the first (EX-5)', async () => {
        const opener = page.getByTestId('open-sheet');
        await opener.click();
        await expect(page.getByRole('dialog', { name: 'Log in to book' })).toBeVisible();
        await page.mouse.click(5, 5); // the veil, outside the sheet
        await expect(sheets).toHaveCount(0);
        await expect(opener).toBeFocused();

        await opener.click();
        await page.getByRole('dialog', { name: 'Log in to book' }).getByRole('button', { name: 'Open a second sheet' }).click();
        await expect(page.getByRole('dialog', { name: 'Move your session' })).toBeVisible();
        await expect(sheets).toHaveCount(1);
        await expect(page.getByRole('dialog', { name: 'Log in to book' })).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(sheets).toHaveCount(0);
        await expect(opener).toBeFocused();
      });

      if (width < 600) {
        await test.step('Sheet: dragging the grip down closes it', async () => {
          await page.getByTestId('open-sheet').click();
          const grip = page.getByTestId('sheet-grip');
          await expect(grip).toBeVisible();
          const g = await grip.boundingBox();
          await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
          await page.mouse.down();
          await page.mouse.move(g.x + g.width / 2, g.y + 80, { steps: 4 });
          await page.mouse.move(g.x + g.width / 2, g.y + 240, { steps: 4 });
          await page.mouse.up();
          await expect(sheets).toHaveCount(0);
        });
      }

      await test.step('Accordion: two rows open at once; Enter and Space toggle; the chevron turns', async () => {
        const faq = page.getByTestId('faq');
        const rows = faq.getByRole('button');
        await expect(rows).toHaveCount(4);
        await rows.nth(0).click();
        await rows.nth(1).focus();
        await page.keyboard.press('Enter');
        await expect(rows.nth(0)).toHaveAttribute('aria-expanded', 'true');
        await expect(rows.nth(1)).toHaveAttribute('aria-expanded', 'true');
        const turned = await rows.nth(0).locator('svg').evaluate((el) => getComputedStyle(el).transform);
        expect(turned).not.toBe('none');
        await page.keyboard.press('Space');
        await expect(rows.nth(1)).toHaveAttribute('aria-expanded', 'false');
        await expect(rows.nth(0)).toHaveAttribute('aria-expanded', 'true');
      });

      if (width < 600) {
        await test.step('hit areas: every control in the new sections is at least 44×44 at 390', async () => {
          const areas = await hitAreas(page, FORM_SECTIONS.map(sectionOf).join(', '));
          expect(areas.length).toBeGreaterThan(40);
          expect(areas.filter((a) => a.w < 44 || a.h < 44), 'controls under 44×44').toEqual([]);
        });
      }

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
