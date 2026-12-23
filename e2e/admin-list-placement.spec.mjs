// A list that opens upwards on a staff page taller than the window: one press on the field opens
// it above the field and picks nothing (src/styles/board/globals.css, body:has(.board-root)).
// Raw mouse presses: locator.click() would scroll the field to where the list opens downwards.
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { mockBackend, signIn } from './support/mockBackend.mjs';
import { openAs } from './support/smoke.mjs';
import { FINANCE_PAGES } from './support/smokePages.mjs';

const WHATS_NEW_VERSION = fs.readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

for (const [width, height] of [[1280, 860], [390, 844]]) {
  test(`Status low in the window, ${width} wide: one press opens its list above it and picks nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const { state } = await mockBackend(page);
    // The fault needs a page taller than the window.
    for (let i = 0; i < 12; i += 1) state.sessions.push({ ...state.sessions[0], id: `s-more-${i}` });
    await signIn(page);
    await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
    await page.goto('/admin/bookings?booking=s-other');
    const drawer = page.getByRole('dialog', { name: 'Kiran Das' });
    await drawer.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('dialog', { name: 'More actions' }).getByRole('button', { name: 'Edit', exact: true }).click();
    const status = page.getByRole('dialog', { name: 'Edit booking' }).getByRole('button', { name: /Status$/ });
    await expect(status).toHaveText('Booked');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThan(20);

    // The field's middle about 190px above the foot of the window, and at rest there.
    await expect.poll(async () => {
      const box = await status.boundingBox();
      const off = Math.round(box.y + box.height / 2 - (height - 190));
      if (Math.abs(off) > 10) {
        await page.mouse.move(width - 150, height / 2);
        await page.mouse.wheel(0, off);
      }
      return Math.abs(off);
    }).toBeLessThanOrEqual(10);

    const field = await status.boundingBox();
    await page.mouse.move(field.x + field.width / 2, field.y + field.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    const list = page.getByRole('listbox');
    await expect(list.getByRole('option', { name: 'Booked', exact: true })).toBeVisible();
    await expect(status).toHaveText('Booked');
    await expect.poll(async () => {
      const box = await list.boundingBox();
      return box.y + box.height;
    }).toBeLessThanOrEqual(field.y);
  });
}

test('a wide table does not make a staff page wider than a phone', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'finance');
  const { page } = tab;
  tab.setApi(FINANCE_PAGES.find((p) => p.path === '/finance/sessions').api);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/finance/sessions');
  await expect(page.locator('#admin-main table').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await tab.close();
});

test('on a scrolled page a list that opens downwards has its full height', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'admin');
  const { page } = tab;
  tab.setApi({});
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  await page.setViewportSize({ width: 390, height: 844 });
  // Its content is a BoardRoot of its own inside the page's main, as on many staff pages.
  await page.goto('/admin/kit');
  const field = page.locator('#admin-main').getByRole('button', { name: /^Choose a therapist/ }).first();
  await field.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 130));
  await field.click();
  await expect(page.getByRole('option').first()).toBeVisible();
  // Three rows of about 35px; it was squeezed to 10px when the main was the box it is placed against.
  await expect.poll(async () => (await page.locator('[data-placement]').boundingBox()).height).toBeGreaterThan(80);
  await tab.close();
});
