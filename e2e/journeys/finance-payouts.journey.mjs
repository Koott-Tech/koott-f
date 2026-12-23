// Story 5.5, criteria 3, 4 and 8: finance pays a therapist. Nobody's sessions
// load with the lists; the opened therapist's do. After Mark as paid the page is
// still on Pending, both tabs' counts and amounts are right, and a list that
// can't be read is an error, not ₹0. At a computer's width and a phone's, on
// made-up rows (e2e/support/financePayoutsData.mjs).
import { expect, test } from '@playwright/test';
import { payoutsMock } from '../support/financePayoutsData.mjs';
import { openAs } from '../support/smoke.mjs';

for (const [width, height] of [[1280, 900], [390, 844]]) {
  test(`payouts at ${width}: one therapist paid, still on Pending, both tabs right`, async ({ browser }, testInfo) => {
    const tab = await openAs(browser, testInfo, 'finance', { viewport: { width, height } });
    const { page } = tab;
    const { api, state, calls } = payoutsMock();
    const main = page.locator('main#admin-main');
    const pendingTab = page.getByRole('tab', { name: /Pending payouts/ });
    const completedTab = page.getByRole('tab', { name: /Completed payouts/ });
    const menuOf = async (name, item) => {
      await main.getByRole('row', { name }).getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('menuitem', { name: item }).click();
    };
    try {
      await page.clock.setFixedTime(new Date('2026-12-08T04:30:00Z'));
      tab.setApi(api);
      await page.goto('/finance/payouts');
      await expect(main.getByText('Gauri Noshow')).toBeVisible();
      await expect(pendingTab).toContainText('3');
      await expect(completedTab).toContainText('1');
      expect(calls.every(([, q]) => q.listOnly === 'true'), 'the lists come without sessions').toBe(true);
      expect(calls.find(([what]) => what === 'pending')[1]).toMatchObject({ dateFrom: '2026-12-01', dateTo: '2026-12-31', month: '12', year: '2026' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll').toBe(true);

      // Both amounts are on the Completed tab, as today.
      await completedTab.click();
      await expect(main.getByText('₹3,000', { exact: true })).toBeVisible();
      await expect(main.getByText('₹1,200', { exact: true }).first()).toBeVisible();
      await pendingTab.click();

      // Refused because the sessions changed: said in the dialog, which stays.
      await menuOf(/Gauri Noshow/, 'Mark as Paid');
      await expect(page.getByText('Confirm Mark as Paid')).toBeVisible();
      await expect(page.getByText('₹1,800').last()).toBeVisible();
      state.refuse = { status: 409, code: 'PAYOUT_CHANGED', message: 'These sessions have changed since they were read. Nothing was marked. Reload and check the amount.' };
      const pay = page.getByRole('button', { name: 'Mark as Paid', exact: true });
      await pay.click();
      await expect(page.getByRole('alert').filter({ hasText: 'Nothing was marked' })).toBeVisible();
      await expect(page.getByText('Confirm Mark as Paid')).toBeVisible();

      // Paid: exactly the due sessions, the no-show among them.
      state.refuse = null;
      await expect(pay).toBeEnabled();
      await pay.click();
      await expect(page.getByText('Confirm Mark as Paid')).toHaveCount(0);
      const sent = calls.filter(([what]) => what === 'mark').at(-1)[1];
      expect(sent.sessionIds.slice().sort()).toEqual(['s1', 's2', 's3']);
      await expect(pendingTab).toHaveAttribute('aria-selected', 'true');
      await expect(completedTab).toContainText('2');
      await expect(main.getByText('Gauri Noshow')).toBeVisible(); // still listed, for the session to be held

      // Hema, with a receipt: marked as paid first. Its e-mail fails, so the step stays and sends only the receipt.
      const of = (what) => calls.filter(([w]) => w === what).map(([, body]) => body);
      const receiptOf = async (name) => {
        await menuOf(name, 'Mark as Paid');
        await expect(pay).toBeEnabled();
        await page.getByRole('button', { name: 'Preview receipt & send' }).click();
        await page.getByRole('button', { name: 'Send receipt & mark as paid' }).click();
      };
      state.failEmail = true;
      await receiptOf(/Hema Example/);
      await expect(page.getByRole('alert').filter({ hasText: 'marked as paid, but the receipt was not sent' })).toBeVisible();
      state.failEmail = false;
      state.loseEmail = true;
      const again = page.getByRole('button', { name: 'Send receipt', exact: true });
      await again.click();
      await expect(page.getByRole('alert').filter({ hasText: 'It is not known whether the receipt went out' })).toBeVisible();
      state.loseEmail = false;
      await again.click();
      await expect(page.getByRole('dialog', { name: 'Payout receipt preview' })).toHaveCount(0);
      expect(of('mark').filter((b) => b.psychologist_id === 't2'), 'marked once').toHaveLength(1);
      expect(of('email').map((m) => m.receiptNo)).toEqual(Array(3).fill(of('mark').at(-1).receipt_no));

      // She has nothing more to come: once paid she leaves the list.
      await expect(main.getByText('Hema Example')).toHaveCount(0);
      await expect(pendingTab).toHaveAttribute('aria-selected', 'true');
      await expect(pendingTab).toContainText('2');
      await expect(completedTab).toContainText('3');

      // Jaya's saved amounts are not the receipt's: paid, nothing e-mailed, both sets of figures shown.
      await receiptOf(/Jaya Differs/);
      await expect(main.getByRole('alert')).toContainText('do not mark it again');
      await expect(main.getByRole('alert')).toContainText('₹600.00 before TDS');
      await expect(main.getByRole('alert')).toContainText('₹500.00 before TDS');
      expect(of('email')).toHaveLength(3);
      await expect(main.getByText('Jaya Differs')).toHaveCount(0);
      await expect(pendingTab).toContainText('1');
      await expect(completedTab).toContainText('4');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll').toBe(true);
      expect(calls.filter(([what, q]) => what === 'completed' && q.listOnly !== 'true'), 'nobody’s paid sessions were loaded').toEqual([]);

      // The paid therapist's own sessions, on opening them.
      await completedTab.click();
      await expect(main.getByText('₹0', { exact: true })).toBeVisible();
      await expect(main.getByText('₹4,200', { exact: true })).toBeVisible();
      await expect(main.getByRole('row', { name: /Indu Sample/ })).toContainText('₹-466.66'); // Koott's share, below ₹0
      await menuOf(/Gauri Noshow/, 'View Details');
      await expect(page.getByText('Made Up Three').first()).toBeVisible();
      expect(calls.at(-1)).toEqual(['completed', expect.objectContaining({ psychologistId: 't1' })]);
      expect(tab.errors, 'no uncaught or unexpected console errors').toEqual(tab.errors.filter((e) => /409|502|504/.test(String(e))));

      // A list that can't be read is an error with a way to try again.
      state.failPending = true;
      await page.reload();
      await expect(main.getByRole('alert')).toContainText('could not be loaded');
      await expect(main.getByText('Gauri Noshow')).toHaveCount(0);
      state.failPending = false;
      await main.getByRole('button', { name: 'Try again' }).click();
      await expect(main.getByText('Gauri Noshow')).toBeVisible();
      await expect(main.getByRole('alert')).toHaveCount(0);
    } finally {
      await tab.close();
    }
  });
}
