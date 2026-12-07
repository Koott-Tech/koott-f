// The admin shell (redesign Phase 6): old URLs redirect, the skip link is
// the first Tab stop, and the phone tab bar fits a 375px screen.
import { expect, test } from '@playwright/test';
import { openAs, topBarTitle } from './support/smoke.mjs';

test.describe('admin shell', () => {
  let tab;
  test.beforeAll(async ({ browser }, testInfo) => {
    tab = await openAs(browser, testInfo, 'admin');
  });
  test.afterAll(async () => {
    await tab?.close();
  });
  test.beforeEach(() => {
    tab.errors.length = 0;
    tab.setApi({});
  });
  test.afterEach(() => {
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  });

  for (const [from, to] of [
    ['/admin/doctors', '/admin/therapists'],
    ['/admin/today', '/admin'],
    ['/admin/timeline?client=1', '/admin/users?client=1'],
  ]) {
    test(`${from} redirects to ${to}`, async () => {
      const { page } = tab;
      await page.goto(from);
      await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === to);
      await expect(page.getByRole('navigation', { name: 'Admin' })).toBeVisible();
    });
  }

  test('Tab shows "Skip to main content", which moves focus to the page', async () => {
    const { page } = tab;
    await page.goto('/admin/coupons');
    await expect(topBarTitle(page)).toHaveText('Coupons');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await skip.press('Enter');
    await expect(page.locator('#admin-main')).toBeFocused();
  });
});

test('phone (375px): tab bar shows and nothing overflows the page', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'admin', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  try {
    const { page } = tab;
    await page.goto('/admin');
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs).toBeVisible();
    for (const name of ['Home', 'Bookings', 'Leads']) await expect(tabs.getByRole('link', { name })).toBeVisible();
    for (const name of ['Search', 'More']) await expect(tabs.getByRole('button', { name })).toBeVisible();
    await expect(tabs.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    // The laptop sidebar is hidden; the page is no wider than the screen.
    await expect(page.getByRole('complementary', { name: 'Side menu' })).toBeHidden();
    await expect(topBarTitle(page)).toHaveText('Home');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // More opens the full nav.
    await tabs.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('navigation', { name: 'Admin' })).toBeVisible();
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});
