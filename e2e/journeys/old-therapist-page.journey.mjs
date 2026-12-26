// Journey: a psychiatrist's 15 and 30 minute consultations on the old therapist page
// (story 5.7), reached from a card on /ads: the price, the slot request and the order
// come from the therapist's own packages, and one that can't be sold stops at Book.
//
// Dr Meera, Dr Nikhil and what koott-b answers for them are this file's own overrides: no
// shared fixture knows them. The rates on their records differ from the packages on
// purpose, to show which price is used. Razorpay's checkout is the test-mode stub.

import { expect, test } from '@playwright/test';
import { sessionSetCookie } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { ORDER_ID, PRICE_NOT_SET_MESSAGE, TEST_KEY_ID } from '../support/mock/fixtures/payments.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const TODAY = '2026-12-08';
const person = (n, first, rates) => ({
  id: `b57e0000-5757-4a6b-9c01-00000000000${n}`, name: `Dr ${first}`, first_name: 'Dr', last_name: first, designation: 'Psychiatrist',
  experience_years: 10, description: 'Made up for this journey.', languages: ['Malayalam', 'English'], area_of_expertise: ['sleep'],
  personality_traits: [], cover_image_url: '/avatars/livia-saris.webp', ...rates,
});
const pack = (t, type, price, more = {}) => ({
  id: `${t.last_name.toLowerCase()}-${type}`, psychologist_id: t.id, name: 'Consultation', package_type: type, session_count: 1, price, is_active: true, ...more,
});
const MEERA = person(1, 'Meera', { price: 1500, psychiatrist_15min_price: 850, psychiatrist_30min_price: 1500 });
const NIKHIL = person(2, 'Nikhil', { price: 1300, psychiatrist_15min_price: 700, psychiatrist_30min_price: 1300 });
const PACKAGES = {
  [MEERA.id]: [pack(MEERA, 'psychiatry_15', 900), pack(MEERA, 'psychiatry_30', 1600)],
  [NIKHIL.id]: [pack(NIKHIL, 'psychiatry_15', 700, { is_active: false })],
};

/** koott-b's starts from 10 AM: the length plus a 10-minute break. */
const STARTS = {
  psychiatry_15: [['10:25:00', '10:25 AM'], ['10:50:00', '10:50 AM'], ['11:15:00', '11:15 AM']],
  psychiatry_30: [['10:40:00', '10:40 AM'], ['11:20:00', '11:20 AM'], ['12:00:00', '12:00 PM']],
};
const HOURS = ['11:00 AM', '12:00 PM', '1:00 PM'];

const overrides = {
  'GET /public/psychologists': { psychologists: [MEERA, NIKHIL], cache_version: 1 },
  // koott-b's reserve-slot: the package's row and price; nothing is held.
  'POST /clients/reserve-slot': (ctx) => {
    const row = PACKAGES[ctx.body.psychologist_id].find((p) => p.id === ctx.body.package_id);
    return row ? { clientId: USERS.client.profile?.id || 'c1', price: row.price, package: row } : ctx.raw(404, { success: false, message: 'Package not found' });
  },
  'POST /payment/create-order': (ctx) => {
    const b = ctx.body;
    const row = PACKAGES[b.psychologistId].find((p) => p.id === b.packageId);
    if (!row) return ctx.raw(400, { success: false, message: 'Invalid package selected' });
    if (Number(b.amount) !== row.price) return ctx.raw(400, { success: false, message: 'Another price', code: 'PRICE_MISMATCH' });
    ctx.state.order = { ...b, orderId: ORDER_ID, amount: row.price, status: 'pending' };
    return { orderId: ORDER_ID, amount: row.price, amountInPaise: row.price * 100, currency: 'INR', keyId: TEST_KEY_ID, name: 'Koott' };
  },
  'GET /availability-controller/google-calendar-busy-times': [],
};
for (const t of [MEERA, NIKHIL]) {
  overrides[`GET /public/psychologists/${t.id}/details`] = { psychologist: t };
  overrides[`GET /public/psychologists/${t.id}/packages`] = { packages: PACKAGES[t.id] };
  overrides[`GET /availability/public/psychologist/${t.id}/slots`] = (ctx) => ({
    days: [{ date: TODAY, slots: STARTS[ctx.query.type].map(([time, displayTime]) => ({ time, displayTime })) }],
  });
  overrides[`GET /availability/psychologist/${t.id}/range`] = {
    data: [{ date: TODAY, availableSlots: HOURS.length, timeSlots: HOURS.map((time) => ({ time, displayTime: time, available: true })) }],
  };
}

const CASES = [
  { minutes: 15, id: 'meera-psychiatry_15', type: 'psychiatry_15', price: 900, label: '10:50 AM', time: '10:50:00' },
  { minutes: 30, id: 'meera-psychiatry_30', type: 'psychiatry_30', price: 1600, label: '11:20 AM', time: '11:20:00' },
];
const option = (page, minutes) => page.getByRole('button', { name: new RegExp(`^Individual Session \\(${minutes} min\\)`) });
const asked = (api, path) => api.requests.filter((r) => r.method === 'POST' && r.path === path).map((r) => r.body);

/** The slot request and the order name the therapist's own package, and Razorpay opens on its price. */
async function paidFor({ api, checkout }, c) {
  await expect.poll(() => checkout.opened(), { timeout: 20_000 }).toHaveLength(1);
  expect(asked(api, '/clients/reserve-slot')).toEqual([
    { psychologist_id: MEERA.id, scheduled_date: TODAY, scheduled_time: c.time, package_id: c.id },
  ]);
  const orders = asked(api, '/payment/create-order');
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({
    psychologistId: MEERA.id, scheduledDate: TODAY, scheduledTime: c.time, packageId: c.id, amount: c.price, sessionType: 'Individual Session',
  });
  expect(await checkout.opened()).toEqual([{ key: TEST_KEY_ID, order_id: ORDER_ID, amount: c.price * 100, currency: 'INR' }]);
}

for (const c of CASES) {
  test(`from /ads: Dr Meera's ${c.minutes}-minute consultation is paid for as her own package`, async ({ page, baseURL }) => {
    const journey = await startJourney(page, { baseURL, signedIn: true, overrides });
    await page.goto('/ads');
    await page.locator('.guide-video-card', { hasText: 'Dr Meera' }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/online-child-psychologist\/dr-meera$/);
    await expect(option(page, 15)).toContainText('₹900');
    await expect(option(page, 30)).toContainText('₹1600');

    await option(page, c.minutes).click();
    await page.getByRole('button', { name: c.label, exact: true }).click();
    expect(journey.api.requests.filter((r) => r.path.endsWith('/slots')).map((r) => r.query.type)).toEqual([c.type]);
    await page.getByRole('button', { name: `Book Individual Session (${c.minutes} min)` }).click();

    await paidFor(journey, c);
    await expect(page).toHaveURL(/\/payment\/success/);
    expect(unexpectedMisses(journey.api), 'calls the mock backend has no answer for').toEqual([]);
  });
}

test('signing in keeps the consultation, the time and the price', async ({ page, baseURL }) => {
  const user = { ...USERS.client };
  const journey = await startJourney(page, {
    baseURL,
    overrides: { ...overrides, 'POST /auth/login': (ctx) => ctx.raw(200, { success: true, data: { user } }, { 'Set-Cookie': sessionSetCookie(user) }) },
  });
  await page.goto('/online-child-psychologist/dr-meera');
  await option(page, 30).click();
  await page.getByRole('button', { name: '11:20 AM', exact: true }).click();
  await page.getByRole('button', { name: 'Book Individual Session (30 min)' }).click();
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  expect(asked(journey.api, '/clients/reserve-slot')).toEqual([]);
  await page.locator('input[type="email"]').fill('client@example.invalid');
  await page.getByPlaceholder('Password', { exact: true }).fill('made-up');
  await page.locator('form').filter({ has: page.getByPlaceholder('Password', { exact: true }) }).locator('button[type="submit"]').click();
  await paidFor(journey, CASES[1]);
});

for (const minutes of [15, 30]) {
  test(`Dr Nikhil's ${minutes} minutes can't be sold: the message and chat, and nothing is asked for`, async ({ page, baseURL }) => {
    const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, overrides });
    await page.goto('/online-child-psychologist/dr-nikhil');
    await expect(option(page, 15)).toContainText('₹700');
    await expect(option(page, 30)).toContainText('₹1300');
    await option(page, minutes).click();
    await page.getByRole('button', { name: '12:00 PM', exact: true }).click();
    await page.getByRole('button', { name: `Book Individual Session (${minutes} min)` }).click();
    await expect(page.getByText(PRICE_NOT_SET_MESSAGE)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', /wa\.me/);
    expect([...asked(api, '/clients/reserve-slot'), ...asked(api, '/payment/create-order'), ...await checkout.opened()]).toEqual([]);
  });
}

// 23:30 on 7 December in New York, when it is 10:00 on the 8th in India: the page's days are India's.
test.describe('a client in New York, on the evening before', () => {
  test.use({ timezoneId: 'America/New_York' });
  const calendar = (page) => page.locator('#calendar-section');
  const day = (page, n) => calendar(page).locator('div[title]').filter({ hasText: new RegExp(`^${n}$`) });

  test('today, another month and back, signing in: the time is booked for the day in India', async ({ page, baseURL }) => {
    const user = { ...USERS.client };
    const hydration = [];
    page.on('console', (m) => { if (/hydrat|did not match/i.test(m.text())) hydration.push(m.text()); });
    page.on('pageerror', (e) => { if (/hydrat|#418|#423|#425/i.test(e.message)) hydration.push(e.message); });
    const journey = await startJourney(page, {
      baseURL,
      overrides: { ...overrides, 'POST /auth/login': (ctx) => ctx.raw(200, { success: true, data: { user } }, { 'Set-Cookie': sessionSetCookie(user) }) },
    });
    await page.goto('/online-child-psychologist/dr-meera');
    expect(await page.evaluate(() => new Date().getDate())).toBe(7); // the browser's own day
    await expect(day(page, 8)).toHaveAttribute('title', 'Today - Available for booking');
    await expect(day(page, 7)).toHaveAttribute('title', 'Past date');

    const month = calendar(page).getByText(/^(December 2026|January 2027)$/);
    const arrows = month.locator('xpath=..').getByRole('button');
    await arrows.last().click();
    await expect(month).toHaveText('January 2027');
    await expect(day(page, 1)).toHaveAttribute('title', 'Click to check availability');
    await arrows.first().click();
    await expect(month).toHaveText('December 2026');
    await expect(day(page, 7)).toHaveAttribute('title', 'Past date');
    const months = journey.api.requests.filter((r) => r.path.endsWith('/range')).map((r) => `${r.query.startDate} ${r.query.endDate}`);
    expect([...new Set(months)]).toEqual(['2026-12-01 2026-12-31', '2027-01-01 2027-01-31']);

    await day(page, 8).click();
    await option(page, 30).click();
    await page.getByRole('button', { name: '11:20 AM', exact: true }).click();
    await page.getByRole('button', { name: 'Book Individual Session (30 min)' }).click();
    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.locator('input[type="email"]').fill('client@example.invalid');
    await page.getByPlaceholder('Password', { exact: true }).fill('made-up');
    await page.locator('form').filter({ has: page.getByPlaceholder('Password', { exact: true }) }).locator('button[type="submit"]').click();
    await paidFor(journey, CASES[1]); // 8 December, 11:20 in India
    expect(hydration).toEqual([]);
  });
});
