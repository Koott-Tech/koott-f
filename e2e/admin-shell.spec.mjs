// The admin shell (redesign Phase 6): old URLs redirect, the skip link is
// the first Tab stop, and the phone tab bar fits a 375px screen. /marketing
// (S7.1): the marketing role gets its own nav and none of the admin-only calls.
// S7.2: every analytics section is its own page, fits 375px, and the old
// /marketing/sections?section= links land on them. S7.3: the content and
// work pages fit 375px too.
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs, topBarTitle } from './support/smoke.mjs';
import {
  ASSESSMENT_PAGES_API,
  BETTER_PARENTING_API,
  BLOG_CALENDAR_API,
  EVENT_RESULTS_API,
  FINANCE_PAGES,
  MARKETING_API,
  MARKETING_HIGHLIGHTS,
  MARKETING_TRAFFIC,
  PSYCHOLOGIST_PAGES,
  TASK,
} from './support/smokePages.mjs';

// The admin's "What's new" intro opens on a first visit and holds focus and the
// pointer (a modal). These tests are about the shell, so the intro is marked seen,
// as admin-bookings.spec and the staff journeys do.
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const introSeen = (page) => page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);

test.describe('admin shell', () => {
  let tab;
  test.beforeAll(async ({ browser }, testInfo) => {
    tab = await openAs(browser, testInfo, 'admin');
    await introSeen(tab.page);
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
    await introSeen(page);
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

test('marketing: every analytics section fits a 375px screen, and old /marketing/sections links land', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'marketing', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  try {
    const { page } = tab;
    tab.setApi(MARKETING_API);
    const pages = [
      ['/marketing/real-time', 'Real-time', 'Pages they are on'],
      ['/marketing/live', 'Live feed', 'Latest activity'],
      ['/marketing/reports', 'Reports', 'Booking Funnel'],
      ['/marketing/reports/booking-funnel', 'Booking Funnel', 'Where sessions stopped'],
      ['/marketing/bookings', 'Bookings & slots', 'Slot opening history'],
      ['/marketing/pages', 'Edit pages', 'Hidden from Google'],
    ];
    for (const [path, heading, shows] of pages) {
      await page.goto(path);
      const main = page.locator('main');
      await expect(main.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(main.getByText(shows).first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} is no wider than the screen`).toBeLessThanOrEqual(0);
    }
    // No tab row and no "Reports & more" on any analytics page.
    await expect(page.getByRole('navigation', { name: 'Analytics sections' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Reports & more' })).toHaveCount(0);

    // Bookmarked links to the old dashboard's sections land on the new pages,
    // with their range.
    const q = 'range=last7&compare=previous&env=production';
    const redirects = [
      [`section=report%3Abooking-funnel&${q}`, /\/marketing\/reports\/booking-funnel\?/],
      [`section=report%3Arealtime&${q}`, /\/marketing\/real-time\?/],
      [`section=ops&${q}`, /\/marketing\/bookings\?/],
      [`section=pages&${q}`, /\/marketing\/pages\?/],
      [`section=live&${q}`, /\/marketing\/live\?/],
      [`section=reports&${q}`, /\/marketing\/reports\?/],
      [q, /\/marketing\/reports\?/],
    ];
    for (const [query, to] of redirects) {
      await page.goto(`/marketing/sections?${query}`);
      await expect(page).toHaveURL(to);
      expect(page.url()).toContain('range=last7');
    }
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('S7.3: the marketing content and work pages fit a 375px screen', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'marketing', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  try {
    const { page } = tab;
    tab.setApi({
      ...BLOG_CALENDAR_API,
      ...EVENT_RESULTS_API,
      ...ASSESSMENT_PAGES_API,
      'GET /tasks': { tasks: [TASK], me: { type: 'user', id: 'u-mkt' } },
    });
    const pages = [
      ['/marketing/blog-calendar', 'Blog calendar', 'Sleep and teens'],
      ['/marketing/blog-calendar?view=month', 'Blog calendar', 'This month'],
      ['/marketing/event-results', 'Event results', 'Mindful parenting'],
      ['/marketing/assessments', 'Assessment pages', 'ADHD assessment'],
      ['/marketing/assessments?assessmentPage=a1', 'Assessment pages', 'ADHD assessment'],
      ['/marketing/tasks', null, 'Call Asha about her package'],
    ];
    for (const [path, heading, shows] of pages) {
      await page.goto(path);
      const main = page.locator('main');
      if (heading) await expect(main.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(page.getByText(shows).first()).toBeVisible();
      expect(await fits(page), `${path} is no wider than the screen`).toBeLessThanOrEqual(0);
    }
    // One TaskDock: the shell's, in the top bar.
    await page.goto('/marketing/tasks');
    await expect(page.getByText('Call Asha about her package').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Quick add a task' })).toHaveCount(1);
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});

test('S7.3: Assessment pages and Better Parenting fit a 375px screen as superadmin', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'superadmin', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  try {
    const { page } = tab;
    tab.setApi({ ...ASSESSMENT_PAGES_API, ...BETTER_PARENTING_API });
    for (const [path, heading, shows] of [
      ['/admin/assessments', 'Assessment pages', 'ADHD assessment'],
      ['/admin/better-parenting', 'Better Parenting', 'Parenting toddlers'],
    ]) {
      await page.goto(path);
      await expect(page.locator('main').getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(page.locator('main').getByText(shows).first()).toBeVisible();
      expect(await fits(page), `${path} is no wider than the screen`).toBeLessThanOrEqual(0);
    }
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});

// Story 9.2 (Phase 0 merges U4, U5): the superadmin copies of the Assessment
// pages and Better Parenting lists are one 308 each to their /admin page,
// query kept (next.config.mjs, beside the S1.2 superadmin moves; 307 until U1).
test('9.2: /superadmin/assessments and /superadmin/better-parenting are one 308 to /admin, query kept', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'superadmin');
  try {
    const { page } = tab;
    tab.setApi({ ...ASSESSMENT_PAGES_API, ...BETTER_PARENTING_API });
    const pathOf = (u) => {
      const url = new URL(u, 'http://app.invalid');
      return `${url.pathname}${url.search}`;
    };
    for (const [from, to, heading, shows] of [
      ['/superadmin/assessments?status=draft', '/admin/assessments?status=draft', 'Assessment pages', 'Assessment pages'],
      ['/superadmin/better-parenting?parentingPage=p1', '/admin/better-parenting?parentingPage=p1', 'Better Parenting', 'Better Parenting'],
      ['/superadmin/assessments', '/admin/assessments', 'Assessment pages', 'ADHD assessment'],
      ['/superadmin/better-parenting', '/admin/better-parenting', 'Better Parenting', 'Parenting toddlers'],
    ]) {
      const first = await page.request.get(from, { maxRedirects: 0 });
      expect(first.status(), from).toBe(308);
      expect(pathOf(first.headers().location), from).toBe(to);
      // The target answers the page itself: exactly one hop.
      const second = await page.request.get(to, { maxRedirects: 0 });
      expect(second.status(), to).toBe(200);

      const res = await page.goto(from);
      let req = res.request();
      let hops = 0;
      while (req.redirectedFrom()) {
        req = req.redirectedFrom();
        hops += 1;
      }
      expect(hops, `${from} takes one redirect`).toBe(1);
      await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === to);
      await expect(page.locator('main').getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(topBarTitle(page)).toHaveText(heading);
      await expect(page.locator('main').getByText(shows).first()).toBeVisible();
    }
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});

// Story 16.1 (K1): the superadmin's Finance and Psychologist pages are the
// portals' own; each old /superadmin URL is one 308 to the portal page, query kept
// (next.config.mjs, beside the S1.2 and 9.2 superadmin moves).
test('16.1: /superadmin/finance/* and /superadmin/psychologist/* are one 308 to the portal page, query kept', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'superadmin');
  try {
    const { page } = tab;
    const pathOf = (u) => {
      const url = new URL(u, 'http://app.invalid');
      return `${url.pathname}${url.search}`;
    };
    const FORECAST_API = FINANCE_PAGES.find((p) => p.path === '/finance/targets').api;
    const SESSIONS_API = PSYCHOLOGIST_PAGES.find((p) => p.path === '/psychologist/sessions').api;
    tab.setApi({ ...FORECAST_API, ...SESSIONS_API });
    for (const [from, to, title, shows] of [
      ['/superadmin/finance/targets', '/finance/targets', 'Targets & forecast', 'Sales so far'],
      ['/superadmin/psychologist/sessions?x=1', '/psychologist/sessions?x=1', 'My sessions', 'Asha'],
      ['/superadmin/finance', '/finance', 'Finance overview', 'Total sessions'],
      ['/superadmin/psychologist', '/psychologist', 'Psychologist overview', 'Total sessions'],
    ]) {
      const first = await page.request.get(from, { maxRedirects: 0 });
      expect(first.status(), from).toBe(308);
      expect(pathOf(first.headers().location), from).toBe(to);
      // The target answers the page itself: exactly one hop.
      const second = await page.request.get(to, { maxRedirects: 0 });
      expect(second.status(), to).toBe(200);

      const res = await page.goto(from);
      let req = res.request();
      let hops = 0;
      while (req.redirectedFrom()) {
        req = req.redirectedFrom();
        hops += 1;
      }
      expect(hops, `${from} takes one redirect`).toBe(1);
      await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === to);
      await expect(topBarTitle(page)).toHaveText(title);
      await expect(page.getByRole('complementary', { name: 'Side menu' }).getByRole('link', { name: title, exact: true })).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('main').getByText(shows).first()).toBeVisible();
    }
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});
