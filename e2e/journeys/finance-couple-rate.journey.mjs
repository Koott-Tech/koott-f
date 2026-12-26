// Story 5.8: Finance turns the couple's rate for couple sessions booked on the website off, and a
// therapist's sessions say why such a one pays one person's rate. At a computer's width and a phone's,
// with koott-b's own words (koott-b controllers/coupleRateController.js, services/financeMoney.js) from
// the browser mock. Everyone is made up.
import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';

const REASON = 'Couple, paid at the one-person rate: the couple’s rate was off when this was booked.';
const row = (id, over) => ({
  session_id: id, session_date: '2026-12-08', session_time: '10:00:00', client_name: `Made Up ${id}`, client_email: `${id}@example.test`,
  session_type: 'individual', package_label: 'individual', status: 'completed', payout_status: 'pending', is_couple: true, session_sequence_label: 'First',
  session_amount: 2000, doctor_amount: 1200, company_amount: 800, booked_at: '2026-12-01T06:30:00.000Z', rate_reason: null, ...over,
});

for (const [width, height] of [[1280, 900], [390, 844]]) {
  test(`the couple's rate at ${width}: refused once, turned off, and the reason beside a session`, async ({ browser }, testInfo) => {
    const tab = await openAs(browser, testInfo, 'finance', { viewport: { width, height } });
    const { page } = tab;
    const puts = () => tab.requests.filter((r) => r.method === 'PUT').map((r) => [r.path, r.body]);
    let setting = { on: true, changed_at: null, changed_by: null, changes: [], old_system_until: null };
    let busy = true;
    const noSideways = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    try {
      tab.setApi({
        'GET /finance/commissions': { commissions: [] },
        'GET /finance/settings/couple-rate': () => setting,
        'PUT /finance/settings/couple-rate': ({ body, raw }) => {
          if (busy) { busy = false; return raw(409, { success: false, code: 'SETTING_CHANGED', message: 'Someone else is changing this setting right now. Please try again.' }); }
          const at = '2026-12-20T06:30:00.000Z';
          setting = { ...setting, on: body.on, changed_at: at, changed_by: 'Asha Sample', changes: [{ on: body.on, at, by: 'Asha Sample' }] };
          return raw(200, { success: true, message: 'Saved. It counts for sessions booked from now on.', data: setting });
        },
        'GET /finance/doctors/p1/profile': { doctor: { name: 'Ravi Rao' }, summary: {}, sessions: [row('One', { doctor_amount: 900, company_amount: 1100, rate_reason: REASON }), row('Two')] },
      });
      await page.goto('/finance/doctors');
      const card = page.getByRole('region', { name: 'Couple sessions booked on the website' });
      const rate = card.getByRole('switch', { name: "Couple's rate for couple sessions booked on the website" });
      await expect(rate).toBeChecked();
      await expect(card.getByText("On: the therapist gets the couple's rate.")).toBeVisible();
      expect(await noSideways(), 'no sideways scroll').toBe(true);

      await rate.focus();
      await page.keyboard.press('Space');
      await expect(card.getByRole('alert')).toContainText('Someone else is changing this setting right now.');
      await expect(rate).toBeChecked();
      await page.keyboard.press('Space'); // the keyboard's place stayed on the switch
      await expect(card.getByText('Saved. It counts for sessions booked from now on.')).toBeVisible();
      await expect(rate).not.toBeChecked();
      await expect(card.getByText('Off: the therapist gets the rate for one person.')).toBeVisible();
      await expect(card.getByText(/Last changed on 20 Dec 2026, 12:00.pm by Asha Sample\./i)).toBeVisible();
      await expect(card.getByRole('alert')).toHaveCount(0);
      expect(puts()).toEqual([['/finance/settings/couple-rate', { on: false }], ['/finance/settings/couple-rate', { on: false }]]);

      await page.goto('/finance/doctors/p1');
      const cell = page.getByRole('cell', { name: `Couple ${REASON}` });
      await expect(cell).toBeVisible();
      await expect(page.getByText(REASON)).toHaveCount(1);
      expect(await noSideways(), 'no sideways scroll').toBe(true);
      expect(tab.errors.filter((e) => !/status of 409/.test(e)), 'no page errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}
