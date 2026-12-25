// Story 5.3: a therapist's rates on Therapist Earnings. An emptied field takes its rate away; something
// that is no number does not, although the browser calls such a field empty as well. Everyone is made up.
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';

const RATES = { couple_session: 1200, couple_followup: 1250, package_3_first_session: 2600, package_3_followup: 2800 };
const THERAPIST = {
  psychologist_id: 'p1', first_name: 'Ravi', last_name: 'Rao', individual_session_price: 1500, commission_amounts: { package_3: 600 }, package_commissions: [],
  psychologist: { first_name: 'Ravi', last_name: 'Rao' }, doctor_commission_first_session: 900, doctor_commission_followup: 950, doctor_commission_couple: 1200, doctor_commission_packages: RATES,
};

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('Therapist Earnings: "12e" is refused, an emptied rate is taken away and the others go out as they are', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'finance');
  const { page, requests } = tab;
  const said = [];
  page.on('dialog', (dialog) => { said.push(dialog.message()); dialog.accept().catch(() => {}); });
  tab.setApi({ 'GET /finance/commissions': { commissions: [THERAPIST] }, 'PUT /finance/commissions/p1': {} });
  const saves = () => requests.filter((r) => r.method === 'PUT' && r.path === '/finance/commissions/p1');
  await page.goto('/finance/doctors');
  await page.getByRole('button', { name: /actions/i }).click();
  await page.getByRole('menuitem', { name: /edit/i }).click();

  const first = page.locator('#dc-p1-ind-first');
  await expect(first).toHaveValue('900');
  await first.fill('');
  await first.pressSequentially('12e');
  expect(await first.evaluate((field) => [field.value, field.validity.badInput])).toEqual(['', true]);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => said).toEqual(['Please enter a valid commission amount (≥ 0)']);
  expect(saves()).toHaveLength(0);

  await first.fill('850');
  await page.locator('#dc-p1-ind-follow').fill('');
  await page.locator('#dc-p1-package_3_followup').fill('');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(first).toHaveCount(0);
  expect(saves().map((r) => r.body)).toEqual([{
    commission_amounts: { package_3: 600 }, doctor_commission_first_session: 850, doctor_commission_followup: null,
    doctor_commission_packages: { couple_session: 1200, couple_followup: 1250, package_3_first_session: 2600 },
  }]);
  expect(said).toHaveLength(1);
});
