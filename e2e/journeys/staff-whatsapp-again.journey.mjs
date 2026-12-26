// Story 7.3: Operations send a session's WhatsApp message once more, from the booking drawer, on a
// phone and on a desk. koott-b's question comes first and nothing goes out before the yes; the yes
// carries `seen` as the question gave it. koott-b is the browser mock here, with its real words
// (koott-b controllers/whatsappAgainController.js). Everyone is made up.
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';

const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + 2 * 86_400_000));
const SESSION = {
  id: 's1', status: 'booked', client_id: 'c1', psychologist_id: 'p1', session_type: 'individual',
  client: { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999', user: { email: 'asha@example.test' } },
  psychologist: { id: 'p1', first_name: 'Ravi', last_name: 'Rao' },
  scheduled_date: DAY, scheduled_time: '18:00:00', price: 1500, payment_status: 'paid', created_at: '2026-12-01T10:00:00.000Z',
};
const END = 'If you send it again, the therapist may get it twice. Please ask them first if you can. Send it again?';
const FIRST = `The last one may have arrived: nobody knows. ${END}`;
const SECOND = `The last one was not taken. ${END}`;
const NOT_SENT = 'WhatsApp did not take the message, so it was not sent. Please try again in a few minutes.';

for (const [where, viewport] of [['390', { width: 390, height: 844 }], ['1280', { width: 1280, height: 900 }]]) {
  test(`WhatsApp again from the booking drawer at ${where}: asked first, refused once, then sent`, async ({ browser }, testInfo) => {
    const tab = await openAs(browser, testInfo, 'operations', { viewport });
    const { page } = tab;
    const sent = () => tab.requests.filter((r) => r.path === '/admin/sessions/s1/whatsapp-again').map((r) => r.body);
    let seen = 'one.not_known';
    let taken = false;
    try {
      await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
      tab.setApi({
        'GET /admin/sessions/all': { sessions: [SESSION], pagination: { total: 1, page: 1, limit: 50 } },
        'GET /admin/sessions/s1': { session: SESSION },
        'GET /admin/psychologists': [],
        'POST /admin/sessions/s1/whatsapp-again': ({ body, raw }) => {
          if (!body.sure || body.seen !== seen) return raw(409, { success: false, code: 'ASK_FIRST', message: seen === 'one.not_known' ? FIRST : SECOND, seen });
          if (!taken) { taken = true; seen = 'two.refused'; return raw(502, { success: false, code: 'NOT_SENT', message: NOT_SENT }); }
          return raw(200, { success: true, message: 'WhatsApp took the message.', data: { to: body.to, result: 'sent', repeated: false } });
        },
      });
      await page.goto('/operations/bookings?booking=s1');
      const drawer = page.getByRole('dialog', { name: 'Asha Menon' });
      const question = page.getByRole('alertdialog');
      const press = async () => {
        await drawer.getByRole('button', { name: 'More actions' }).click();
        await page.getByRole('dialog', { name: 'More actions' }).getByRole('button', { name: 'WhatsApp again: therapist', exact: true }).click();
      };
      await press();
      await expect(question).toContainText(FIRST);
      await expect(question).toContainText('Ravi Rao');
      await expect(question).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused(); // the safe one first
      await question.getByRole('button', { name: 'Cancel' }).click();
      await expect(question).toBeHidden();
      expect(sent()).toEqual([{ to: 'therapist' }]);

      await press();
      await question.getByRole('button', { name: 'Send again' }).click();
      await expect(page.getByText(NOT_SENT)).toBeVisible();
      await expect(question).toBeHidden();
      await press();
      await expect(question).toContainText(SECOND);
      await question.getByRole('button', { name: 'Send again' }).click();
      await expect(page.getByText('WhatsApp took the message.')).toBeVisible();
      await expect(question).toBeHidden();
      const [ask, yes] = [{ to: 'therapist' }, (s) => ({ to: 'therapist', sure: true, seen: s })];
      expect(sent()).toEqual([ask, ask, yes('one.not_known'), ask, yes('two.refused')]);
      expect(tab.errors.filter((e) => !/status of (409|502)/.test(e)), 'no page errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}
