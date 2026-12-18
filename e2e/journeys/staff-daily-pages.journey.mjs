// Story 16.2, requirement 6: the daily staff pages at phone width. Each of the
// 16 routes opens as its role in the shell at 390 × 844 with the mock data:
// the page doesn't scroll sideways (wide tables scroll in their own frame),
// the first controls in the page take keyboard focus with a visible ring, and
// axe scans the screen (scanScreen; the totals are held to axe-baseline.json).
// Then the drawers and forms people open there daily: a task, a new task,
// the receipts' forms and a user's details.

import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';
import {
  BLOG_REVIEW, DOCTOR, OPS_TODAY, RECEIPTS, SALARIES, TASKS_API, TIMELINE, TRAINING, USERS,
} from '../support/staffDailyData.mjs';
import { scanScreen } from './support/axe.mjs';

const PHONE = { viewport: { width: 390, height: 844 } };

/** [role, path, api, what the page shows when it's in] */
const ROUTES = [
  ['admin', '/admin/tasks', TASKS_API('u-admin'), 'Call Asha about her package'],
  ['finance', '/finance/tasks', TASKS_API('u-fin'), 'Call Asha about her package'],
  ['hr', '/hr/tasks', TASKS_API('u-hr'), 'Call Asha about her package'],
  ['marketing', '/marketing/tasks', TASKS_API('u-mkt'), 'Call Asha about her package'],
  ['operations', '/operations/tasks', TASKS_API('u-ops'), 'Call Asha about her package'],
  ['psychologist', '/psychologist/tasks', TASKS_API('p1'), 'Call Asha about her package'],
  ['staff', '/staff', TASKS_API('u-staff'), 'Call Asha about her package'],
  ['psychologist', '/psychologist/training', { ...TASKS_API('p1'), ...TRAINING }, 'Safeguarding basics'],
  ['staff', '/staff/training', { ...TASKS_API('u-staff'), ...TRAINING }, 'Safeguarding basics'],
  ['operations', '/operations', { ...TASKS_API('u-ops'), ...OPS_TODAY }, 'Today'],
  ['operations', '/operations/timeline?client=c1', TIMELINE, 'Client timeline'],
  ['psychologist', '/psychologist/blog-review?task=tb1', BLOG_REVIEW, 'Helping your child sleep'],
  ['finance', '/finance/receipts', RECEIPTS, 'Payout Receipt - 2026'],
  ['finance', '/finance/users', USERS, 'Asha Menon'],
  ['finance', '/finance/salaries', SALARIES, 'Anu Joseph'],
  ['finance', '/finance/doctors/p1', DOCTOR, 'Session breakdown'],
];

/** Scan once nothing is moving (a drawer or modal fading in would be measured half-drawn). */
async function scanSettled(page, name) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
  await scanScreen(page, name);
}

/** The page is no wider than the screen (a table may scroll inside its frame). */
const noSidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** Tab into the page's own content; each of the first `count` controls there shows a focus ring. */
async function focusRings(page, count = 4) {
  const seen = [];
  for (let i = 0; i < 80 && seen.length < count; i += 1) {
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || !el.closest('#admin-main')) return null;
      const cs = getComputedStyle(el);
      const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
      return { what: `${el.tagName.toLowerCase()} ${el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30)}`, ring };
    });
    if (focus) seen.push(focus);
  }
  return seen;
}

for (const [role, path, api, shows] of ROUTES) {
  test(`${path} as ${role} at 390: no sideways scroll, focus rings, axe`, async ({ browser }, testInfo) => {
    const tab = await openAs(browser, testInfo, role, PHONE);
    try {
      tab.setApi(api);
      await tab.page.goto(path);
      await expect(tab.page.locator('main#admin-main').getByText(shows).first()).toBeVisible();
      expect(await noSidewaysScroll(tab.page), 'no sideways page scroll').toBe(true);
      const rings = await focusRings(tab.page);
      expect(rings.length, 'controls in the page take focus').toBeGreaterThan(0);
      expect(rings.filter((f) => !f.ring).map((f) => f.what), 'focused controls show a ring').toEqual([]);
      await scanSettled(tab.page, `Staff daily · ${path} (${role}) · 390`);
      expect(tab.errors, 'no uncaught or console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}

test('at 390: a task\'s drawer, a new task, the receipts\' forms and a user\'s details fit the screen', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'operations', PHONE);
  const { page } = tab;
  try {
    tab.setApi(TASKS_API('u-ops'));
    await page.goto('/operations/tasks?task=tk1');
    await expect(page.getByRole('dialog', { name: 'Call Asha about her package' })).toBeVisible();
    await expect(page.getByText('She prefers evening calls.')).toBeVisible();
    expect(await noSidewaysScroll(page)).toBe(true);
    await scanSettled(page, 'Staff daily · task drawer · 390');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /New task/ }).click();
    await expect(page.getByPlaceholder(/What needs doing/)).toBeVisible();
    expect(await noSidewaysScroll(page)).toBe(true);
    await scanSettled(page, 'Staff daily · new task · 390');
  } finally {
    await tab.close();
  }

  const fin = await openAs(browser, testInfo, 'finance', PHONE);
  try {
    fin.setApi({ ...RECEIPTS, ...USERS });
    await fin.page.goto('/finance/receipts');
    await fin.page.getByRole('button', { name: /Payout Receipt - 2026/ }).click();
    await expect(fin.page.getByText('Calculated Summary')).toBeVisible();
    expect(await noSidewaysScroll(fin.page)).toBe(true);
    await scanSettled(fin.page, 'Staff daily · payout receipt form · 390');
    await fin.page.goto('/finance/receipts');
    await fin.page.getByRole('button', { name: /Salary Certificate/ }).click();
    await expect(fin.page.getByText('Net Payable Amount')).toBeVisible();
    expect(await noSidewaysScroll(fin.page)).toBe(true);
    await scanSettled(fin.page, 'Staff daily · salary certificate form · 390');
    await fin.page.goto('/finance/users');
    await fin.page.getByRole('row', { name: /Asha Menon/ }).getByRole('button', { name: 'More actions' }).click();
    await fin.page.getByRole('menuitem', { name: 'View Details' }).click();
    await expect(fin.page.getByText('Basic Information')).toBeVisible();
    expect(await noSidewaysScroll(fin.page)).toBe(true);
    await scanSettled(fin.page, 'Staff daily · user details · 390');
  } finally {
    await fin.close();
  }
});
