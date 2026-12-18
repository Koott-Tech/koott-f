// Story 8.1 (8.1-F): /admin/plans and /plans-pricing on the production build
// with the mock backend (8.1-B's shapes, seeded from 0047 = the plans Pricing
// showed before 8.1).
//
// - Pricing: the six cards say exactly what the page said before 8.1 (name,
//   price line, note, features, button), from the Next server's own read of
//   GET /api/plans; drafts and retired plans are not there.
// - /admin/plans as an admin at 390 × 844: the list in order with status and
//   what is missing, no sideways scroll, axe on the list; the New plan form
//   opened by keyboard, every control reached by Tab with a name and a visible
//   focus ring, axe on the form; a price changed by keyboard alone asks first
//   (the copy-review line, axe on the question), then sends only the price.
// - At 1280 the list fits.
// - Marketing: /admin/plans is refused before any of the page is sent (src/proxy.js
//   sends it to its own home), no /admin/plans call is made, and its menu has no Plans.

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from '../support/mockBackend.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';
import { scanScreen } from './support/axe.mjs';

const WHATS_NEW_VERSION = readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

/**
 * What each Pricing card said before 8.1 (the old PRICING_PLANS, rendered). Story
 * 8.2 moved the page onto PlanCard and changed only the buttons: the four wellbeing
 * plans have no sessions yet, so they can't be bought online and say "Ask about this
 * plan" (WhatsApp). The cards are compared as the first six: a parallel plan journey
 * may add its made-up buyable plans after them (the mock's buyablePlans switch).
 */
const ASK = 'Ask about this plan';
const CARDS_BEFORE_8_1 = [
  ['Single Session', '₹749per session', '50 minute session', ['Counselling or Psychotherapy', 'One 50-minute session', 'Choose your own therapist'], 'Buy Now'],
  ['3 Session Pack', 'Contact us', 'Three sessions', ['Three counselling sessions', 'Use them at your own pace'], ASK],
  ['Well being', '₹4,999', 'Valid for 45 days', ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari'], ASK],
  ['Well Being +', '₹7,499', 'Valid for 90 days', ['Valid for 90 days', 'Koottukaari'], ASK],
  ['Wellbeing', '₹6,999', 'Valid for 45 days', ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari +'], ASK],
  ['Wellbeing +', '₹9,999', 'Valid for 90 days', ['With a senior psychologist', 'Valid for 90 days', 'Koottukaari +'], ASK],
];
const ORDER = ['Single Session', '3 Session Pack', 'Well being', 'Well Being +', 'Wellbeing', 'Wellbeing +', 'Family Pack (e2e)', 'Starter Pack (e2e)'];

async function openAdmin(page, baseURL, size) {
  await page.setViewportSize(size);
  const { api } = await startJourney(page, { baseURL });
  await signIn(page, 'admin');
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  const res = await page.goto('/admin/plans');
  expect(res.status()).toBe(200);
  const table = page.locator('#admin-main').getByRole('table', { name: 'Plans' });
  await expect(table.getByText('Starter Pack (e2e)', { exact: true })).toBeVisible();
  return { api, table };
}

/** Scan once nothing is moving. */
async function scanSettled(page, name) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
  await scanScreen(page, name);
}

const noSidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** How a control and its three ancestors draw outline and shadow (its focus ring). */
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

/** The name a screen reader reads for a control. */
const nameOf = (el) => {
  const byIds = (ids) => ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
  const name = el.getAttribute('aria-label')
    || (el.getAttribute('aria-labelledby') ? byIds(el.getAttribute('aria-labelledby')) : '')
    || [...(el.labels || [])].map((l) => l.textContent).join(' ')
    || el.textContent;
  return (name || '').trim();
};

/** Tab through the open drawer's form: each control's name and whether focus draws a ring. */
async function walkDrawer(page, max = 60) {
  const seen = [];
  let prev = null;
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(120);
    if (prev) {
      seen.push({ what: prev.what, name: prev.name, ring: (await prev.handle.evaluate(ringLook)) !== prev.look });
      prev = null;
    }
    const handle = await page.evaluateHandle(() => document.activeElement);
    const info = await handle.evaluate((el) => {
      const again = el.dataset.walked === '1';
      el.dataset.walked = '1';
      return { again, inForm: Boolean(el.closest('[role="dialog"] form')), tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || el.getAttribute('role') || '' };
    });
    if (info.again) break;
    if (!info.inForm) {
      if (seen.length) break;
      continue;
    }
    const what = `${info.tag}${info.type ? `[${info.type}]` : ''}`;
    prev = { handle, look: await handle.evaluate(ringLook), what, name: await handle.evaluate(nameOf) };
  }
  return seen;
}

test.describe('Plans (story 8.1)', () => {
  test('Pricing on the production build shows the six cards exactly as before 8.1', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await startJourney(page, { baseURL });
    const res = await page.goto('/plans-pricing');
    expect(res.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose your pricing plan');
    const cards = await page.locator('[data-plan-card]').evaluateAll((els) => els.slice(0, 6).map((c) => [
      c.querySelector('h2').textContent,
      c.querySelector('[data-plan-price]').textContent,
      c.querySelector('[data-plan-note]')?.textContent ?? null,
      [...c.querySelectorAll('[data-plan-include]')].map((li) => li.textContent),
      c.querySelector('a, button').textContent,
    ]));
    expect(cards).toEqual(CARDS_BEFORE_8_1);
    await expect(page.locator('[data-plan-card][data-highlight] h2')).toHaveText(['Wellbeing']);
    await expect(page.getByText('Family Pack (e2e)')).toHaveCount(0);
  });

  test('admin at 390: the list, the New plan form by keyboard, and a price change asked first', async ({ page, baseURL }) => {
    const { api, table } = await openAdmin(page, baseURL, { width: 390, height: 844 });
    await expect(page.locator('#admin-main').getByRole('heading', { level: 1, name: 'Plans' })).toBeVisible();
    expect(await table.locator('tbody tr td:first-child span span:first-child').allTextContents()).toEqual(ORDER);
    const pack = table.getByRole('row').filter({ hasText: '3 Session Pack' });
    await expect(pack.getByText('Missing: price, validity')).toBeVisible();
    await expect(table.getByRole('row').filter({ hasText: 'Starter Pack (e2e)' }).getByText('Retired')).toBeVisible();
    expect(await noSidewaysScroll(page), 'no sideways scroll at 390').toBe(true);
    await scanSettled(page, 'admin-plans list 390');
    expect(api.requests.filter((r) => r.path.startsWith('/admin/plans')).map((r) => `${r.method} ${r.path}`)).toEqual(['GET /admin/plans']);

    await test.step('New plan by keyboard: every control has a name and a focus ring', async () => {
      await page.getByRole('button', { name: 'New plan' }).focus();
      await page.keyboard.press('Enter');
      const form = page.getByRole('dialog', { name: 'New plan' });
      await expect(form).toBeVisible();
      await expect(form.getByRole('checkbox', { name: 'Couples Therapist' })).toBeVisible();
      const seen = await walkDrawer(page);
      expect(seen.length, 'the form has its controls').toBeGreaterThanOrEqual(20);
      expect(seen.filter((s) => !s.name), 'every control has a name').toEqual([]);
      expect(seen.filter((s) => !s.ring), 'every control draws a focus ring').toEqual([]);
      expect(await noSidewaysScroll(page)).toBe(true);
      await scanSettled(page, 'admin-plans new 390');
      await page.keyboard.press('Escape');
      await expect(form).toBeHidden();
    });

    await test.step('a price change by keyboard asks first, then sends only the price', async () => {
      await table.getByRole('row').filter({ hasText: 'Single Session' }).getByRole('button', { name: 'Edit' }).focus();
      await page.keyboard.press('Enter');
      const form = page.getByRole('dialog', { name: 'Edit plan' });
      await expect(form).toBeVisible();
      const price = form.getByRole('spinbutton', { name: /Price/ });
      await price.focus();
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('799');
      await page.keyboard.press('Enter');
      const ask = page.getByRole('alertdialog');
      await expect(ask).toContainText('Change the price of Single Session from ₹749 to ₹799? People who already bought it keep what they paid.');
      await scanSettled(page, 'admin-plans price change 390');
      await expect(ask.getByRole('button', { name: 'Keep price' })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(ask.getByRole('button', { name: 'Change price' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(form).toBeHidden();
      await expect(table.getByRole('row').filter({ hasText: 'Single Session' }).getByText('₹799')).toBeVisible();
      const puts = api.requests.filter((r) => r.method === 'PUT' && r.path.startsWith('/admin/plans/'));
      expect(puts.map((r) => r.body)).toEqual([{ price: 799 }]);
    });

    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });

  test('admin at 1280: the list fits', async ({ page, baseURL }) => {
    const { api } = await openAdmin(page, baseURL, { width: 1280, height: 860 });
    expect(await noSidewaysScroll(page)).toBe(true);
    await expect(page.getByRole('complementary', { name: 'Side menu' }).getByRole('link', { name: 'Plans', exact: true })).toBeVisible();
    expect(unexpectedMisses(api)).toEqual([]);
  });

  test('marketing is refused /admin/plans and has no Plans in its menu', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    const { api } = await startJourney(page, { baseURL });
    await signIn(page, 'marketing');
    await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
    const res = await page.goto('/admin/plans');
    expect(res.request().redirectedFrom()?.url()).toBe(`${baseURL}/admin/plans`);
    expect(new URL(page.url()).pathname).not.toBe('/admin/plans');
    await expect(page.locator('#admin-main')).toBeVisible();
    const menu = page.getByRole('complementary', { name: 'Side menu' }).getByRole('navigation', { name: 'Admin' });
    await expect(menu.getByRole('link', { name: 'Highlights', exact: true })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Plans', exact: true })).toHaveCount(0);
    expect(api.requests.filter((r) => r.path.startsWith('/admin/plans')), 'no /admin/plans call').toEqual([]);
  });
});
