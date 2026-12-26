// Edit profile's price of a session and the plans (story 5.3; the user's yes of 26 December), at a
// computer's width and a phone's, with koott-b's fields and sentences (utils/therapistPlans.js,
// utils/priceSuggestions.js). HR reads beforehand that Admin approves, saves, and finds the old
// prices again; Admin's count at once; a phone number alone sends no price. Everyone is made up.
//   PICTURES=<folder>   also keep a picture of each state
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { THERAPISTS } from '../support/mock/fixtures/therapists.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const JOSEPH = THERAPISTS.find((t) => t.first_name === 'Joseph');
const PUT = `/admin/psychologists/${JOSEPH.id}`;
const NOTICE = 'Admin has to approve a price or a new plan first. Until then nothing changes for clients.';
const WAITS = 'Saved. Admin has to approve this first: the price for a session, ₹1,500 to ₹1,800; the plan “3 sessions”, ₹4,200 to ₹4,800; the new plan “Six together”, ₹13,500. Until then nothing changes for clients.';
const TAKEN = 'That email already has a Koott login. One email, one role.';
const FOLLOWED = 'Saved. The plan for a single session now costs ₹1,800 too.';

/** koott-b as far as this form needs it: HR's prices wait, Admin's are saved. */
function backend(role) {
  const own = { price: 1500 };
  const plans = [
    { id: 'k1', package_type: 'individual', session_count: 1, price: 1500, name: 'Single Session' },
    { id: 'k3', package_type: 'package_3', session_count: 3, price: 4200, name: '3 sessions', validity_days: 90 },
    { id: 'kc', package_type: 'couple', session_count: 1, price: 2500, name: 'Couple session' },
  ];
  return { overrides: {
    'GET /admin/psychologists': (ctx) => ctx.raw(200, { success: true, data: [{ id: JOSEPH.id, voice_intro_url: null, concern_lines: null, individual_session_price: own.price }] }),
    [`GET /public/psychologists/${JOSEPH.id}/packages`]: (ctx) => ctx.raw(200, { success: true, data: { packages: plans } }),
    [`PUT ${PUT}`]: (ctx) => {
      if (ctx.body.email) { own.price = 1700; return ctx.raw(400, { success: false, message: TAKEN }); } // and a colleague set another price
      const { price, packages = [] } = ctx.body;
      const priced = price !== undefined || packages.some((p) => p.price !== undefined);
      if (role === 'hr' && priced) return ctx.raw(200, { success: true, message: WAITS, data: { price_suggestions: [{ id: 's1' }] } });
      if (price !== undefined) { own.price = price; plans[0].price = price; }
      for (const { id, sessions, ...change } of packages) {
        const plan = plans.find((p) => p.id === id);
        if (plan) Object.assign(plan, change, sessions && { session_count: sessions });
        else plans.push({ id: 'k6', ...change, package_type: 'couple_package_6', session_count: sessions });
      }
      return ctx.raw(200, { success: true, message: price === undefined ? 'Psychologist updated successfully' : FOLLOWED, data: {} });
    },
  } };
}

for (const role of ['hr', 'admin']) {
  for (const [width, height] of [[1280, 900], [390, 844]]) {
    test(`${role} at ${width}: price, plan and new plan`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height });
      const { api } = await startJourney(page, { baseURL, ...backend(role) });
      await signIn(page, role);
      await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
      const puts = () => api.requests.filter((r) => r.method === 'PUT' && r.path === PUT).map((r) => r.body);
      const form = page.getByRole('dialog', { name: 'Edit profile' });
      const box = (name) => form.getByRole('textbox', { name });
      const save = () => form.getByRole('button', { name: 'Update profile' }).click();
      const look = async (name, at) => {
        expect(await form.evaluate((el) => [...el.querySelectorAll('*')].every((x) => x.scrollWidth <= x.clientWidth + 1 || getComputedStyle(x).overflowX !== 'auto')), `${name}: no sideways scroll`).toBe(true);
        if (!process.env.PICTURES) return;
        await at?.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${process.env.PICTURES}/${role}-${name}-${width}.png` });
      };
      const openForm = async () => {
        await page.goto(`/${role}/therapists?therapist=${JOSEPH.id}`);
        await page.getByRole('dialog', { name: 'Joseph Kurian' }).getByRole('button', { name: 'Edit profile' }).click();
        await expect(box('Price for a session (₹)')).toBeVisible();
      };
      const heading = form.getByRole('heading', { name: 'Price and plans' });

      await test.step('the stored prices; HR reads that Admin approves', async () => {
        await openForm();
        await expect(box('Price for a session (₹)')).toHaveValue('1500');
        await expect(box(/^Price \(₹\)\s*, 3 sessions$/)).toHaveValue('4200');
        await expect(form.getByText(NOTICE)).toHaveCount(role === 'hr' ? 1 : 0);
        await look('form', heading);
      });

      await test.step('a phone number alone sends no price', async () => {
        await box('Phone').fill('+919000000001');
        await save();
        await expect(form).toBeHidden();
        expect(puts()).toEqual([{ phone: '+919000000001' }]);
      });

      await test.step('an empty price and an unfinished plan are refused; nothing is sent', async () => {
        await openForm();
        await box('Price for a session (₹)').fill('');
        await form.getByRole('button', { name: 'Add plan' }).click();
        await save();
        await expect(form.getByText('The price must be in whole rupees, such as 1500.')).toHaveCount(2);
        await expect(form.getByText('Enter a name.')).toBeVisible();
        await look('refused', box(/^Name$/));
        expect(puts()).toHaveLength(1);
      });

      await test.step('the price, a plan and a new plan are sent, and nothing else', async () => {
        await box('Price for a session (₹)').fill('1800');
        await box(/^Price \(₹\)\s*, 3 sessions$/).fill('4800');
        await box(/^Name$/).fill('Six together');
        await form.getByText('Couple', { exact: true }).click();
        await expect(form.getByRole('radio', { name: 'Couple' })).toBeChecked();
        await box(/^Price \(₹\)$/).fill('13500');
        await box(/^Sessions$/).fill('6');
        await box(/^Validity \(days\)$/).fill('180');
        await look('new-plan', box(/^Name$/));
        await save();
        await expect(form).toBeHidden();
        expect(puts().at(-1)).toEqual({ price: 1800, packages: [{ id: 'k3', price: 4800 }, { name: 'Six together', package_type: 'couple', price: 13500, sessions: 6, validity_days: 180 }] });
      });

      await test.step('koott-b’s sentence stays until it is closed', async () => {
        const said = page.getByRole('region', { name: 'Notifications' }).getByText(role === 'hr' ? WAITS : FOLLOWED);
        await expect(said).toBeVisible();
        await page.mouse.move(5, 5);
        await page.waitForTimeout(6000); // a plain notice leaves after 5 s
        await expect(said).toBeVisible();
        if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${role}-said-${width}.png` });
      });

      await test.step('opened again: HR finds the old prices, Admin the new ones', async () => {
        await openForm();
        const hr = role === 'hr';
        await expect(box('Price for a session (₹)')).toHaveValue(hr ? '1500' : '1800');
        await expect(box(/^Price \(₹\)\s*, 3 sessions$/)).toHaveValue(hr ? '4200' : '4800');
        await expect(form.getByText('Six together · Couple', { exact: true })).toHaveCount(hr ? 0 : 1);
      });

      await test.step('a refused save: the prices are loaded again, and the next save sends none', async () => {
        await box('Email').fill('taken@e2e.test');
        await box('Price for a session (₹)').fill('1900');
        await save();
        await expect(form.getByText(TAKEN)).toBeVisible();
        await expect(form.getByText(/^The prices were loaded again\. Please check them\./)).toBeVisible();
        await expect(form.getByText(/may already wait for Admin: see Price suggestions\./)).toHaveCount(role === 'hr' ? 1 : 0);
        await expect(box('Price for a session (₹)')).toHaveValue('1700');
        await look('loaded-again', heading);
        await box('Email').fill('joseph@e2e.test');
        await box('Phone').fill('+919000000002');
        await save();
        expect(puts()).toHaveLength(4);
        expect(Object.keys(puts().at(-1)).filter((key) => /price|packages/.test(key))).toEqual([]);
      });
      expect(unexpectedMisses(api)).toEqual([]);
    });
  }
}
