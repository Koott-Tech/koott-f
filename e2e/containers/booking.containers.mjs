// Criterion 2 of story 1.3: a person signs in with a test phone code, books and pays in test mode,
// moves the session, cancels it and is refunded; the rows are right in the database. Then she signs
// in again in another browser and finds it there.
import { expect, test } from '@playwright/test';
import { scanScreen } from '../journeys/support/axe.mjs';
import { atRazorpay, day, rows, settings, visit, WHO } from './stack.mjs';

const dialog = (page) => page.getByRole('dialog');

async function giveNumberAndCode(page, phone) {
  const sheet = dialog(page).first();
  await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(phone.slice(3));
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(settings.PHONE_OTP_TEST_CODE);
}

/** react-aria's announcer keeps an unnamed node for 7 s after a button was busy; axe reads it as an image. */
const quiet = (page) => expect(page.locator('[data-live-announcer] [role="img"]')).toHaveCount(0, { timeout: 12_000 });

test('sign in, book and pay, reschedule, cancel, refund', async ({ page, browser }, info) => {
  const her = WHO[info.project.name];
  const { windows, trouble } = await visit(page);
  const sheet = dialog(page);
  const scan = async (name, scope) => { await quiet(page); await scanScreen(page, `${name} · ${info.project.name}`, scope); };
  const inSheet = { include: '[role="dialog"]' };

  await test.step('booking asks for her number; the code signs her in', async () => {
    await page.goto(`/book/${her.slug}`);
    await expect(sheet.first().getByRole('textbox', { name: /WhatsApp number/ })).toBeVisible();
    await scan('Containers · number', inSheet);
    await giveNumberAndCode(page, her.phone);
    const isNew = page.getByText('A little about you').first();
    const known = page.getByRole('button', { name: 'Continue booking' }); // this journey ran before on the same data
    await expect(isNew.or(known).first()).toBeVisible();
    if (await known.isVisible()) await known.click();
    else {
      await page.getByRole('textbox', { name: 'Your name' }).fill(her.name);
      await page.getByRole('textbox', { name: 'Email' }).fill(her.email);
      await page.getByRole('button', { name: /Year of birth/ }).click();
      await page.getByRole('option', { name: '1990', exact: true }).click();
      await page.getByRole('button', { name: /Gender/ }).click();
      await page.getByRole('option').first().click();
      await scan('Containers · about you', inSheet);
      await page.getByRole('button', { name: 'Continue' }).last().click();
    }
    await expect(sheet).toHaveCount(0);
  });

  const booked = day(4);
  await test.step('type, plan, time, mode, who for, review', async () => {
    await page.getByRole('button', { name: 'Individual therapy' }).click();
    await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
    await scan('Containers · plan');
    await page.getByRole('button', { name: /^1 session/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Select slot' })).toBeVisible();
    await page.getByRole('button', { name: new RegExp(`\\b${booked.long}`) }).first().click();
    await scan('Containers · slot');
    await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '10:00 AM', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'How would you like to talk?' })).toBeVisible();
    await page.getByRole('tab', { name: 'Online' }).click();
    await page.getByRole('button', { name: 'Video call' }).click();
    await expect(page.getByRole('heading', { name: 'Booking for' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
    await scan('Containers · review');
  });

  await test.step('she pays; the session is booked', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    expect(windows).toHaveLength(1);
    expect(windows[0]).toMatchObject({ key: settings.RAZORPAY_KEY_ID, amount: 150000, currency: 'INR' });
    await expect(page).toHaveURL(/\/profile\/sessions\/[0-9a-f-]{36}$/);
    await scan('Containers · session');
  });
  const id = page.url().split('/').at(-1);
  const session = () => rows(`select s.status, s.scheduled_date::text as date, s.scheduled_time::text as time, s.price::float as price, c.phone_number, p.slug
    from sessions s join clients c on c.id = s.client_id join psychologists p on p.id = s.psychologist_id where s.id = '${id}'`)[0];
  const payment = () => rows(`select status, amount::float as amount, razorpay_payment_id as paid, razorpay_order_id as order from payments where razorpay_order_id = '${windows[0].order_id}'`);

  await test.step('rows: one session, one payment', () => {
    expect(session()).toMatchObject({ status: 'booked', date: booked.iso, time: '10:00:00', price: 1500, phone_number: her.phone, slug: her.slug });
    expect(payment()).toHaveLength(1);
    expect(payment()[0]).toMatchObject({ status: 'success', amount: 1500 });
  });

  await test.step("koott-b took Razorpay's notice, and asked Google for the video call", async () => {
    const seen = () => atRazorpay('GET', '/seen');
    const notices = async () => (await seen()).told.filter((t) => t.order === windows[0].order_id).map((t) => `${t.event} ${t.answer}`);
    await expect.poll(notices, { timeout: 20_000 }).toEqual(['payment.captured 200']);
    // Made after the booking is answered, so it may take a moment.
    const call = () => rows(`select google_calendar_event_id as event, google_meet_link as link from sessions where id = '${id}'`)[0];
    await expect.poll(async () => (await call()).event, { timeout: 30_000 }).toBeTruthy();
    const { event, link } = call();
    const asked = (await seen()).events.find((e) => e.id === event);
    expect(asked, `event ${event}`).toBeTruthy();
    expect(asked.conferenceData.createRequest.requestId).toBeTruthy();
    expect(asked.start.dateTime).toContain(`${booked.iso}T10:00`);
    expect(asked.hangoutLink).toBe(link);
  });

  const moved = day(5);
  await test.step('she moves it a day later', async () => {
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await scan('Containers · change sheet', inSheet);
    await sheet.getByRole('button', { name: /Change Date & Time/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Reschedule Session' })).toBeVisible();
    await sheet.getByRole('button', { name: new RegExp(`\\b${moved.long}`) }).first().click();
    await sheet.getByRole('button', { name: '3:00 PM', exact: true }).click();
    await scan('Containers · new time', inSheet);
    await sheet.getByRole('button', { name: 'Reschedule Session' }).click();
    await expect(page.getByText(/^Moved to/)).toBeVisible();
    await expect(sheet).toHaveCount(0);
    expect(session()).toMatchObject({ date: moved.iso, time: '15:00:00' });
    expect(['booked', 'rescheduled']).toContain(session().status);
  });

  await test.step('she cancels it; the refund goes to Razorpay, once', async () => {
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: 'Cancel this session' }).click();
    await expect(sheet).toContainText('cancelled at once and refunded automatically');
    await sheet.getByRole('button', { name: 'Cancel this session' }).click();
    await sheet.getByRole('button', { name: 'Yes, cancel' }).click();
    await expect(sheet).toContainText('Your session is cancelled and ₹1,500 is refunded');
    await scan('Containers · cancelled', inSheet);
    const [{ paid }] = payment();
    const refunds = (await atRazorpay('GET', '/seen')).refunds.filter((r) => r.payment_id === paid);
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({ amount: 150000, status: 'pending' });
    expect((await atRazorpay('POST', '/settle', { payment_id: paid })).answers).toEqual([200]);
  });

  await test.step('rows: cancelled, refunded, one refund request', () => {
    expect(['canceled', 'cancelled', 'refunded']).toContain(session().status);
    expect(payment()[0].status).toBe('refunded');
    const requests = rows(`select status, amount_refunded::float as amount from refund_requests where session_id = '${id}'`);
    expect(requests).toEqual([{ status: 'refunded', amount: 1500 }]);
  });

  await test.step('her Refunds list shows it', async () => {
    await page.goto('/profile/refunds');
    await expect(page.getByRole('article').filter({ hasText: '₹1,500' }).first()).toBeVisible();
    await scan('Containers · refunds');
  });

  await test.step('in another browser the same number and code open the same account', async () => {
    const other = await browser.newContext({ ...info.project.use, baseURL: info.project.use.baseURL });
    const there = await other.newPage();
    const second = await visit(there);
    await there.goto('/');
    await there.getByRole('button', { name: 'Log in', exact: true }).first().click();
    await giveNumberAndCode(there, her.phone);
    await expect(there.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
    await there.goto(`/profile/sessions/${id}`);
    await expect(there.getByRole('heading', { level: 1, name: /cancelled/i })).toBeVisible();
    expect(second.trouble, 'console errors in the second browser').toEqual([]);
    await other.close();
  });

  expect(trouble, 'console errors').toEqual([]);
});
