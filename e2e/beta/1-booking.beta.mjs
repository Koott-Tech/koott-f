// Step 4 of the beta's test day: demo.client signs in by email, books a session at least 3 days
// ahead, pays, and moves it one day later. The session stays: step 5a cancels it by hand.
import { as, day, expect, freeDay, freeTimes, hour24, notChecked, settings, signIn, test, therapist } from './world.mjs';
import { refuseLiveKey } from './settings.mjs';

const { local, slug, standIn } = settings;
const dialog = (page) => page.getByRole('dialog');

test('the public pages open, on a laptop and a phone', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const path of ['/', '/book-malayali-psychologists', `/book/${slug}`, '/blog', '/faq']) {
      await test.step(`${path} at ${viewport.width}`, async () => {
        const answer = await page.goto(path);
        expect(answer.status()).toBe(200);
        await expect(page.getByRole('heading').first()).toBeAttached();
      });
    }
  }
});

test('a live key opens no window of Razorpay', async ({ page, razorpay }) => {
  await page.goto('/faq');
  const made = await page.evaluate(() => {
    window.Razorpay = class { constructor() { window.made = true; } };
    try { return Boolean(new window.Razorpay({ key: 'rzp_live_madeup' })); } catch { return Boolean(window.made); }
  });
  expect(made).toBe(false);
  await expect.poll(() => razorpay.length).toBe(1);
});

test('1. a client signs in, books, pays and moves the session one day later', async ({ page, razorpay }, info) => {
  const headed = info.project.use.headless === false;
  if (!standIn && headed) test.setTimeout(20 * 60_000);
  const { id: therapistId } = await therapist();
  const free = await freeDay(therapistId, { next: true });
  const time = free.times[0];
  const sheet = dialog(page);

  await test.step('she signs in first, with email and password', () => signIn(page, 'client', `/book/${slug}`));

  await test.step(`she chooses a session on ${free.iso} at ${time}`, async () => {
    await expect(page.getByRole('heading', { name: 'What kind of session?' })).toBeVisible();
    await page.getByRole('button', { name: /^Individual\b/ }).click();
    await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
    await page.locator(`[data-day="${free.iso}"]`).click();
    await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: time, exact: true }).click();
    // "Use your pack" instead of "Choose a plan" if she holds one with this therapist: a single session is sold there too.
    await expect(page.getByRole('heading', { name: /^(Choose a plan|Use your pack)$/ })).toBeVisible();
    await page.getByRole('button', { name: /^1 session\b/ }).click();
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
  });

  // Razorpay's own window was never seen by this program, so it guesses nothing in it: a person pays.
  const byHand = 'paying and moving. Everything up to "Pay" passed. A person pays in Razorpay\'s test window: run again with -- --headed 1-booking';
  if (!standIn && !headed) notChecked(byHand);
  test.skip(!standIn && !headed, byHand);

  await test.step('she pays; the session is booked', async () => {
    if (!standIn) {
      console.log(`\n  PAY BY HAND NOW, in the open browser window, within 10 minutes. Razorpay's TEST window opens by itself.
  Only the test card or test UPI that Razorpay's page for test mode names. NEVER a real card.\n`);
    }
    await page.getByRole('button', { name: /^Agree & pay ₹/ }).click();
    await expect.poll(() => razorpay.length, { timeout: 60_000 }).toBe(1);
    refuseLiveKey(razorpay[0].key); // the window did not open then; this says so at once
    // The ticket stays until she leaves it (31 Dec).
    await expect(page.getByRole('heading', { name: 'Session booked' })).toBeVisible({ timeout: standIn ? 60_000 : 10 * 60_000 });
    await page.getByRole('button', { name: 'View session' }).click();
    await page.waitForURL(/\/profile\/sessions\/[0-9a-f-]{36}$/);
    expect(razorpay).toHaveLength(1);
    expect(razorpay[0].currency).toBe('INR');
  });
  const id = page.url().split('/').at(-1);

  await test.step('it is in her sessions, and its time is gone for a second visitor', async () => {
    await page.goto('/profile/sessions');
    await page.getByRole('article').filter({ hasText: free.short }).filter({ hasText: new RegExp(time, 'i') }).getByRole('button', { name: /^Session with .*, details$/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${id}$`));
    const { sessions } = await as('client', 'GET', '/clients/sessions?limit=100');
    expect(sessions.find((s) => s.id === id)).toMatchObject({ scheduled_date: free.iso });
    await expect.poll(async () => (await freeTimes(therapistId, free.plus))[free.iso] || []).not.toContain(time);
  });

  const next = day(free.plus + 1);
  const to = free.nextTimes.at(-1);
  await test.step(`she moves it one day later, to ${next.iso} at ${to}`, async () => {
    await page.goto(`/profile/sessions/${id}`);
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: /Change Date & Time/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Move to' })).toBeVisible();
    await sheet.locator(`[data-day="${next.iso}"]`).click();
    await sheet.getByRole('button', { name: to, exact: true }).click();
    await expect(sheet.getByRole('heading', { name: 'Move your session?' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Move session' }).click();
    await expect(page.getByText(/^Moved\. /)).toBeVisible();
  });

  await test.step('the old time is free again and the new one is gone; the session stays', async () => {
    const after = await freeTimes(therapistId, free.plus, free.plus + 1);
    expect(after[free.iso]).toContain(time);
    expect(after[next.iso] || []).not.toContain(to);
    const { sessions } = await as('client', 'GET', '/clients/sessions?limit=100');
    const now = sessions.find((s) => s.id === id);
    expect(now.scheduled_date).toBe(next.iso);
    expect(now.scheduled_time).toContain(hour24(to));
  });
  notChecked('step 4, point 8: a payment that fails. By hand.');
  if (local) notChecked("Razorpay's own test window: on localhost the stand-in pays.");
});
