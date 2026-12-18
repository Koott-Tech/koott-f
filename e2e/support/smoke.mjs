// Defines one smoke test per page in a table from smokePages.mjs. Pages are
// grouped by role, and each role's pages share one browser context and tab
// (signed in once, one mock backend whose answers switch per test), so the
// run stays fast. See smokePages.mjs for an entry's fields.
import { expect, test } from '@playwright/test';
import { routeApi, signIn, watchErrors } from './mockBackend.mjs';
import { OLD_GREENS, oldGreenEntry } from './oldGreenPages.mjs';
import { NOT_IN_MENU, ROLE_MENU } from './smokePages.mjs';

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

/**
 * Every visible element that draws an old Koott green (story 9.1, req 5): its
 * computed text colour (where it has text), background colour and image, border
 * and outline colours (where drawn), box-shadow, and SVG fill and stroke. Images,
 * video, canvas and frames are skipped (their pixels aren't colours we set).
 * Returns ['div.some-class background-color #025545', ...].
 */
export async function oldGreenOffenders(page) {
  return page.evaluate((greens) => {
    const tests = Object.entries(greens).map(([hex, [r, g, b]]) => [hex, new RegExp(`rgba?\\(${r},\\s*${g},\\s*${b}(?:,\\s*(?!0\\))[\\d.]+)?\\)`)]);
    const match = (v) => (v && v !== 'none' ? tests.find(([, re]) => re.test(v))?.[0] : undefined);
    const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('img, video, picture, canvas, iframe, object, embed')) continue;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const box = el.getBoundingClientRect();
      if (!box.width && !box.height) continue;
      const cs = getComputedStyle(el);
      const props = ['background-color', 'background-image', 'box-shadow'];
      if (hasText(el) || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) props.push('color');
      for (const side of ['top', 'right', 'bottom', 'left']) {
        if (cs.getPropertyValue(`border-${side}-style`) !== 'none' && parseFloat(cs.getPropertyValue(`border-${side}-width`)) > 0) props.push(`border-${side}-color`);
      }
      if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) props.push('outline-color');
      if (el instanceof SVGElement) props.push('fill', 'stroke');
      for (const prop of props) {
        const hex = match(cs.getPropertyValue(prop));
        if (!hex) continue;
        const cls = typeof el.className === 'string' ? el.className : el.getAttribute('class') || '';
        out.push(`${el.tagName.toLowerCase()}${cls ? `.${cls.trim().split(/\s+/).slice(0, 4).join('.')}` : ''} ${prop} ${hex}`);
      }
    }
    return out;
  }, OLD_GREENS);
}

/** Fail on an old green, unless the page is on OLD_GREEN_PAGES (and then it must still draw one). */
function expectNoOldGreen(entry, found) {
  const listed = oldGreenEntry(entry);
  if (listed) {
    expect(found.length, `${entry.path} no longer draws an old green: remove it from OLD_GREEN_PAGES (e2e/support/oldGreenPages.mjs)`).toBeGreaterThan(0);
  } else {
    expect([...new Set(found)].slice(0, 15), `${entry.path} draws an old green (#025545, #189E4F, #012F23); staff pages use the shared green (story 9.1)`).toEqual([]);
  }
}

/** The checks every page gets. */
export async function checkPage(page, entry) {
  const main = page.locator('main');
  // Every staff page is in the one shell (story 16.1): #admin-main, the side
  // menu with the role's own items (and none of another role's), the title.
  await expect(page.locator('main#admin-main')).toBeVisible();
  const menu = page.getByRole('complementary', { name: 'Side menu' }).getByRole('navigation', { name: 'Admin' });
  await expect(menu).toBeVisible();
  const role = entry.role || 'admin';
  for (const name of ROLE_MENU[role] || []) await expect(menu.getByRole('link', { name, exact: true }), `${role}'s menu: ${name}`).toBeVisible();
  for (const name of NOT_IN_MENU[role] || []) await expect(menu.getByRole('link', { name, exact: true }), `not ${role}'s menu: ${name}`).toHaveCount(0);
  await expect(topBarTitle(page)).toHaveText(entry.title);
  if (entry.heading) await expect(main.getByRole('heading', { level: 1, name: entry.heading, exact: true })).toBeVisible();
  if (entry.table) {
    const table = main.getByRole('table', { name: entry.table, exact: true });
    await expect(table).toBeVisible();
    await expect(table.getByText(entry.shows, { exact: true }).first()).toBeVisible();
    await expect(table.getByText('Couldn’t load this list.')).toHaveCount(0);
  } else if (entry.shows) {
    await expect(main.getByText(entry.shows).first()).toBeVisible();
  }
  const found = await oldGreenOffenders(page);
  // Pickers, menus and dialogs the page opens (story 16.2; 9.1's note: the old
  // components/ui parts were never opened here, so the probe never saw them).
  // An admin's first visit shows the What's new intro (a modal over the page; the
  // probe above has seen it): Escape takes it through "Got it" and the spot step.
  const intro = page.getByTestId('whats-new-intro');
  for (let i = 0; i < 4 && (entry.open || []).length && await intro.isVisible(); i += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  if ((entry.open || []).length) await expect(intro).toBeHidden();
  for (const step of entry.open || []) {
    await page.getByRole('button', { name: step.button }).first().click();
    const overlay = page.getByRole(step.role || 'dialog', step.name ? { name: step.name } : undefined).first();
    await expect(overlay, `${entry.path}: ${step.button} opens a ${step.role || 'dialog'}`).toBeVisible();
    found.push(...await oldGreenOffenders(page));
    await page.keyboard.press('Escape');
    await expect(overlay).toBeHidden();
  }
  if (entry.drawer) {
    const sep = entry.path.includes('?') ? '&' : '?';
    await page.goto(`${entry.path}${sep}${entry.drawer.query}`);
    const dialog = entry.drawer.name ? page.getByRole('dialog', { name: entry.drawer.name }) : page.getByRole('dialog').first();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Couldn’t load', { exact: false })).toHaveCount(0);
    found.push(...await oldGreenOffenders(page));
  }
  expectNoOldGreen(entry, found);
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
