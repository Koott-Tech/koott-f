// HR suggests a price, Admin approves it (story 5.3), on the mock backend with koott-b's
// answers as the ticket words them (fixtures/priceSuggestions.mjs): Admin's list with
// Approve and Refuse, one whose price changed meanwhile, one decided by somebody else,
// the missing database update; HR's same list without buttons; HR saves psychiatry
// prices, reads that they wait, and finds the old ones in the form.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { APPROVED, PLANS_CHANGED, PRICE_CHANGED, REFUSED } from '../support/mock/fixtures/priceSuggestions.mjs';
import { THERAPISTS } from '../support/mock/fixtures/therapists.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const DOCTOR = THERAPISTS.find((t) => t.designation === 'Psychiatrist');
const UPDATE_NEEDED = 'Prices can’t be suggested or approved yet, because an update of the database is missing. Nothing was saved. Please tell the technical team.';
const DECIDED = 'Someone already decided this suggestion, or a newer one took its place. Please reload the page.';
const WAITS = 'Saved. Admin has to approve this first: psychiatry pricing. Until then nothing changes for clients.';

async function start(page, baseURL, role, overrides = {}) {
  const out = await startJourney(page, { baseURL, overrides });
  await signIn(page, role);
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  return out;
}
const rowOf = (page, name) => page.getByRole('table', { name: 'Price suggestions' }).getByRole('row').filter({ hasText: name });
const confirm = (page, action) => page.getByRole('alertdialog').getByRole('button', { name: action }).click();

for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`the list at ${size.width}: Admin has the buttons, HR has the same list without them`, async ({ context, baseURL }, info) => {
    for (const role of ['admin', 'hr']) {
      const page = await context.newPage();
      await page.setViewportSize(size);
      const { api } = await start(page, baseURL, role);
      await page.goto(`/${role}/price-suggestions`);
      await expect(page.locator('#admin-main').getByRole('heading', { level: 1, name: 'Price suggestions' })).toBeVisible();
      await expect(rowOf(page, 'Tara Sample')).toContainText('Took the place of ₹1,700 (Test HR)');
      await expect(rowOf(page, 'Nisha Example')).toContainText('Outdated');
      await expect(rowOf(page, 'Kiran Sample')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^(Approve|Refuse)$/ })).toHaveCount(role === 'admin' ? 5 : 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll').toBe(true);
      await page.screenshot({ path: info.outputPath(`${role}-${size.width}.png`) });
      // These four screens are NOT in the axe count (axe:check). Their findings: _bmad-output/initiative-parallel-aws/handover/site/axe-price-pages.md; again with AXE_PRICE_PAGES=1.
      if (process.env.AXE_PRICE_PAGES === '1') await scanScreen(page, `Price suggestions · ${role} · ${size.width}`);
      expect(unexpectedMisses(api)).toEqual([]);
      await page.close();
      await context.clearCookies();
    }
  });
}

test('Admin approves, refuses, and reads koott-b’s sentence for each refusal', async ({ page, baseURL }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const overrides = {};
  const { api } = await start(page, baseURL, 'admin', overrides);
  await page.goto('/admin/price-suggestions');

  await test.step('Approve asks first; the row leaves the open list', async () => {
    await rowOf(page, 'Tara Sample').getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Tara Sample. Price for a session: ₹1,500 to ₹1,800.');
    await expect(page.getByRole('alertdialog')).toContainText('Also changes:');
    await expect(page.getByRole('alertdialog').getByRole('listitem')).toHaveText(['Single Session: ₹1,500 to ₹1,800']);
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath('confirm.png') });
    await confirm(page, 'Approve');
    await expect(page.getByText(APPROVED)).toBeVisible();
    await expect(rowOf(page, 'Tara Sample')).toHaveCount(0);
  });
  await test.step('the price changed meanwhile: it stays, outdated, with the reason; then it is refused', async () => {
    api.state.priceSuggestions.find((s) => s.therapist.name === 'Vikram Example').outdated = true;
    await rowOf(page, 'Vikram Example').getByRole('button', { name: 'Approve', exact: true }).click();
    await confirm(page, 'Approve');
    await expect(rowOf(page, 'Vikram Example')).toContainText(PRICE_CHANGED);
    await page.screenshot({ path: info.outputPath('outdated.png') });
    await rowOf(page, 'Vikram Example').getByRole('button', { name: 'Refuse', exact: true }).click();
    await confirm(page, 'Refuse');
    await expect(page.getByText(REFUSED)).toBeVisible();
    await expect(rowOf(page, 'Vikram Example')).toHaveCount(0);
  });
  await test.step('psychiatry prices: the plans that go off are named; changed meanwhile, the list comes again', async () => {
    const stored = api.state.priceSuggestions.find((s) => s.therapist.name === 'Leena Placeholder');
    const both = stored.switches_off;
    const approve = () => rowOf(page, 'Leena Placeholder').getByRole('button', { name: 'Approve', exact: true }).click();
    stored.switches_off = both.slice(0, 1);
    await approve();
    await expect(page.getByRole('alertdialog').getByRole('listitem')).toHaveText(['Therapy 6, 6 sessions, ₹8,100', '6 × 15 min, 6 sessions, ₹4,000']);
    await page.waitForTimeout(500); // the window has faded in
    await page.screenshot({ path: info.outputPath('switches-off.png') });
    await confirm(page, 'Approve');
    await expect(page.getByText(PLANS_CHANGED)).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await approve();
    await expect(page.getByRole('alertdialog').getByRole('listitem')).toHaveCount(1);
    await confirm(page, 'Approve');
    await expect(page.getByText(`${APPROVED} 1 plan was switched off.`)).toBeVisible();
    await expect(rowOf(page, 'Leena Placeholder')).toHaveCount(0);
  });
  await test.step('somebody else decided: the sentence, and the list again', async () => {
    api.state.priceSuggestions.find((s) => s.therapist.name === 'Omar Sample').status = 'refused';
    await rowOf(page, 'Omar Sample').getByRole('button', { name: 'Approve', exact: true }).click();
    await confirm(page, 'Approve');
    await expect(page.getByText(DECIDED)).toBeVisible();
    await expect(rowOf(page, 'Omar Sample')).toHaveCount(0);
  });
  await test.step('Decided names who decided', async () => {
    await page.goto('/admin/price-suggestions?status=decided');
    await expect(rowOf(page, 'Tara Sample')).toContainText('Test Admin');
    await expect(page.getByRole('button', { name: /^(Approve|Refuse)$/ })).toHaveCount(0);
  });
  await test.step('the database update is missing: an error with its sentence, not an empty list', async () => {
    overrides['GET /admin/price-suggestions'] = (ctx) => ctx.raw(503, { success: false, code: 'DATABASE_UPDATE_NEEDED', message: UPDATE_NEEDED });
    await page.goto('/admin/price-suggestions');
    await expect(page.getByRole('main').getByText(UPDATE_NEEDED)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await page.screenshot({ path: info.outputPath('update-needed.png') });
  });
  expect(unexpectedMisses(api)).toEqual([]);
});

test('HR saves psychiatry prices: they wait, the sentence stays, and the form has the old ones', async ({ page, baseURL }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const stored = { isPsychiatrist: true, configured: true, price15: 700, price30: 1200, bundles: [], otherActivePackages: 0 };
  const path = `/admin/psychologists/${DOCTOR.id}/psychiatry-pricing`;
  const { api } = await start(page, baseURL, 'hr', {
    [`GET ${path}`]: (ctx) => ctx.raw(200, { success: true, data: stored }),
    [`PUT ${path}`]: (ctx) => ctx.raw(200, { success: true, message: WAITS, data: { ...stored, price_suggestions: [{ id: 's1' }] } }),
  });
  await page.goto('/hr/therapists');
  const price = page.getByRole('dialog', { name: 'Psychiatry pricing' }).getByRole('spinbutton', { name: /15-min consultation/ });
  const openForm = async () => {
    const more = page.getByRole('row').filter({ hasText: DOCTOR.name }).getByRole('button', { name: /^More actions/ });
    await more.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); // scrolling closes an open menu
    await page.waitForTimeout(300);
    await more.click();
    await page.getByRole('button', { name: 'Psychiatry pricing' }).click();
    await expect(price).toHaveValue('700');
  };
  await openForm();
  await price.fill('800');
  await page.getByRole('button', { name: 'Save pricing' }).click();
  await expect(page.getByText(WAITS)).toBeVisible();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(6000);
  await expect(page.getByText(WAITS)).toBeVisible();
  await page.screenshot({ path: info.outputPath('hr-waits.png') });
  await openForm();
  expect(api.requests.find((r) => r.method === 'PUT' && r.path === path).body.price15).toBe(800);
  expect(unexpectedMisses(api)).toEqual([]);
});
