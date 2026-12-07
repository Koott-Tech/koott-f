// Defines one smoke test per page in a table from smokePages.mjs. Pages are
// grouped by role, and each role's pages share one browser context and tab
// (signed in once, one mock backend whose answers switch per test), so the
// run stays fast. See smokePages.mjs for an entry's fields.
import { expect, test } from '@playwright/test';
import { routeApi, signIn, watchErrors } from './mockBackend.mjs';

/** A fresh context with the project's settings (baseURL, viewport, time zone). */
export async function newContext(browser, testInfo, extra = {}) {
  const { baseURL, viewport, timezoneId, userAgent, deviceScaleFactor, locale } = testInfo.project.use;
  return browser.newContext({ baseURL, viewport, timezoneId, userAgent, deviceScaleFactor, locale, ...extra });
}

/**
 * One tab signed in as `role`, with the mock backend and error watch.
 * Returns { page, errors, setApi(api), close() }; reset errors per test.
 */
export async function openAs(browser, testInfo, role, extra) {
  const context = await newContext(browser, testInfo, extra);
  let api = {};
  await signIn(context, role);
  const requests = await routeApi(context, () => api);
  const page = await context.newPage();
  const errors = watchErrors(page);
  return {
    page,
    errors,
    requests,
    setApi: (next) => {
      api = next || {};
    },
    close: () => context.close(),
  };
}

/** The top bar's title (pages have a <header> of their own inside <main>). */
export const topBarTitle = (page) => page.locator('header:not(#admin-main header) h1');

/** The checks every page gets. */
export async function checkPage(page, entry) {
  const main = page.locator('main');
  if (entry.shell === 'dashboard') {
    // DashboardShell: the green sidebar's nav, with this page's link current.
    await expect(page.locator('nav a[aria-current="page"]').first()).toBeVisible();
  } else {
    await expect(page.getByRole('complementary', { name: 'Side menu' }).getByRole('navigation', { name: 'Admin' })).toBeVisible();
    await expect(topBarTitle(page)).toHaveText(entry.title);
  }
  if (entry.heading) await expect(main.getByRole('heading', { level: 1, name: entry.heading, exact: true })).toBeVisible();
  if (entry.table) {
    const table = main.getByRole('table', { name: entry.table, exact: true });
    await expect(table).toBeVisible();
    await expect(table.getByText(entry.shows, { exact: true }).first()).toBeVisible();
    await expect(table.getByText('Couldn’t load this list.')).toHaveCount(0);
  } else if (entry.shows) {
    await expect(main.getByText(entry.shows).first()).toBeVisible();
  }
  if (entry.drawer) {
    const sep = entry.path.includes('?') ? '&' : '?';
    await page.goto(`${entry.path}${sep}${entry.drawer.query}`);
    const dialog = entry.drawer.name ? page.getByRole('dialog', { name: entry.drawer.name }) : page.getByRole('dialog').first();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Couldn’t load', { exact: false })).toHaveCount(0);
  }
}

const label = (entry) => `${entry.path}${entry.role && entry.role !== 'admin' ? ` (${entry.role})` : ''}${entry.drawer ? ` + ?${entry.drawer.query.split('=')[0]}=` : ''}`;

/** Define the smoke tests for a page table. */
export function smokeTests(entries, { defaultRole = 'admin' } = {}) {
  const byRole = new Map();
  for (const e of entries) {
    const role = e.role || defaultRole;
    if (!byRole.has(role)) byRole.set(role, []);
    byRole.get(role).push({ ...e, role });
  }
  for (const [role, list] of byRole) {
    test.describe(`as ${role}`, () => {
      let tab;
      test.beforeAll(async ({ browser }, testInfo) => {
        tab = await openAs(browser, testInfo, role);
      });
      test.afterAll(async () => {
        await tab?.close();
      });
      for (const entry of list) {
        test(label(entry), async () => {
          tab.errors.length = 0;
          tab.setApi(entry.api);
          await tab.page.goto(entry.path);
          await checkPage(tab.page, entry);
          expect(tab.errors, 'no uncaught or console errors').toEqual([]);
        });
      }
    });
  }
}
