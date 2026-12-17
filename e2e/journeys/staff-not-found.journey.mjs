// Story 16.1, requirement 6 (Decision 2026-12-11): an unknown address under a staff
// portal answers 404 with the staff not-found block (src/components/errors/
// StaffNotFound.jsx) inside the portal's shell; under /tasks, which has no shell,
// the block on its own. Never the public frame (PageShell's header and footer) or
// the public 404's green. The public 404 itself is unchanged (the screenshot gate).

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from '../support/mockBackend.mjs';
import { startJourney } from './support/journey.mjs';

/** The admin's What's new version (src/components/admin/tour/tours.js), so its first-visit intro counts as seen. */
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

const TEXT = "We couldn't find the page you were looking for. It might have been moved or deleted.";

/** No public frame and none of the public 404's green on the screen. */
async function expectNoPublicFrame(page) {
  // The 404 document is drawn in the browser; the site's preloader is off (StaffNotFound).
  await expect(page.locator('#initial-loader')).toBeHidden();
  await expect(page.locator('#koott-splash')).toBeHidden();
  await expect(page.getByText('Oops!')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Go back home' })).toHaveCount(0);
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
  const green = await page.evaluate(() => [...document.querySelectorAll('body *')].some((el) => {
    const s = getComputedStyle(el);
    return [s.color, s.backgroundColor, s.borderTopColor].includes('rgb(2, 85, 69)');
  }));
  expect(green, 'no #025545 on the screen').toBe(false);
}

for (const { path, role, home, title } of [
  { path: '/admin/nope', role: 'admin', home: '/admin', title: 'Admin' },
  { path: '/finance/nope', role: 'finance', home: '/finance', title: 'Finance' },
  { path: '/psychologist/nope', role: 'psychologist', home: '/psychologist', title: 'Psychologist' },
]) {
  test(`${path} as ${role}: 404, the block inside the shell`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await startJourney(page, { baseURL });
    await signIn(page, role);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
    const res = await page.goto(path);
    expect(res.status(), path).toBe(404);
    const main = page.locator('main#admin-main');
    await expect(main).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Side menu' }).getByRole('navigation', { name: 'Admin' })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('heading', { level: 1 })).toHaveText(title);
    const block = main.locator('[data-staff-not-found]');
    await expect(block.getByRole('heading', { level: 2, name: 'Page not found' })).toBeVisible();
    await expect(block.getByText(TEXT)).toBeVisible();
    await expect(block.getByRole('link', { name: 'Back to dashboard' })).toHaveAttribute('href', home);
    await expectNoPublicFrame(page);
    await block.getByRole('link', { name: 'Back to dashboard' }).click();
    await expect(page).toHaveURL(`${baseURL}${home}`);
    expect(errors, 'no uncaught page errors').toEqual([]);
  });
}

test('/tasks/nope as staff: 404, the block on its own', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startJourney(page, { baseURL });
  await signIn(page, 'staff');
  const res = await page.goto('/tasks/nope');
  expect(res.status()).toBe(404);
  const block = page.locator('[data-staff-not-found]');
  await expect(block.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expect(block.getByText(TEXT)).toBeVisible();
  await expect(block.getByRole('link', { name: 'Back to dashboard' })).toHaveAttribute('href', '/staff');
  await expect(page.locator('#admin-main')).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expectNoPublicFrame(page);
});
