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
// - noindex and no canonical.
//
// Story 1.4 adds, at 390 and 1280: axe on the form sections, the open sheet and
// the open Select list; a real paste into the OtpField; Tab stays inside the
// open sheet, Esc closes it and focus returns, and the second sheet replaces
// the first; Continue on the empty sample form focuses the linked error; the
// Select opens a sheet list at 390 and a popover at 1280; and at 390 every
// control in the new sections has a hit area of at least 44×44.
//
// Story 2.1 (group A) adds, at 390 and 1280, the site frame's parts: axe on
// their sections; SiteHeader's 64 and its phone / desktop layout, signed out
// and signed in, with the account slot one width either way; SiteMenu full
// screen from the left (400 from 600), Tab inside, Esc returning focus, Therapy
// types opening, and every WhatsApp button hidden while it is open; BackBar's 56
// and 40px Back; WhatsAppButton's name, tooltip and 44 hit area; SiteFooter's
// four headings and links; and PageShell's BackBar below 768 and header from 768.
// (Its check that the frame drew the same under the old `.legacy` layer went
// with the layer, story 14.1.)
//
// Story 3.1 adds, at 390 and 1280, the reference composites (TherapistCard,
// VoiceRing, AvailabilityLine), shown after #kit: each draws, the card's play
// button toggles, its "Tap to listen" hint closes and is remembered, its links
// keep their words, and AvailabilityLine says its three states. They keep the
// reference pages' frozen look, so they are outside #kit's axe and focus checks
// (the card's focus rings are story 3.11's).
//
// Story 3.10 adds PlanCard there too, at 390 and 1280: its price, unit, three
// included lines and its booking link, at most 362 wide.
//
// Story 3.15 adds FilterChipRow and FilterSheet there, inside the 12 Dec scope,
// at 390 and 1280: the pills with their choice and the count in Filters; a pill's
// menu and the sheet, portalled into the scope; Clear all clearing the draft only,
// Show therapists applying, Filters reopening on the applied tab, and Esc dropping
// a new tick.
//
// Story 3.3 adds StepHeader and Bill (with PriceRow) after them, inside the 12 Dec
// scope, at 390 and 1280: axe on the section; StepHeader's 56 bar, 40 px Back that
// answers, the centred pill and the "Step n of N" label shown only on the second;
// the bill's rows, total and "You saved", the discounts in the brand colour.
//
// Story 3.6 adds SessionCard after them, inside the 12 Dec scope, at 390 and 1280:
// axe on the section; the compact card's words, India day and reference, one tap
// rating ("Your rating" after), the refunded and empty footers, View Details; the
// next card's clock with IST first and the client's zone after it only abroad, the
// lime Join's forest label, the lime-50 badge and the dashed meeting link.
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
      // One axe scan of the whole kit: 15 s on macOS, past 120 s on Linux under
      // amd64 emulation (post-deploy run, 18 Dec).
      test.setTimeout(300_000);
      const { api } = await startJourney(page, { baseURL });

      await test.step('the kit loads: noindex, no canonical', async () => {
        await page.goto('/kit');
        await expect(page.getByRole('heading', { level: 1, name: 'Kit' })).toBeVisible();
        await expect(page.locator('[data-testid="state-demo"]')).toHaveAttribute('data-state', 'ready');
        expect(await page.locator('meta[name="robots"]').getAttribute('content')).toMatch(/noindex/);
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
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
            // Not drawn at this width (the header's links below 1024, its Menu button from 1024).
            if (!el.checkVisibility({ visibilityProperty: true })) return false;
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

      // D7b (MOTION.md rule 7): under reduced motion the toast keeps its fade and drops only the movement.
      await test.step('reduced motion: Skeleton is still, press is instant, the toast only fades', async () => {
        const skeleton = page.getByTestId('skeleton-demo').locator('span[aria-hidden="true"]').first();
        expect(await skeleton.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
        const press = await page.getByTestId('width-demo').evaluate((el) => getComputedStyle(el).transitionDuration);
        expect(press.split(',').every((d) => parseFloat(d) === 0)).toBe(true);
        await page.getByRole('button', { name: 'Show a toast' }).click();
        const toast = page.getByRole('region', { name: /Notifications/ }).getByText('Link copied');
        await expect(toast).toBeVisible();
        expect(await toast.evaluate((el) => getComputedStyle(el.closest('[role="alertdialog"], [class*="toast"]')).animationName)).toMatch(/toast-fade-in$/);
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

for (const width of [390, 1280]) {
  test.describe(`kit page site frame at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`site frame parts at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      await expect(page.getByRole('heading', { level: 2, name: 'PageShell' })).toBeVisible();
      const phone = width < 1024;

      await test.step('axe: the frame sections have no serious or critical violation', async () => {
        const record = await scanScreen(page, `Kit · site frame @${width}`, {
          include: ['site-header', 'site-menu', 'back-bar', 'whatsapp-button', 'site-footer', 'page-shell'].map(sectionOf),
        });
        expect(record.violations.filter((v) => !v.exception), 'axe violations in the frame sections').toEqual([]);
      });

      await test.step('SiteHeader: 64 tall; Menu, logo and Log in on a phone; logo, four links and Log in from 1024', async () => {
        const solid = page.getByTestId('header-solid');
        const header = solid.locator('header');
        expect(Math.round((await header.boundingBox()).height)).toBe(64);
        await expect(solid.getByRole('link', { name: 'Koott home' })).toBeVisible();
        await expect(solid.getByRole('button', { name: 'Log in' })).toBeVisible();
        const nav = solid.getByRole('navigation', { name: 'Main' });
        if (phone) {
          await expect(solid.getByRole('button', { name: 'Menu' })).toBeVisible();
          await expect(nav).toBeHidden();
          // The logo sits in the centre.
          const logo = await solid.getByRole('link', { name: 'Koott home' }).boundingBox();
          const box = await header.boundingBox();
          expect(Math.abs(logo.x + logo.width / 2 - (box.x + box.width / 2))).toBeLessThan(2);
        } else {
          await expect(solid.getByRole('button', { name: 'Menu' })).toBeHidden();
          await expect(nav.getByRole('link')).toHaveText(['Find a therapist', 'How it works', 'Blog', 'About Koott']);
          await expect(nav.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '/#how');
        }
      });

      await test.step('signed in: the avatar (My sessions beside it from 1024); staff: Dashboard; the slot keeps its width', async () => {
        const client = page.getByTestId('header-client');
        await expect(client.getByRole('button', { name: 'Account menu' })).toBeVisible();
        await expect(client.getByRole('button', { name: 'Log in' })).toHaveCount(0);
        if (phone) await expect(client.getByRole('link', { name: 'My sessions' })).toBeHidden();
        else await expect(client.getByRole('link', { name: 'My sessions' })).toBeVisible();
        if (!phone) await expect(page.getByTestId('header-staff').getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin');
        const slotOut = await page.getByTestId('header-solid').locator('[data-account-slot]').boundingBox();
        const slotIn = await client.locator('[data-account-slot]').boundingBox();
        expect(slotIn.width).toBe(slotOut.width);
        expect(slotIn.x).toBe(slotOut.x);

        await client.getByRole('button', { name: 'Account menu' }).click();
        await expect(page.getByRole('menuitem')).toHaveText(['My sessions', 'Account', 'Log out']);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('menuitem')).toHaveCount(0);
      });

      await test.step('SiteMenu: a panel from the left, Tab inside, Esc returns focus; WhatsApp hidden while open', async () => {
        const opener = page.getByTestId('open-site-menu');
        const whatsapp = page.getByRole('button', { name: 'Contact options' });
        // The page's own frame (/kit wears PageShell, story 2.1), the WhatsApp demo and the PageShell demo.
        await expect(whatsapp).toHaveCount(3);
        await opener.focus();
        await page.keyboard.press('Enter');
        const menu = page.getByRole('dialog', { name: 'Menu' });
        await expect(menu).toBeVisible();
        await expect(whatsapp).toHaveCount(0);
        const box = await page.locator('[data-k-sheet][data-variant="menu"]').boundingBox();
        expect(Math.round(box.x)).toBe(0);
        expect(Math.round(box.width)).toBe(width < 600 ? 336 : 400); // the page shows beside it (31 Dec 2026 design)
        expect(Math.round(box.height)).toBe(page.viewportSize().height);
        await expect(menu.getByRole('navigation', { name: 'Menu' }).locator(':scope > ul > li > :first-child')).toHaveText([
          'Find a therapist', 'Therapy types', 'How it works', 'Pricing', 'Blog', 'About Koott', // D1.2: Blog and About Koott are groups
        ]);
        await expect(menu.getByRole('button', { name: 'Log in' })).toBeVisible();
        await expect(menu.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=/);
        const scan = await scanScreen(page, `Kit · SiteMenu open @${width}`, { include: '[data-k-sheet]' });
        expect(scan.violations.filter((v) => !v.exception)).toEqual([]);

        const types = menu.getByRole('button', { name: 'Therapy types' });
        await types.click();
        await expect(types).toHaveAttribute('aria-expanded', 'true');
        await expect(menu.getByRole('link', { name: 'Couples' })).toBeVisible();

        for (let i = 0; i < 16; i += 1) {
          await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
          expect(await menu.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} left the menu`).toBe(true);
        }
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
        await page.keyboard.press('Escape');
        await expect(menu).toHaveCount(0);
        await expect(opener).toBeFocused();
        await expect(whatsapp).toHaveCount(3);

        await page.getByTestId('open-site-menu-client').click();
        await expect(menu.getByRole('link', { name: 'My sessions' })).toHaveAttribute('href', '/profile/sessions');
        await expect(menu.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/profile');
        await expect(menu.getByRole('button', { name: 'Log out' })).toBeVisible();
        await menu.getByRole('button', { name: 'Close menu' }).click();
        await expect(menu).toHaveCount(0);
      });

      if (phone) {
        await test.step("the header's own Menu button opens it, and focus goes back there", async () => {
          const button = page.getByTestId('header-solid').getByRole('button', { name: 'Menu' });
          await button.click();
          await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0);
          await expect(button).toBeFocused();
        });
      }

      await test.step('BackBar: 56 tall, a 40px Back, the title, Help', async () => {
        const bar = page.getByTestId('back-bar-demo').locator('[data-back-bar]');
        expect(Math.round((await bar.boundingBox()).height)).toBe(56);
        const back = bar.getByRole('button', { name: 'Back' });
        const b = await back.boundingBox();
        expect(Math.round(b.width)).toBe(40);
        expect(Math.round(b.height)).toBe(40);
        await expect(bar.getByText('Session details')).toBeVisible();
        await expect(bar.getByRole('link', { name: 'Help' })).toHaveAttribute('href', 'https://wa.me/918606040400');
      });

      await test.step('WhatsAppButton: a named speed-dial (D10.2), a 44+ hit area, Call and WhatsApp pills', async () => {
        const demo = page.getByTestId('whatsapp-demo');
        const toggle = demo.getByRole('button', { name: 'Contact options' });
        const b = await toggle.boundingBox();
        expect(b.width).toBeGreaterThanOrEqual(44);
        expect(b.height).toBeGreaterThanOrEqual(44);
        await toggle.click();
        await expect(demo.getByRole('button', { name: 'Close contact options' })).toHaveAttribute('aria-expanded', 'true');
        await expect(demo.getByRole('link', { name: 'Call' })).toBeVisible();
        await expect(demo.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(demo.getByRole('button', { name: 'Contact options' })).toHaveAttribute('aria-expanded', 'false');
      });

      await test.step('SiteFooter: the sections with live links, WhatsApp and email', async () => {
        const footer = page.getByTestId('footer-demo').locator('footer');
        // D6.4 put Experts and Treatment Approaches live, so their sections show (D1.3's list).
        await expect(footer.getByRole('heading', { level: 2 })).toHaveText(['Experts', 'Services', 'About Koott', 'Links', 'Locations', 'Treatment Approaches', 'Conditions', 'Resources']);
        expect(await footer.getByRole('link').count()).toBeGreaterThan(30);
        await expect(footer.getByRole('link', { name: 'WhatsApp +91 86060 40400' })).toBeVisible();
        await expect(footer.getByRole('link', { name: 'care@koott.in' })).toBeVisible();
        await expect(footer.locator('h1')).toHaveCount(0);
      });

      await test.step('PageShell: a BackBar below 768, the header from 768; main carries data-page-shell', async () => {
        const shell = page.getByTestId('page-shell-demo');
        await expect(shell.locator('[data-page-shell="reading"]')).toBeVisible();
        if (width < 768) {
          await expect(shell.locator('[data-back-bar]')).toBeVisible();
          await expect(shell.locator('header')).toBeHidden();
        } else {
          await expect(shell.locator('[data-back-bar]')).toBeHidden();
          await expect(shell.locator('header')).toBeVisible();
        }
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

for (const width of [390, 1280]) {
  test.describe(`kit page reference composites at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`TherapistCard, VoiceRing, AvailabilityLine, PlanCard, StoryViewer, FilterChipRow and FilterSheet at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const ref = page.getByTestId('reference-kit');
      await expect(ref.getByRole('heading', { level: 2, name: 'TherapistCard' })).toBeVisible();

      await test.step('TherapistCard: two cards, their words, 362 wide at most', async () => {
        const cards = ref.locator('[data-therapist-card]');
        await expect(cards).toHaveCount(2);
        const first = cards.first();
        await first.scrollIntoViewIfNeeded();
        await expect(first.getByText('Meera Nair')).toBeVisible();
        await expect(first.getByRole('link', { name: 'Book now' })).toBeVisible();
        await expect(first.getByRole('link', { name: 'View Profile' })).toBeVisible();
        await expect(first.getByRole('list', { name: /^Concerns: / })).toBeVisible();
        const box = await first.boundingBox();
        expect(box.width).toBeLessThanOrEqual(362);
        expect(box.width).toBeGreaterThan(300);
      });

      await test.step('TherapistCard: the play button toggles; the hint closes and is remembered', async () => {
        const first = ref.locator('[data-therapist-card]').first();
        const hint = first.getByText('Tap to listen', { exact: true });
        await expect(hint).toBeVisible();
        await first.getByRole('button', { name: 'Dismiss the listen hint' }).click();
        await expect(hint).toBeHidden();
        expect(await page.evaluate(() => localStorage.getItem('koott_listen_hint_dismissed'))).toBe('1');
        const play = first.getByRole('button', { name: "Play Meera Nair's introduction" });
        await expect(play).toHaveAttribute('aria-pressed', 'false');
        await play.click();
        const pause = first.getByRole('button', { name: "Pause Meera Nair's introduction" });
        await expect(pause).toHaveAttribute('aria-pressed', 'true');
        await pause.click();
        await expect(first.getByRole('button', { name: "Play Meera Nair's introduction" })).toHaveAttribute('aria-pressed', 'false');
        await page.reload();
        await expect(ref.locator('[data-therapist-card]').first().getByText('Meera Nair')).toBeVisible();
        await expect(ref.locator('[data-therapist-card]').getByText('Tap to listen', { exact: true })).toHaveCount(0);
      });

      await test.step('VoiceRing: 72 ticks, shown while playing, hidden from assistive tech', async () => {
        const ring = page.getByTestId('voice-ring-demo').locator('svg');
        await expect(ring).toHaveAttribute('aria-hidden', 'true');
        await expect(ring.locator('line')).toHaveCount(72);
        await ring.scrollIntoViewIfNeeded();
        await expect(ring).toHaveCSS('opacity', '1');
      });

      await test.step('AvailabilityLine: soon, later with the slots left, and none', async () => {
        const lines = page.getByTestId('availability-demo');
        await expect(lines.getByText('Next available in')).toBeVisible();
        await expect(lines.getByText(/^1[56] min$/)).toBeVisible();
        // D11.5: a day within the week is its three letters and the short time, never "Tomorrow".
        // The page's clock starts on Tue 8 Dec 2026, so tomorrow is a Wednesday.
        await expect(lines.getByText('WED, 11 AM', { exact: true })).toBeVisible();
        await expect(lines.getByText(/Tomorrow/)).toHaveCount(0);
        await expect(lines.getByText('+1 slot')).toBeVisible();
        await expect(lines.getByText('Ask for a time')).toBeVisible();
      });

      await test.step('PlanCard: the price, what it includes, its link', async () => {
        const plan = page.getByTestId('plan-card-demo').locator('[data-plan-card]');
        await expect(plan).toHaveCount(1);
        await plan.scrollIntoViewIfNeeded();
        await expect(plan.getByText('Starting from')).toBeVisible();
        await expect(plan.getByText('₹749')).toBeVisible();
        await expect(plan.getByText('/ session')).toBeVisible();
        for (const line of ['Licensed Malayali therapist', 'Video, audio or chat', 'Private and confidential']) {
          await expect(plan.getByText(line)).toBeVisible();
        }
        await expect(plan.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '#plan-card');
        const box = await plan.boundingBox();
        expect(box.width).toBeLessThanOrEqual(362);
        expect(box.width).toBeGreaterThan(300);
      });

      await test.step('StoryViewer: ✕, segments and mute, the 44 px photo in its 52 px ring, Book a session; the video viewer', async () => {
        const demo = page.getByTestId('story-viewer-demo');
        await demo.scrollIntoViewIfNeeded();
        await demo.getByRole('button', { name: 'Open the story viewer' }).click();
        const story = page.getByRole('dialog', { name: 'Meera Nair — story' });
        await expect(story).toBeVisible();
        await expect(story.locator('em')).toHaveCount(2);
        for (const name of ['Close', 'Unmute']) await expect(story.getByRole('button', { name })).toBeVisible();
        await expect(story.getByRole('button', { name: 'Back' })).toHaveCount(0);
        const avatar = story.locator('img[src="/avatars/maria-lubin.webp"]');
        const box = await avatar.boundingBox();
        // D2.2 (Figma 10280:28326): a 52 px ring with a 2 px border round the 44 px photo.
        expect(Math.round(box.width)).toBe(44);
        const ring = avatar.locator('xpath=..');
        expect(Math.round((await ring.boundingBox()).width)).toBe(52);
        expect(await ring.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('2px');
        await expect(story.getByText('Meera Nair')).toBeVisible();
        await expect(story.getByText('A short hello')).toHaveCount(0); // the name alone (31 Dec; Figma 10945:12194)
        await story.getByRole('button', { name: 'Book a session' }).click();
        await expect(story).toBeHidden();
        await expect(demo.getByTestId('story-viewer-booked')).toBeVisible();

        await demo.getByRole('button', { name: 'Open the video viewer' }).click();
        const video = page.getByRole('dialog', { name: 'Meera Nair — video' });
        await expect(video).toBeVisible();
        await expect(video.getByRole('slider', { name: 'Seek' })).toBeVisible();
        await expect(video.getByText('Swipe up for the next video')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(video).toBeHidden();
        await demo.getByRole('button', { name: 'Open the story viewer' }).click();
        // D3.4: the viewer's left button is ✕ (Close); it has no Back.
        await page.getByRole('dialog', { name: 'Meera Nair — story' }).getByRole('button', { name: 'Close' }).first().click();
        await expect(page.getByRole('dialog', { name: 'Meera Nair — story' })).toBeHidden();
      });

      await test.step('FilterChipRow: Filters, the therapist type, four pills; the count and the choices of an applied row', async () => {
        const demo = page.getByTestId('filter-demo');
        await demo.scrollIntoViewIfNeeded();
        await expect(demo).toHaveAttribute('data-k-skin', 'dec12');
        const row = demo.getByRole('group', { name: 'Filters', exact: true });
        await expect(row.getByRole('button')).toHaveText(['Filters', 'All', 'Expertise', 'Language', 'Availability', 'Price']);
        const example = demo.getByRole('group', { name: 'Filters, two on (example)' });
        await expect(example.getByRole('button', { name: 'Expertise: Stress +1' })).toHaveAttribute('data-active', '');
        await expect(example.getByRole('button', { name: 'Filters (2)' })).toBeVisible();
        // Chips are at least 32 tall; the row scrolls sideways with no scrollbar.
        const chip = await row.getByRole('button', { name: 'Expertise' }).boundingBox();
        expect(chip.height).toBeGreaterThanOrEqual(32);
        const scroller = row.locator('> div').first();
        expect(await scroller.evaluate((el) => getComputedStyle(el).overflowX)).toBe('auto');
      });

      await test.step('the Price menu and the sheet: staged choices, Clear all, Show, Esc drops the draft', async () => {
        const demo = page.getByTestId('filter-demo');
        const row = demo.getByRole('group', { name: 'Filters', exact: true });
        await row.getByRole('button', { name: 'Price' }).click();
        const menu = page.getByRole('dialog', { name: 'Price' });
        await menu.locator('label', { hasText: 'Under ₹1,500' }).click();
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        await expect(demo.getByTestId('filter-applied')).toHaveText('{}');
        await row.getByRole('button', { name: /^Filters/ }).click();
        const sheet = page.getByRole('dialog', { name: 'Filters' });
        await expect(sheet).toBeVisible();
        // Portalled into the scope, so it takes the 12 Dec look.
        expect(await sheet.evaluate((el) => Boolean(el.closest('[data-k-skin="dec12"]')))).toBe(true);
        await sheet.getByRole('tab', { name: 'Price' }).click();
        await sheet.locator('label', { hasText: 'Under ₹1,000' }).click();
        await expect(sheet.getByRole('button', { name: 'Clear all' })).toBeEnabled();
        await sheet.getByRole('button', { name: 'Clear all' }).click();
        await expect(sheet).toBeVisible();
        await expect(sheet.getByRole('button', { name: 'Clear all' })).toBeDisabled();
        await sheet.locator('label', { hasText: 'Under ₹1,000' }).click();
        await sheet.getByRole('button', { name: 'Show 1 therapist' }).click();
        await expect(sheet).toBeHidden();
        await expect(demo.getByTestId('filter-applied')).toHaveText('{"price":["under-1000"]}');
        await expect(row.getByRole('button', { name: 'Price: Under ₹1,000' })).toHaveAttribute('data-active', '');
        // Filters opens on the applied pane; Esc throws a new tick away.
        await row.getByRole('button', { name: /^Filters/ }).click();
        await expect(sheet.getByRole('tab', { name: 'Price, 1 chosen' })).toHaveAttribute('aria-selected', 'true');
        await sheet.locator('label', { hasText: '₹2,000 and above' }).click();
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
        await expect(demo.getByTestId('filter-applied')).toHaveText('{"price":["under-1000"]}');
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

// Story 1.6 adds, at 390 and 1280, the "12 Dec tokens" section: a swatch with
// its name for every new token; the same parts with no scope (today's green
// primary, white label) and inside data-k-skin="dec12" (the lime primary, its
// forest label, lime on hover and pressed, the 60 % black scrim, also on a real
// Sheet portalled into the scope); axe on the section and the scoped sheet; and
// the three loops on the motion tokens, still under reduced motion (the
// journeys' default) and moving at the token speeds with it unset.
const TODAY_TOP = 'rgb(93, 193, 137)'; // green-500
const TODAY_BOTTOM = 'rgb(57, 172, 113)'; // green-600
const LIME_TOP = 'rgb(221, 248, 154)'; // lime-200
const LIME_BOTTOM = 'rgb(209, 244, 110)'; // lime-300
const FOREST = 'rgb(3, 43, 34)';
const WHITE = 'rgb(255, 255, 255)';
const DEC12_TOKENS = [
  '--k-lime-50', '--k-lime-400', '--k-lime-500', '--k-lime-600', '--k-lime-olive', '--k-violet-100', '--k-violet-ink',
  '--k-forest', '--k-warm-surface', '--k-warm-neutral-100', '--k-cream-50', '--k-green-ink', '--k-red-ink',
  '--k-amber-600-figma', '--k-black-60', '--color-k-surface-warm', '--color-k-surface-warm-neutral',
  '--color-k-surface-avatar', '--color-k-surface-lime-soft', '--color-k-surface-violet-soft', '--color-k-ring-start',
  '--color-k-ring-end', '--color-k-glass-hero', '--k-gradient-ring', '--k-blur-glass-hero',
];
const paint = (locator) => locator.evaluate((el) => {
  const cs = getComputedStyle(el);
  return { image: cs.backgroundImage, color: cs.color, background: cs.backgroundColor };
});
const loopStyle = (locator) => locator.evaluate((el) => {
  const cs = getComputedStyle(el);
  return { name: cs.animationName, duration: cs.animationDuration, distance: cs.getPropertyValue('--km-marquee-distance') };
});

for (const width of [390, 1280]) {
  test.describe(`kit page 12 Dec tokens at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`swatches, both looks, the scrim and still loops at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const section = page.locator(sectionOf('dec12-tokens'));
      await expect(section.getByRole('heading', { level: 2, name: '12 Dec tokens' })).toBeVisible();

      await test.step('a swatch with its name for every new token', async () => {
        for (const name of DEC12_TOKENS) {
          const swatch = section.locator(`[data-token="${name}"]`).first();
          await expect(swatch).toContainText(name);
        }
      });

      await test.step('today: the green primary with its white label', async () => {
        const today = page.getByTestId('skin-today');
        await expect(today.getByRole('heading', { level: 3, name: 'Today' })).toBeVisible();
        expect(await today.evaluate((el) => el.closest('[data-k-skin]'))).toBeNull();
        const primary = await paint(page.getByTestId('skin-today-primary'));
        expect(primary.image).toContain(TODAY_TOP);
        expect(primary.image).toContain(TODAY_BOTTOM);
        expect(primary.color).toBe(WHITE);
        expect((await paint(page.getByTestId('skin-today-scrim'))).background).toBe('rgba(13, 20, 15, 0.7)');
      });

      await test.step('12 Dec: the lime primary with its forest label, lime on hover and pressed', async () => {
        const dec12 = page.getByTestId('skin-dec12');
        await expect(dec12).toHaveAttribute('data-k-skin', 'dec12');
        await expect(dec12.getByRole('heading', { level: 3, name: '12 Dec (data-k-skin)' })).toBeVisible();
        for (const id of ['skin-dec12-primary', 'skin-dec12-hover', 'skin-dec12-pressed']) {
          const look = await paint(page.getByTestId(id));
          expect(look.image, id).toContain(LIME_TOP);
          expect(look.image, id).toContain(LIME_BOTTOM);
          expect(look.color, id).toBe(FOREST);
        }
        expect((await paint(dec12)).background).toBe(WHITE);
        expect((await paint(page.getByTestId('skin-dec12-scrim'))).background).toBe('rgba(0, 0, 0, 0.6)');
      });

      await test.step('axe: the section has no serious or critical violation', async () => {
        const record = await scanScreen(page, `Kit · 12 Dec tokens @${width}`, { include: sectionOf('dec12-tokens') });
        expect(record.violations.filter((v) => !v.exception), 'axe violations in the 12 Dec section').toEqual([]);
      });

      await test.step("a real Sheet: today's veil outside the scope, the 60 % black scrim inside it", async () => {
        const veilOf = (title) => page.getByRole('dialog', { name: title }).evaluate((el) => getComputedStyle(el.closest('[data-k-sheet]').parentElement).backgroundColor);
        await page.getByTestId('skin-today-open-sheet').click();
        expect(await veilOf("A sheet in today's look")).toBe('rgba(13, 20, 15, 0.7)');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);

        await page.getByTestId('skin-dec12-open-sheet').click();
        const sheet = page.getByRole('dialog', { name: 'A sheet in the 12 Dec look' });
        await expect(sheet).toBeVisible();
        expect(await veilOf('A sheet in the 12 Dec look')).toBe('rgba(0, 0, 0, 0.6)');
        const done = await paint(sheet.getByRole('button', { name: 'Done' }));
        expect(done.image).toContain(LIME_TOP);
        expect(done.color).toBe(FOREST);
        const record = await scanScreen(page, `Kit · 12 Dec sheet @${width}`, { include: '[data-k-sheet]' });
        expect(record.violations.filter((v) => !v.exception), 'axe violations in the scoped sheet').toEqual([]);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page.getByTestId('skin-dec12-open-sheet')).toBeFocused();
      });

      await test.step('reduced motion: the ring, the row and the sheen stand still', async () => {
        for (const id of ['loop-ring', 'loop-marquee', 'loop-sheen']) {
          expect((await loopStyle(page.getByTestId(id))).name, id).toBe('none');
        }
        expect(await page.getByTestId('loop-sheen').evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });

  test.describe(`kit page 12 Dec loops with motion at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: 'no-preference' });

    test(`the loops move at the token speeds at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      await expect(page.getByRole('heading', { level: 2, name: '12 Dec tokens' })).toBeVisible();

      const ring = await loopStyle(page.getByTestId('loop-ring'));
      expect(ring).toMatchObject({ name: 'km-spin', duration: '8s' });
      const sheen = await loopStyle(page.getByTestId('loop-sheen'));
      expect(sheen).toMatchObject({ name: 'km-sheen', duration: '4s' });
      // The heading is in the server HTML; --km-marquee-distance is set by the
      // sample's layout effect once React hydrates. Wait for it rather than read
      // it at first paint (on a slow runner, linux CI, it was still unset: 0).
      const track = page.getByTestId('loop-marquee');
      await expect.poll(async () => Number((await loopStyle(track)).distance)).toBeGreaterThan(100);
      const marquee = await loopStyle(track);
      expect(marquee.name).toBe('km-marquee');
      const distance = Number(marquee.distance);
      expect(parseFloat(marquee.duration)).toBeCloseTo(distance / 30, 2);
      // It really moves, at 30 px/s: each sample reads the offset and the
      // animation's own clock in the same frame (a slow runner's stalls do not
      // count), and the offset is 30 px per second of that clock, wrapping
      // every set. Two samples over a second apart show the clock runs.
      const sample = () => track.evaluate((el) => {
        const anim = el.getAnimations().find((a) => a.animationName === 'km-marquee');
        return { x: new DOMMatrix(getComputedStyle(el).transform).m41, t: Number(anim?.currentTime ?? NaN), playing: anim?.playState === 'running' };
      });
      const offBy = ({ x, t }) => {
        const d = Math.abs(-x - ((t / 1000) * 30) % distance);
        return Math.min(d, distance - d); // across the wrap
      };
      const first = await sample();
      expect(first.playing).toBe(true);
      await expect.poll(async () => (await sample()).t - first.t).toBeGreaterThan(1000);
      const second = await sample();
      expect(Math.abs(second.x - first.x)).toBeGreaterThan(1);
      expect(offBy(first)).toBeLessThan(1);
      expect(offBy(second)).toBeLessThan(1);

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

for (const width of [390, 1280]) {
  test.describe(`kit page booking composites at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`StepHeader, Bill and PriceRow at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('booking-kit');
      await expect(kit).toHaveAttribute('data-k-skin', 'dec12');
      await kit.scrollIntoViewIfNeeded();
      await expect(kit.getByRole('heading', { level: 2, name: 'StepHeader' })).toBeVisible();

      await test.step('StepHeader: 56 tall, a 40 px Back, the photo and name centred, the step ring only when asked', async () => {
        const headers = page.getByTestId('step-header-demo').locator('[data-step-header]');
        await expect(headers).toHaveCount(2);
        const first = headers.first();
        expect((await first.boundingBox()).height).toBe(56);
        const backBtn = first.getByRole('button', { name: 'Back' });
        const b = await backBtn.boundingBox();
        expect([b.width, b.height]).toEqual([40, 40]);
        await backBtn.click();
        await expect(page.getByTestId('step-header-backs')).toHaveText('Back pressed 1 times');
        const bar = await first.boundingBox();
        const who = await first.getByText('Meera Nair').locator('..').boundingBox();
        expect(Math.abs((who.x + who.width / 2) - (bar.x + bar.width / 2))).toBeLessThan(2);
        expect(who.height).toBe(28); // the photo (31 Dec: no pill round it; Figma 10901:6990)
        await expect(first.getByText(/^Step /)).toHaveCount(0);
        await expect(headers.nth(1).getByText('Step 2 of 3')).toBeVisible();
        await expect(headers.nth(1).getByText('MN')).toBeVisible();
      });

      await test.step('Bill: its rows, the total, "You saved"; discounts in the brand colour', async () => {
        const bills = page.getByTestId('bill-demo').locator('[data-bill]');
        await expect(bills).toHaveCount(2);
        const full = bills.first();
        await full.scrollIntoViewIfNeeded();
        await expect(full.locator('[data-price-row]')).toHaveCount(4);
        for (const t of ['Plan Total', '(3 session x ₹1,299)', '₹3,897', 'Pack discount', 'Coupon', 'Govt. Taxes', 'Total', '₹3,417']) {
          await expect(full.getByText(t, { exact: true })).toBeVisible();
        }
        await expect(full.getByText('You saved ₹498 on this booking')).toBeVisible();
        await expect(full.getByText('− ₹298')).toHaveCSS('color', 'rgb(94, 131, 0)'); // Figma text/brand #5E8300 (17 Dec fidelity; was olive-700 #527300)
        await expect(bills.nth(1).getByText(/You saved/)).toHaveCount(0);
        const box = await full.boundingBox();
        expect(box.width).toBeLessThanOrEqual(370);
      });

      await test.step('axe: no serious or critical violations in the section', async () => {
        const record = await scanScreen(page, `Kit · booking composites @${width}`, { include: '#kit-booking' });
        // The Bill's discounts are Figma's text/brand #5E8300 (4.44:1 on white), as Booking's
        // Review draws them (17 Dec fidelity): a Figma-drawn contrast miss, counted in the
        // axe baseline, not a regression of the kit.
        const figmaOlive = (v) => v.rule === 'color-contrast' && v.fg === '#5e8300';
        expect(record.violations.filter((v) => !v.exception && !figmaOlive(v)), 'serious or critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });
  });
}

// Story 4.1 adds, at 390 and 1280, the listing's parts: TopBar (Home's bar, shared),
// FilterChipRow's reveal, FilterSheet on its own with the listing's seven tabs, and the TherapistGrid section.
for (const width of [390, 1280]) {
  test.describe(`kit page listing parts at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`TopBar, FilterChipRow props, the listing sheet and TherapistGrid at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const demo = page.getByTestId('listing-demo');
      await expect(demo).toHaveAttribute('data-k-skin', 'dec12');
      await demo.scrollIntoViewIfNeeded();

      await test.step('TopBar: 72 tall; the menu mark on phones, the links on a laptop; Log In', async () => {
        const bar = demo.locator('[data-top-bar]');
        expect((await bar.boundingBox()).height).toBe(72);
        await expect(bar.getByRole('button', { name: 'Log in' })).toBeVisible();
        await expect(bar.getByRole('link', { name: 'Koott home' })).toBeVisible();
        if (width < 1100) {
          await expect(bar.getByRole('button', { name: 'Menu' })).toBeVisible();
          await expect(bar.getByRole('link', { name: 'How it works' })).toBeHidden();
        } else {
          await expect(bar.getByRole('button', { name: 'Menu' })).toBeHidden();
          await expect(bar.getByRole('link', { name: 'How it works' })).toBeVisible();
        }
      });

      await test.step('FilterChipRow: a price applied; reveal scrolls the Availability chip into the row', async () => {
        const row = demo.getByRole('group', { name: 'Filters, a price applied (example)' });
        await expect(row.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
        await expect(row.getByRole('button', { name: 'Expertise' })).not.toHaveAttribute('data-active', '');
        const scroller = row.locator('> div').first();
        expect(await scroller.evaluate((el) => el.scrollLeft)).toBe(0);
        await demo.getByRole('button', { name: 'Show the Availability chip' }).click();
        await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
        const chip = await row.getByRole('button', { name: 'Availability' }).boundingBox();
        const box = await scroller.boundingBox();
        expect(chip.x + chip.width).toBeLessThanOrEqual(box.x + box.width + 1);
      });

      await test.step('FilterSheet: seven tabs in Figma\'s order; the search also looks in the other tabs', async () => {
        await demo.getByRole('button', { name: 'Open the listing sheet' }).click();
        const sheet = page.getByRole('dialog', { name: 'Filters' });
        await expect(sheet).toBeVisible();
        expect(await sheet.evaluate((el) => Boolean(el.closest('[data-k-skin="dec12"]')))).toBe(true);
        await expect(sheet.getByRole('tab')).toHaveText(['Therapist type', 'Conditions', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price']);
        await expect(sheet.getByRole('tab', { name: 'Expertise' })).toHaveAttribute('aria-selected', 'true');
        const search = sheet.getByRole('searchbox', { name: 'Search expertise' });
        await expect(search).toHaveAttribute('placeholder', 'Search expertise');
        await search.fill('sle');
        await expect(sheet.getByText('Related, in Conditions')).toBeVisible();
        await expect(sheet.getByRole('checkbox')).toHaveCount(2);
        await search.fill('zzz');
        await expect(sheet.getByText('Nothing for “zzz”')).toBeVisible();
        const record = await scanScreen(page, `Kit · listing sheet @${width}`, { include: '[role="dialog"]' });
        expect(record.violations.filter((v) => !v.exception), 'axe violations in the listing sheet').toEqual([]);
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
      });

      await test.step('TherapistGrid: two cards, one column on phones, side by side on a laptop', async () => {
        const grid = demo.getByRole('list', { name: 'Therapists (example)' });
        const cells = grid.locator('[data-grid-item]');
        await expect(cells).toHaveCount(2);
        await cells.first().scrollIntoViewIfNeeded();
        const a = await cells.nth(0).boundingBox();
        const b = await cells.nth(1).boundingBox();
        if (width < 768) expect(b.y).toBeGreaterThan(a.y + a.height - 1);
        else expect(Math.round(b.y)).toBe(Math.round(a.y));
        expect(a.width).toBeLessThanOrEqual(362);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

for (const width of [390, 1280]) {
  test.describe(`kit page account composites at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`SessionCard at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('account-kit');
      await expect(kit).toHaveAttribute('data-k-skin', 'dec12');
      await kit.scrollIntoViewIfNeeded();
      await expect(kit.getByRole('heading', { level: 2, name: 'SessionCard' })).toBeVisible();
      const cards = page.getByTestId('session-card-demo').locator('[data-session-card]');
      await expect(cards).toHaveCount(5);

      await test.step('past: its chip, the India day, the reference or what was refunded; the stars; Details', async () => {
        const rate = cards.nth(0);
        await rate.scrollIntoViewIfNeeded();
        for (const t of ['Meera Nair', 'Done', 'Thu, 26 Nov, 6:00 PM']) await expect(rate.getByText(t, { exact: true })).toBeVisible();
        // A tap on the fourth star's glyph (its label: the input itself is visually hidden).
        const stars = rate.getByRole('radiogroup', { name: 'Rate your session with Meera Nair' });
        await stars.locator('label').filter({ has: page.getByRole('radio', { name: '4 stars' }) }).click();
        await expect(stars.getByRole('radio', { name: '4 stars' })).toBeChecked();
        await expect(cards.nth(1).getByText('Cancelled', { exact: true })).toBeVisible();
        await expect(cards.nth(1).getByText('₹1,200 refunded')).toBeVisible();
        await expect(cards.nth(2).getByText('Missed', { exact: true })).toBeVisible();
        await expect(cards.nth(2).getByText('ID C81F2A90')).toBeVisible();
        await expect(cards.nth(2).getByText(/refunded/)).toHaveCount(0);
        await expect(cards.nth(2).getByRole('radio')).toHaveCount(0);
        const box = await rate.boundingBox();
        expect(box.width).toBeLessThanOrEqual(370);
        await rate.getByRole('button', { name: 'Details of your session with Meera Nair' }).click();
        await expect(page.getByTestId('session-card-opened')).toHaveText('Opened 1 times');
      });

      await test.step('next: IST first; the client zone after it only abroad, the old time struck; the lime Join, or when it opens', async () => {
        const india = cards.nth(3);
        const abroad = cards.nth(4);
        await india.scrollIntoViewIfNeeded();
        await expect(india.locator('[data-session-clock]')).toHaveText(/^Thu, 10 Dec, 6:00 PM\s*IST$/);
        await expect(abroad.locator('[data-session-clock]')).toHaveText(/^Thu, 10 Dec, 6:00 PM\s*IST\s*or 12:30 PM\s*GMT$/);
        await expect(abroad.locator('s')).toHaveText(/Wed, 9 Dec, 6:00 PM/);
        await expect(india.locator('s')).toHaveCount(0);
        await expect(india.getByRole('link', { name: 'meet.google.com/kot-tegt-abc' })).toHaveAttribute('href', 'https://meet.google.com/kot-tegt-abc');
        await expect(india.getByRole('button', { name: 'Copy the meeting link' })).toBeVisible();
        await india.getByRole('button', { name: 'Join session' }).click();
        await expect(page.getByTestId('session-card-opened')).toHaveText('Opened 2 times');
        await expect(abroad.getByRole('button', { name: 'Join session' })).toHaveCount(0);
        await expect(abroad.getByText('Join opens at 5:50 PM IST')).toBeVisible();
      });

      await test.step('PackCard: Session Pack, Validity only when given, the pips and "n/N left", Book Follow-up only while any are left', async () => {
        const packs = page.getByTestId('pack-card-demo').locator('[data-pack-card]');
        await expect(packs).toHaveCount(3);
        const withValidity = packs.nth(0);
        await withValidity.scrollIntoViewIfNeeded();
        for (const t of ['Session Pack', '3 Sessions', 'Validity', '3 Months', '2/3 left']) {
          await expect(withValidity.getByText(t, { exact: true })).toBeVisible();
        }
        await expect(packs.nth(1).getByText('Validity', { exact: true })).toHaveCount(0);
        await expect(packs.nth(1).getByText('3/6 left', { exact: true })).toBeVisible();
        await expect(packs.nth(2).getByRole('button')).toHaveCount(0);
        const book = withValidity.getByRole('button', { name: 'Book Follow-up' });
        await expect(book).toHaveCSS('color', 'rgb(3, 43, 34)'); // the forest label on the lime primary
        await expect(withValidity.getByText('2/3 left', { exact: true })).toHaveCSS('color', 'rgb(83, 94, 88)'); // neutral-600
        const box = await withValidity.boundingBox();
        expect(box.width).toBeLessThanOrEqual(370);
        await book.click();
        await expect(page.getByTestId('pack-card-booked')).toHaveText('Booked 1 times');
      });

      await test.step('MoneyCard: amount in primary text, the badge in words, the reference, View Details only when given', async () => {
        const cards = page.getByTestId('money-card-demo').locator('[data-money-card]');
        await expect(cards).toHaveCount(3);
        const paid = cards.nth(0);
        await paid.scrollIntoViewIfNeeded();
        for (const t of ['₹3,399', 'Paid', 'ID:', 'order_Pk1HnJ5cX2eW8f', '16 Nov 2026, 6:12 PM', '3 session pack · Meera Nair']) {
          await expect(paid.getByText(t, { exact: true })).toBeVisible();
        }
        await expect(paid.getByText('₹3,399', { exact: true })).toHaveCSS('color', 'rgb(28, 36, 31)'); // text-primary (03-account L1)
        await expect(cards.nth(2).getByRole('button', { name: 'View Details' })).toHaveCount(0);
        const box = await paid.boundingBox();
        expect(box.width).toBeLessThanOrEqual(370);
        await paid.getByRole('button', { name: 'View Details' }).click();
        await expect(page.getByTestId('money-card-opened')).toHaveText('Opened 1 times');
      });

      await test.step('axe: no serious or critical violations in the section', async () => {
        const record = await scanScreen(page, `Kit · account composites @${width}`, { include: '#kit-account' });
        expect(record.violations.filter((v) => !v.exception), 'serious or critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });
  });
}

// Story 7.1 adds, at 390 and 1280, the service pages' sections, drawn through the
// ServicePage template (its own data-k-skin="dec12" root): every section kind and
// text block kind, the checklist and accordions by keyboard, the reviews' dots.
for (const width of [390, 1280]) {
  test.describe(`kit page service page parts at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`ServicePage sections at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('service-page-kit');
      await kit.scrollIntoViewIfNeeded();
      const root = kit.locator('[data-k-skin="dec12"]');
      await expect(root).toHaveCount(1);

      await test.step('every section kind, in order, with one h1 per hero', async () => {
        const kinds = await root.locator('[data-section]').evaluateAll((els) => els.map((e) => e.dataset.section));
        expect(kinds).toEqual(['hero', 'stats', 'therapists', 'steps', 'shapeCards', 'plans', 'reviews', 'band', 'checklist', 'band', 'text', 'teasers', 'faq', 'band', 'hero']);
        await expect(root.getByRole('heading', { level: 1 })).toHaveText(['Service page hero (example)', 'City hero (example)']);
        await expect(root.getByText('Starting from').first()).toBeVisible();
        await expect(root.getByText('₹749')).toBeVisible();
      });

      await test.step('the checklist ticks by keyboard and shows the result', async () => {
        const box = root.getByRole('checkbox', { name: /Worry/ });
        await box.focus();
        await page.keyboard.press('Space');
        await expect(box).toBeChecked();
        await expect(root.getByText('You ticked 1 of 3. Recognising a sign or two is common and not a diagnosis.')).toBeVisible();
      });

      await test.step('accordions open by keyboard; a hospital opens to its maps link', async () => {
        const faq = root.getByRole('button', { name: 'A question?' });
        await faq.focus();
        await page.keyboard.press('Enter');
        await expect(faq).toHaveAttribute('aria-expanded', 'true');
        const hospital = root.getByRole('button', { name: 'Rashid Hospital' });
        await hospital.focus();
        await page.keyboard.press('Enter');
        await expect(root.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute('href', /query=Rashid%20Hospital/);
      });

      await test.step('the reviews\' row scrolls by keyboard; its dots follow', async () => {
        const rail = root.getByRole('list', { name: 'Reviews row (example)' });
        const scrolls = await rail.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        if (scrolls) {
          await rail.focus();
          await page.keyboard.press('ArrowRight');
          await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
          await rail.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
          await expect(rail.locator('xpath=following-sibling::div[@aria-hidden="true"]/span[last()]')).toHaveAttribute('data-current', '');
        }
        await expect(root.getByRole('button', { name: /Show review/ })).toHaveCount(0);
      });

      await test.step('axe: the service page parts', async () => {
        const record = await scanScreen(page, `Kit · service page parts @${width}`, { include: '[data-testid="service-page-kit"]' });
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

// Story 7.2 adds, at 390 and 1280, the hub parts (HubPartsKit): the hero with its
// search box, the card carousel (the row by keyboard; from 768 its arrows by
// keyboard), every topic-row shape, the WhatsApp nudge and the self-check band.
for (const width of [390, 1280]) {
  test.describe(`kit page hub parts at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`hub parts at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('hub-parts-kit');
      await kit.scrollIntoViewIfNeeded();
      await expect(kit.locator('[data-k-skin="dec12"]')).toHaveCount(1);

      await test.step('the parts and their words', async () => {
        await expect(kit.getByRole('heading', { level: 2, name: 'Hub hero (example)' })).toBeVisible();
        await expect(kit.getByRole('searchbox', { name: 'Search (example)' })).toBeVisible();
        await expect(kit.getByRole('region', { name: 'Topic rows (example)' }).getByRole('link')).toHaveCount(17);
        await expect(kit.getByRole('link', { name: 'Chat' })).toHaveAttribute('target', '_blank');
        await expect(kit.getByRole('link', { name: /A self-check \(example\)/ })).toBeVisible();
      });

      await test.step('the carousel: from 768 the arrows work by keyboard; the row scrolls by keyboard', async () => {
        const rail = kit.getByRole('list', { name: 'Card carousel (example)' });
        await rail.scrollIntoViewIfNeeded();
        const next = kit.getByRole('button', { name: 'Next' });
        const prev = kit.getByRole('button', { name: 'Previous' });
        if (width < 768) {
          await expect(next).toBeHidden();
        } else {
          await expect(prev).toBeDisabled();
          await next.focus();
          await page.keyboard.press('Enter');
          await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
          await expect(prev).toBeEnabled();
        }
        const before = await rail.evaluate((el) => el.scrollLeft);
        await rail.focus();
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(before);
      });

      await test.step('axe: the hub parts', async () => {
        const record = await scanScreen(page, `Kit · hub parts @${width}`, { include: '[data-testid="hub-parts-kit"]' });
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

// Story 6.1 adds, at 390 and 1280, the content-page parts (ContentKit): the
// article body, the contact channels, About's gallery (still under reduced
// motion; it takes focus), the name band, a big stat, the advisor carousel
// (Show more opens the bio; the arrows by keyboard), the team list, the paper
// card (inactive with no address), the story carousel (the pager follows the
// arrows), the join card and the company card.
for (const width of [390, 1280]) {
  test.describe(`kit page content parts at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`content parts at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('content-parts-kit');
      await kit.scrollIntoViewIfNeeded();
      await expect(kit.locator('[data-k-skin="dec12"]')).toHaveCount(1);

      await test.step('the parts and their words', async () => {
        await expect(kit.getByRole('heading', { level: 2, name: 'Article heading (example)' })).toBeVisible();
        await expect(kit.getByRole('link', { name: 'care@koott.in' }).first()).toHaveAttribute('href', 'mailto:care@koott.in');
        await expect(kit.getByRole('heading', { level: 2, name: 'koott means company' })).toBeVisible();
        await expect(kit.getByText('A big stat (example)')).toBeVisible();
        await expect(kit.getByRole('button', { name: 'Read the paper' })).toBeDisabled();
        await expect(kit.getByRole('link', { name: 'A link (example)' })).toHaveAttribute('href', '#content-parts');
        await expect(kit.getByRole('region', { name: 'Company card (example)' })).toBeVisible();
      });

      await test.step('the gallery stands still under reduced motion and takes focus', async () => {
        const gallery = kit.getByRole('region', { name: 'Gallery (example)' });
        await gallery.focus();
        await expect(gallery).toBeFocused();
        const name = await gallery.locator('.km-loop-marquee').first().evaluate((el) => getComputedStyle(el).animationName);
        expect(name).toBe('none');
      });

      await test.step('the advisor carousel: Show more, then the arrows by keyboard where the row scrolls', async () => {
        const board = kit.getByRole('region', { name: 'Advisor carousel (example)' });
        const more = board.getByRole('button', { name: 'Show more' }).first();
        await more.click();
        await expect(board.getByText('A longer bio (example).')).toBeVisible();
        await expect(board.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
        const rail = board.getByRole('list', { name: 'Advisor carousel (example)' });
        const scrolls = await rail.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        if (scrolls) {
          const next = board.getByRole('button', { name: 'Next' });
          await next.focus();
          await page.keyboard.press('Enter');
          await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
          await expect(board.getByRole('button', { name: 'Previous' })).toBeEnabled();
        }
      });

      await test.step('the story carousel: the pager follows the arrows', async () => {
        const story = kit.locator('section[aria-labelledby="kit-story-title"]');
        await story.scrollIntoViewIfNeeded();
        await expect(story.getByText('1 / 3')).toBeVisible();
        await story.getByRole('button', { name: 'Next' }).click();
        await expect(story.getByText('2 / 3')).toBeVisible();
        await expect(story.getByRole('button', { name: 'Previous' })).toBeEnabled();
      });

      await test.step('axe: the content parts', async () => {
        const record = await scanScreen(page, `Kit · content parts @${width}`, { include: '[data-testid="content-parts-kit"]' });
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

// Story 6.2 adds, at 390 and 1280, the blog parts (BlogKit): the blue hub hero
// with Figma's wordmark, the tile rows, the editor's pick, post rows and cards,
// the pages, the post's hero (both chips), the contents list (its anchor
// lands), key points, the article body's blocks and the people's cards.
for (const width of [390, 1280]) {
  test.describe(`kit page blog parts at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`blog parts at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('blog-parts-kit');
      await kit.scrollIntoViewIfNeeded();
      await expect(kit.locator('[data-k-skin="dec12"]')).toHaveCount(1);

      await test.step('the parts and their words', async () => {
        await expect(kit.getByRole('img', { name: 'കൂട്ടക്ഷരങ്ങൾ' })).toBeVisible();
        await expect(kit.getByRole('region', { name: 'Tile rows (example)' }).getByRole('link')).toHaveCount(5);
        await expect(kit.getByRole('heading', { level: 3, name: "An editor's pick (example)" })).toBeVisible();
        await expect(kit.getByRole('navigation', { name: 'Pages (example)' }).getByRole('link')).toHaveText(['1', '2', '3', '12']);
        await expect(kit.getByRole('heading', { level: 2, name: 'An article title (example)' })).toBeVisible();
        await expect(kit.getByText('Verified by', { exact: true })).toBeVisible();
        await expect(kit.getByText('AR', { exact: true }).first()).toBeAttached();
        await expect(kit.getByRole('complementary', { name: 'Key points' }).getByRole('listitem')).toHaveCount(2);
        await expect(kit.getByRole('link', { name: 'Written by A writer (example)' })).toBeVisible();
      });

      await test.step('the contents list lands on its heading', async () => {
        await kit.getByRole('navigation', { name: 'This article includes' }).getByRole('link', { name: 'An article heading (example)' }).click();
        await expect(page).toHaveURL(/#kit-article-heading$/);
        await expect(kit.getByRole('heading', { level: 2, name: 'An article heading (example)' })).toBeInViewport();
      });

      await test.step('axe: the blog parts', async () => {
        const record = await scanScreen(page, `Kit · blog parts @${width}`, { include: '[data-testid="blog-parts-kit"]' });
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

// Story 6.3 adds, at 390 and 1280, the careers and events parts (EventsKit):
// the warm hub hero, the careers cards, the role rows and their tags, the
// pill sizes and PillButton, the events hero's poster stack, the made covers
// and the timeline (a poster card, a made-cover card, a cancelled one).
for (const width of [390, 1280]) {
  test.describe(`kit page careers and events parts at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`careers and events parts at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/kit');
      const kit = page.getByTestId('events-parts-kit');
      await kit.scrollIntoViewIfNeeded();
      await expect(kit.locator('[data-k-skin="dec12"]')).toHaveCount(1);

      await test.step('the parts and their words', async () => {
        await expect(kit.getByRole('heading', { level: 2, name: 'A careers headline (example)' })).toBeVisible();
        await expect(kit.getByRole('button', { name: 'A pill button (example)' })).toBeVisible();
        await expect(kit.getByRole('link', { name: /A clinical role \(example\)/ })).toHaveAttribute('href', '/jobs/kit-role-1');
        await expect(kit.locator('[data-event-card]')).toHaveCount(3);
        await expect(kit.locator('[data-event-card="kit-event-3"]')).toContainText('Cancelled');
      });

      await test.step('axe: the careers and events parts', async () => {
        const record = await scanScreen(page, `Kit · careers and events parts @${width}`, { include: '[data-testid="events-parts-kit"]' });
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
