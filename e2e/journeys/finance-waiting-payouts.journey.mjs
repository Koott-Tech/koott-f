// Story 5.8: a session's payout waits while no rate is entered. koott-b then sends null for both
// shares. Finance sees a dash and the reason on every page, pays the other sessions, and types the
// split where it waits; the therapist sees a dash, not ₹0. At a computer's width and a phone's, with
// koott-b's field names and sentences from the ticket. Everyone is made up.
//   PICTURES=<folder>   also keep a picture of each page
import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';

const LABEL = 'Waits: no rate entered';
const person = { id: 'p1', first_name: 'Gauri', last_name: 'Noshow', email: 'gauri@therapist.example.test' };
const session = (id, over) => ({
  session_id: id, session_date: '2026-12-04', session_time: '10:00:00', client_name: `Made Up ${id}`, client_email: `${id}@example.test`, booked_at: '2026-12-01T06:30:00.000Z',
  session_type: 'individual', session_type_label: 'Individual', package_label: 'individual', session_sequence: 'followup', session_sequence_label: 'Follow-up', status: 'completed', payout_status: 'pending',
  session_amount: 1000, doctor_wallet: 600, company_commission: 400, doctor_amount: 600, company_amount: 400, ...over,
});
const NO_SHARE = { doctor_wallet: null, company_commission: null, doctor_amount: null, company_amount: null, payout_status: 'not_due', waits_for_rate: true, wait_reason: 'no rate entered' };

function backend() {
  const sessions = [session('Due'), session('Waits', { session_amount: 2000, ...NO_SHARE })];
  const calls = [];
  const waiting = () => sessions.filter((s) => s.waits_for_rate);
  const pending = () => sessions.filter((s) => s.payout_status === 'pending');
  const sum = (rows, key) => rows.reduce((t, s) => t + (s[key] ?? 0), 0);
  const extra = () => ({ waiting_sessions: waiting().length, not_split_amount: sum(waiting(), 'session_amount') });
  const api = {
    'GET /finance/dashboard': () => ({ summary: { total_sessions: 2, total_revenue: 3000, net_profit: 400, total_doctor_wallet: 600, ...extra() }, recent_sessions: [], top_doctors: [], charts: {} }),
    'GET /finance/doctors/p1/profile': () => ({ doctor: { name: 'Gauri Noshow' }, summary: { total_sessions: 2, completed_sessions: 2, gross_revenue: 3000, doctor_earnings: 600, company_earnings: 400, payout_pending: 600, ...extra() }, sessions }),
    'GET /finance/reports/profit-loss': () => ({
      from: '2026-12-01', to: '2026-12-31', gross_profit: 400, net_profit: 400, capitalized_expenses: 0,
      income: { session_fees: 3000, refunds: 0, revenue_from_operations: 3000, other_income_total: 0, other_income: [], total: 3000 },
      expenses: { therapist_fees: 2600, therapist_fees_waiting: { sessions: 1, amount: 2000 }, operating: [], depreciation: 0, depreciation_by_category: [], loss_on_disposal: 0, total: 2600 },
    }),
    'GET /finance/expense-groups': { categories: [], groups: [], editable: true },
    'GET /finance/payouts/doctors': { payouts: [] },
    'GET /finance/payouts/pending': ({ query }) => {
      const rows = sessions.filter((s) => s.payout_status !== 'paid');
      return { payouts: [{
        id: 'p1', psychologist_id: 'p1', psychologist: person, total_sessions: rows.length, completed_sessions: pending().length, pending_payout_amount: sum(pending(), 'doctor_wallet'),
        total_doctor_wallet: sum(pending(), 'doctor_wallet'), total_company_commission: sum(pending(), 'company_commission'), payout_state: pending().length ? 'pending' : 'not_due',
        can_mark_paid: pending().length > 0, waiting_sessions: waiting().length, session_details: query.get('listOnly') === 'true' ? [] : rows,
      }] };
    },
    'POST /finance/payouts/mark-paid': ({ body }) => {
      calls.push(['mark', body.sessionIds]);
      const paid = pending().filter((s) => body.sessionIds.includes(s.session_id));
      const gross = sum(paid, 'doctor_wallet');
      paid.forEach((s) => { s.payout_status = 'paid'; });
      return { session_count: paid.length, total_doctor_wallet: gross, tds_amount: gross / 10, tds_percentage: 10, net_payout: gross * 0.9, waiting_sessions: waiting().length };
    },
    'PUT /finance/sessions/Waits/commission': ({ body }) => {
      calls.push(['split', body]);
      const split = { doctor_wallet: body.doctor_wallet, doctor_amount: body.doctor_wallet, company_commission: body.commission_amount, company_amount: body.commission_amount };
      Object.assign(sessions[1], split, { payout_status: 'pending', waits_for_rate: false, wait_reason: null });
      return { session_amount: body.session_amount, commission_amount: body.commission_amount, doctor_wallet: body.doctor_wallet };
    },
  };
  return { api, calls };
}

for (const [width, height] of [[1280, 900], [390, 844]]) {
  test(`a payout that waits for a rate at ${width}: seen on every page, left out of the payment, then typed`, async ({ browser }, testInfo) => {
    const tab = await openAs(browser, testInfo, 'finance', { viewport: { width, height } });
    const { page } = tab;
    const { api, calls } = backend();
    const main = page.locator('main#admin-main');
    const alerts = [];
    page.on('dialog', (d) => { alerts.push(d.message()); d.accept(); });
    const look = async (name) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: no sideways scroll`).toBe(true);
      expect(await main.innerText(), `${name}: no NaN`).not.toMatch(/NaN|undefined/);
      if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name}-${width}.png`, fullPage: true });
    };
    const menuItem = async (item) => {
      await main.getByRole('row', { name: /Gauri Noshow/ }).getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('menuitem', { name: item }).click();
    };
    const row = page.getByRole('row').filter({ hasText: 'Made Up Waits' });
    try {
      await page.clock.setFixedTime(new Date('2026-12-08T04:30:00Z'));
      tab.setApi(api);

      await page.goto('/finance');
      await expect(main.getByText('Not yet divided')).toBeVisible();
      await expect(main.getByText('No rate entered · 1 session waits · not in net profit')).toBeVisible();
      await look('dashboard');

      await page.goto('/finance/doctors/p1');
      await expect(row).toContainText('₹2,000.00');
      await expect(row).toContainText(LABEL);
      await expect(row).not.toContainText('₹0');
      await expect(main.getByRole('row', { name: /Totals shown/ })).toContainText('₹600.00');
      await look('therapist');

      await page.goto('/finance/profit-loss');
      await expect(main.getByText('Of this, set aside until the rate is entered')).toBeVisible();
      await look('profit-loss');

      // Only the due session is paid; the window says what it leaves out.
      await page.goto('/finance/payouts');
      await expect(main.getByText('1 session waits: no rate entered')).toBeVisible();
      await look('payouts');
      await menuItem('Mark as Paid');
      await expect(page.getByText('Left out: 1 session waits: no rate entered.')).toBeVisible();
      const pay = page.getByRole('button', { name: 'Mark as Paid', exact: true });
      await expect(pay).toBeEnabled();
      await look('mark-paid');
      await pay.click();
      await expect(page.getByText('Confirm Mark as Paid')).toHaveCount(0);
      expect(calls).toEqual([['mark', ['Due']]]);

      // The waiting one: dashes, empty boxes; the therapist's amount typed, Koott's part follows.
      await menuItem('View Details');
      await expect(row).toContainText(LABEL);
      await expect(row).not.toContainText('₹0');
      await expect(page.getByText('Company Earnings', { exact: true }).locator('../..').getByText('Not due')).toBeVisible();
      await look('payout-details');
      await row.getByRole('button', { name: /Edit/ }).click();
      const boxes = row.getByRole('spinbutton');
      await expect(boxes.nth(1)).toHaveValue('');
      await expect(boxes.nth(2)).toHaveValue('');
      await look('payout-details-edit');
      await boxes.nth(1).fill('1200');
      await expect(boxes.nth(2)).toHaveValue('800');
      await row.getByRole('button', { name: /Save/ }).click();
      await expect(row).toContainText('₹1,200.00');
      await expect(row).not.toContainText(LABEL);
      expect(calls.at(-1)).toEqual(['split', { commission_amount: 800, session_amount: 2000, doctor_wallet: 1200 }]);
      expect(alerts).toEqual([]);
      expect(tab.errors, 'no uncaught or unexpected console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}

test('the therapist’s own page: a dash when no amount is known, never ₹0', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'psychologist');
  const { page } = tab;
  try {
    await page.clock.setFixedTime(new Date('2026-12-08T04:30:00Z'));
    const row = { id: 's1', status: 'completed', scheduled_date: '2026-12-04', scheduled_time: '10:00:00', booking_created_at: '2026-12-01T06:30:00.000Z', ...NO_SHARE };
    tab.setApi({ 'GET /psychologists/sessions': { sessions: [row], pagination: { page: 1, limit: 1000, total: 1, totalPages: 1 } } });
    await page.goto('/psychologist');
    const card = page.getByText('Income earned').locator('xpath=..');
    await expect(card).toContainText('—');
    await expect(card).not.toContainText('₹');
    await expect(card).toContainText('1 session not included: amount not set yet');
    await expect(page.getByText(/not included/)).toHaveCount(1); // nothing is coming up
    if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/own-page-390.png`, fullPage: true });
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});
