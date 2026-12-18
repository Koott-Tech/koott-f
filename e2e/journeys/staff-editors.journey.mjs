// Story 16.3, requirement 6 (16.3a: the careers editor): the content editors'
// forms at phone width and by keyboard. Each editor opens in the shell as its
// role with its fixture (e2e/support/fixtures/editors/) at 390 × 844: the page
// doesn't scroll sideways, every field and button of the form is reached by Tab
// with a visible focus ring and a programmatic name, and axe scans the form
// (scanScreen; the totals are held to axe-baseline.json). At 1280 the form
// fits too. Then a new job is made with the keyboard alone and saved.

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';
import { scanScreen } from './support/axe.mjs';

const PHONE = { viewport: { width: 390, height: 844 } };
const DESKTOP = { viewport: { width: 1280, height: 860 } };
const WHATS_NEW_VERSION = readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const { record: RICH } = JSON.parse(readFileSync(new URL('../support/fixtures/editors/careers.json', import.meta.url), 'utf8'));
const CAREERS_API = {
  'GET /careers/admin': { careers: [], pagination: { page: 1, limit: 500, total: 0 } },
  [`GET /careers/admin/${RICH.id}`]: RICH,
  'POST /careers/admin': { id: 'ca-new' },
};

/** [role, path, what the form shows when it's in, the form's controls that must take focus] */
const SCREENS = [
  ['admin', '/admin/careers/new', 'Create New Job', 26],
  ['admin', `/admin/careers/${RICH.id}/edit`, 'Edit Job', 32],
  ['hr', '/hr/careers/new', 'Create New Job', 26],
];

async function open(browser, testInfo, role, size) {
  const tab = await openAs(browser, testInfo, role, size);
  await tab.page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  tab.setApi(CAREERS_API);
  return tab;
}

/** Scan once nothing is moving. */
async function scanSettled(page, name) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
  await scanScreen(page, name);
}

/** The page is no wider than the screen. */
const noSidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/**
 * How a focused control and what draws its ring look: its own, its three
 * ancestors' and (for a checkbox) its label's parts' outline and box-shadow.
 */
const ringLook = (el) => {
  const nodes = [el];
  for (let n = el.parentElement, i = 0; n && i < 3; n = n.parentElement, i += 1) nodes.push(n);
  const label = el.closest('label');
  if (label) nodes.push(...label.querySelectorAll('*'));
  return nodes.map((n) => {
    const cs = getComputedStyle(n);
    return `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} | ${cs.boxShadow}`;
  }).join(' ; ');
};

/** The name a screen reader reads for a control (aria-label, aria-labelledby, its <label>s, its text). */
const nameOf = (el) => {
  const byIds = (ids) => ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
  const name = el.getAttribute('aria-label')
    || (el.getAttribute('aria-labelledby') ? byIds(el.getAttribute('aria-labelledby')) : '')
    || [...(el.labels || [])].map((l) => l.textContent).join(' ')
    || el.getAttribute('placeholder')
    || el.textContent;
  return (name || '').trim();
};

/**
 * Tab through the form (the page header's Back and Delete, then every field and
 * button). Each control: its name, and whether moving focus away changes how it
 * looks (its focus ring).
 */
async function walkForm(page, max = 150) {
  const seen = [];
  let prev = null;
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    if (prev) {
      const after = await prev.handle.evaluate(ringLook);
      seen.push({ what: prev.what, name: prev.name, ring: after !== prev.look });
      prev = null;
    }
    const handle = await page.evaluateHandle(() => document.activeElement);
    const info = await handle.evaluate((el) => ({ inForm: Boolean(el.closest('#admin-main form, #admin-main header')), tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || el.getAttribute('role') || '' }));
    if (!info.inForm) {
      if (seen.length) break;
      continue;
    }
    prev = { handle, look: await handle.evaluate(ringLook), what: `${info.tag}${info.type ? `[${info.type}]` : ''}`, name: await handle.evaluate(nameOf) };
  }
  return seen;
}

for (const [role, path, shows, controls] of SCREENS) {
  test(`careers editor ${path} as ${role} at 390: no sideways scroll, every control by keyboard with a ring and a name, axe`, async ({ browser }, testInfo) => {
    const tab = await open(browser, testInfo, role, PHONE);
    try {
      await tab.page.goto(path);
      await expect(tab.page.getByRole('heading', { level: 1, name: shows })).toBeVisible();
      expect(await noSidewaysScroll(tab.page), 'no sideways page scroll').toBe(true);
      const walked = await walkForm(tab.page);
      expect(walked.length, 'every control in the form takes focus').toBeGreaterThanOrEqual(controls);
      expect(walked.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), 'focused controls show a ring').toEqual([]);
      expect(walked.filter((c) => !c.name).map((c) => c.what), 'every control has a name').toEqual([]);
      // HR opens the same page as admin's: scanned once, as admin.
      if (role === 'admin') await scanSettled(tab.page, `Staff editors · careers ${path.includes('/edit') ? 'edit' : 'new'} · 390`);
      expect(tab.errors, 'no uncaught or console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}

test('careers editor at 1280: the form fits beside the menu', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'admin', DESKTOP);
  try {
    for (const [path, shows] of [['/admin/careers/new', 'Create New Job'], [`/admin/careers/${RICH.id}/edit`, 'Edit Job']]) {
      await tab.page.goto(path);
      await expect(tab.page.getByRole('heading', { level: 1, name: shows })).toBeVisible();
      expect(await noSidewaysScroll(tab.page), `${path}: no sideways page scroll`).toBe(true);
    }
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});

test('careers editor at 390: a new job made and saved with the keyboard alone', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'hr', PHONE);
  const { page, requests } = tab;
  try {
    await page.goto('/hr/careers/new');
    await expect(page.getByRole('heading', { level: 1, name: 'Create New Job' })).toBeVisible();
    const tabTo = async (locator) => {
      for (let i = 0; i < 150 && !(await locator.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))); i += 1) {
        await page.keyboard.press('Tab');
      }
      await expect(locator).toBeFocused();
    };
    await tabTo(page.getByRole('textbox', { name: 'Title', exact: true }));
    await page.keyboard.type('Receptionist');
    await tabTo(page.getByRole('textbox', { name: 'Description', exact: true }));
    await page.keyboard.type('Front desk in Kochi.');
    await tabTo(page.getByPlaceholder('Responsibility 1', { exact: true }));
    await page.keyboard.type('Greet families');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // + Add responsibility
    await expect(page.getByPlaceholder('Responsibility 2', { exact: true })).toBeVisible();
    const type = page.getByRole('button', { name: /Employment Type/ });
    await tabTo(type);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(type).toContainText('Part-time');
    await tabTo(page.getByRole('checkbox', { name: 'Remote', exact: true }));
    await page.keyboard.press('Space');
    await expect(page.getByRole('checkbox', { name: 'Remote', exact: true })).toBeChecked();
    await tabTo(page.getByRole('button', { name: 'Create Job', exact: true }));
    expect(await noSidewaysScroll(page)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/hr\/careers$/);
    const posts = requests.filter((r) => r.method === 'POST' && r.path === '/careers/admin');
    expect(posts).toHaveLength(1);
    expect(posts[0].body).toMatchObject({
      title: 'Receptionist', description: 'Front desk in Kochi.', responsibilities: 'Greet families\n', employment_type: 'Part-time', is_remote: true, status: 'draft',
    });
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});
