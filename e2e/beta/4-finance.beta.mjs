// Step 8 of the beta's test day: demo.finance reads what the journeys before it made; the switch for
// couple rates goes back to what it was; demo.marketing gets no finance page.
import { as, day, expect, notChecked, settings, signIn, test, therapist } from './world.mjs';

const { people } = settings;
const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

test('4. finance: sessions, the day, a therapist\'s page, the couple rate', async ({ page, undo }) => {
  const me = await therapist();
  const client = await as('client', 'GET', '/clients/profile');
  const today = day(0).iso;
  await signIn(page, 'finance', '/finance/sessions');

  await test.step('the session and its payment are in Sessions, and its refund if there was one', async () => {
    const { sessions } = await as('finance', 'GET', `/finance/sessions?dateBasis=booked&dateFrom=${today}&dateTo=${today}&includeUnpaid=true&limit=100`);
    const own = sessions.filter((s) => s.client_id === client.client_id && s.source === 'website' && s.payment_id);
    expect(own.length, 'a session paid today by the client. Run 1-booking first').toBeGreaterThan(0);
    const refunded = own.find((s) => ['refunded', 'cancelled', 'canceled'].includes(s.status));
    if (!refunded) notChecked('the refund in Sessions: nothing was cancelled today. Step 5a of the test day does it by hand; then run 4-finance again.');
    for (const s of [own.find((x) => x !== refunded), refunded].filter(Boolean)) {
      await page.goto('/finance/sessions');
      await page.getByRole('searchbox', { name: 'Search sessions' }).fill(s.id);
      await page.getByRole('button', { name: /\d{4} - |Select date range/ }).click();
      await page.getByRole('dialog', { name: 'Date range' }).getByRole('button', { name: 'All', exact: true }).click();
      const row = page.getByRole('row').filter({ hasText: `ID: ${s.id.slice(0, 6).toUpperCase()}` });
      await expect(row).toContainText(people.client);
      await expect(row).toContainText(rupees(Number(s.price)));
      await expect(row).toContainText('Razorpay');
      if (s === refunded) await expect(row).toContainText(/refund|cancel/i);
    }
  });

  await test.step('the income of the day fits: all that was paid, and beside it what went back', async () => {
    const ofToday = `dateFrom=${today}&dateTo=${today}`;
    const { sessions, pagination } = await as('finance', 'GET', `/finance/sessions?dateBasis=booked&${ofToday}&limit=500`);
    const { summary } = await as('finance', 'GET', `/finance/dashboard?${ofToday}`);
    expect(sessions).toHaveLength(pagination.total);
    expect(summary.total_revenue).toBe(sessions.reduce((sum, s) => sum + Number(s.price), 0));
    // "Total revenue" is not lowered by a refund: that stands in "Refund".
    const back = sessions.filter((s) => s.status === 'refunded').length;
    if (back) expect(summary.refund_total).toBeGreaterThan(0);
    await page.goto('/finance');
    await expect(page.getByText('Total revenue').first()).toBeVisible();
    await expect(page.getByText('Refund', { exact: true }).first()).toBeVisible();
  });

  await test.step("a therapist's figures open, and a page of finance prints", async () => {
    await page.goto(`/finance/doctors/${me.id}`);
    await expect(page.getByRole('heading', { level: 1, name: `${me.first_name} ${me.last_name || ''}`.trim() })).toBeVisible();
    const file = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV', exact: true }).click();
    expect((await file).suggestedFilename()).toMatch(/\.csv$/);
    await (await file).delete();
    await page.goto('/finance/profit-loss');
    await page.evaluate(() => { window.print = () => { window.printed = true; }; });
    await page.getByRole('button', { name: 'Print' }).click();
    expect(await page.evaluate(() => window.printed)).toBe(true);
  });

  await test.step('the couple rate can be saved, and goes back', async () => {
    const before = (await as('finance', 'GET', '/finance/settings/couple-rate')).on;
    undo(`the couple rate in /finance/doctors (it was ${before ? 'on' : 'off'})`, async () => {
      if ((await as('finance', 'GET', '/finance/settings/couple-rate')).on !== before) await as('finance', 'PUT', '/finance/settings/couple-rate', { on: before });
      expect((await as('finance', 'GET', '/finance/settings/couple-rate')).on).toBe(before);
    });
    await page.goto('/finance/doctors');
    const card = page.getByRole('region', { name: 'Couple sessions booked on the website' });
    const rate = card.getByRole('switch', { name: "Couple's rate for couple sessions booked on the website" });
    await expect(rate).toBeChecked({ checked: before });
    await rate.click({ force: true });
    await expect(card.getByText('Saved. It counts for sessions booked from now on.')).toBeVisible();
    await page.reload();
    await expect(rate).toBeChecked({ checked: !before });
  });
});

test('4. marketing gets no finance page', async ({ page }) => {
  await signIn(page, 'marketing', '/marketing');
  for (const path of ['/finance', '/finance/sessions', '/finance/doctors']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: /Finance overview|Session revenue|Therapists/ })).toHaveCount(0);
    expect(new URL(page.url()).pathname.startsWith('/finance'), `${path} sends marketing away`).toBe(false);
  }
  await expect(as('marketing', 'GET', '/finance/dashboard')).rejects.toThrow('403');
});
