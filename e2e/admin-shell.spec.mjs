// The admin shell (redesign Phase 6): old URLs redirect, the skip link is
// the first Tab stop, and the phone tab bar fits a 375px screen. /marketing
// (S7.1): the marketing role gets its own nav and none of the admin-only calls.
import { expect, test } from '@playwright/test';
import { openAs, topBarTitle } from './support/smoke.mjs';
import { MARKETING_HIGHLIGHTS, MARKETING_TRAFFIC } from './support/smokePages.mjs';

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

test('marketing: own nav, no admin-only calls, and /marketing fits a 375px screen', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'marketing', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  try {
    const { page, requests } = tab;
    tab.setApi({
      'GET /marketing/meta': { today: '2026-12-08', environments: { production: 1 } },
      'GET /marketing/highlights': MARKETING_HIGHLIGHTS,
      'GET /marketing/traffic': MARKETING_TRAFFIC,
      'GET /marketing/live': { activeNow: 0, events: [] },
    });
    await page.goto('/marketing');
    await expect(topBarTitle(page)).toHaveText('Highlights');
    await expect(page.locator('main').getByText('Key stats')).toBeVisible();
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    for (const name of ['Highlights', 'Blog', 'Tasks']) await expect(tabs.getByRole('link', { name })).toBeVisible();
    await expect(tabs.getByRole('link', { name: 'Highlights' })).toHaveAttribute('aria-current', 'page');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // The range lives in the URL and carries to Traffic (S7.2).
    await page.getByRole('combobox', { name: 'Date range' }).selectOption('last7');
    await expect(page).toHaveURL(/\/marketing\?range=last7&compare=previous&env=production$/);
    await page.getByRole('link', { name: 'Go to Traffic' }).click();
    await expect(page).toHaveURL(/\/marketing\/traffic\?range=last7&compare=previous&env=production$/);
    await expect(page.locator('main').getByText('Sessions by device')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // No bell; search lists pages only.
    await expect(page.getByRole('button', { name: /^Inbox/ })).toHaveCount(0);
    await tabs.getByRole('button', { name: 'Search' }).click();
    const palette = page.getByRole('dialog', { name: 'Go to a page' });
    await palette.getByRole('searchbox').fill('event');
    await expect(palette.getByRole('menuitem', { name: /Event results/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    // More: the marketing groups only.
    await tabs.getByRole('button', { name: 'More' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    for (const name of ['Analytics', 'Content', 'Work']) await expect(menu.getByRole('group', { name })).toBeVisible();
    await expect(menu.getByRole('group', { name: 'Clients & sessions' })).toHaveCount(0);
    const adminOnly = requests.filter((r) => /^\/admin\/(nav-counts|inbox|search)(\/|$)/.test(r.path));
    expect(adminOnly).toEqual([]);
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});
