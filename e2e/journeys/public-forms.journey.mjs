// Story 12.2 (koott-f half, requirement 4): the public forms' relays. /get-in-touch posts to
// /api/contact and today's event page posts to /api/events/workshop-register; each Next
// route calls koott-b (here the HTTP mock, which the Next server reaches directly) with
// `x-koott-relay` (the journeys' test secret) and the X-Forwarded-For the visitor's request
// arrived with, so koott-b's limits count the visitor. When koott-b refuses (429, or the
// lead is not saved) the form shows koott-b's line and keeps what was typed.
//
// The refusals are switches on the shared HTTP mock (PUT /__switch), so these run one at a
// time and turn them off again. What the Next server sent is read from GET /__requests.
// No axe scan here: the pages and their states are as before (axe unchanged).

import { expect, test } from '@playwright/test';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_CONTACT_RELAY_SECRET } from '../support/mock/env.mjs';
import { WORKSHOP_EVENT_SLUG } from '../support/mock/fixtures/events.mjs';
import { RATE_LIMITED_MESSAGE } from '../support/mock/fixtures/publicForms.mjs';
import { startJourney } from './support/journey.mjs';

test.describe.configure({ mode: 'serial' });

/** The visitor's address as the hosting proxy would send it (a documentation address). */
const VISITOR_XFF = '203.0.113.7';

async function setSwitches(request, switches) {
  const res = await request.put(`${MOCK_ORIGIN}/__switch`, { data: switches });
  expect(res.ok()).toBe(true);
}

const OFF = { leadsRateLimited: false, leadsDown: false, workshopRateLimited: false };

/** The calls the Next server made to one koott-b path whose body holds this email. */
async function relayed(request, path, email) {
  const res = await request.get(`${MOCK_ORIGIN}/__requests?path=${encodeURIComponent(path)}`);
  expect(res.ok()).toBe(true);
  return (await res.json()).filter((r) => r.body?.email === email);
}

/** The relay headers koott-b must see: the test secret and the visitor's X-Forwarded-For first. */
function expectRelayHeaders(call) {
  expect(call.headers['x-koott-relay']).toBe(E2E_CONTACT_RELAY_SECRET);
  expect(call.headers['x-forwarded-for']?.split(',')[0].trim()).toBe(VISITOR_XFF);
  expect(call.headers['x-client-ip']).toBeUndefined();
}

test.beforeEach(async ({ page, request }) => {
  await setSwitches(request, OFF);
  await page.setExtraHTTPHeaders({ 'X-Forwarded-For': VISITOR_XFF });
});
test.afterEach(async ({ request }) => {
  await setSwitches(request, OFF);
});

// ---- /get-in-touch → /api/contact → koott-b /leads/inbound ---------------------------

async function fillContact(page, { email }) {
  await page.goto('/get-in-touch');
  await page.locator('#c-name').fill('Journey Visitor');
  await page.locator('#c-phone').fill('9000000001');
  await page.locator('#c-email').fill(email);
  await page.locator('#c-reason').click();
  await page.getByRole('option', { name: 'General enquiry' }).click();
  await page.locator('#c-msg').fill('A test enquiry from the journeys.');
}

async function expectContactKept(page, email) {
  await expect(page.locator('#c-name')).toHaveValue('Journey Visitor');
  await expect(page.locator('#c-phone')).toHaveValue('9000000001');
  await expect(page.locator('#c-reason')).toContainText('General enquiry');
  await expect(page.locator('#c-email')).toHaveValue(email);
  await expect(page.locator('#c-msg')).toHaveValue('A test enquiry from the journeys.');
}

test('contact: the enquiry reaches koott-b with the relay headers; the visitor is thanked', async ({ page, baseURL, request }) => {
  const { api } = await startJourney(page, { baseURL });
  const email = 'contact-ok@e2e.test';
  await fillContact(page, { email });
  await page.getByRole('button', { name: 'Send message' }).click();
  // Story 6.1: the thanks line and "Chat with us" replace the form.
  await expect(page.getByRole('status').filter({ hasText: 'Thanks — we’ll get back to you shortly.' })).toBeVisible();
  // exact: the floating WhatsApp button is "Chat with us on WhatsApp" (the frame's, on every page).
  await expect(page.getByRole('link', { name: 'Chat with us', exact: true })).toHaveAttribute('href', 'https://wa.me/918606040400');
  await expect(page.locator('#c-name')).toHaveCount(0);

  const calls = await relayed(request, '/leads/inbound', email);
  expect(calls).toHaveLength(1);
  expectRelayHeaders(calls[0]);
  expect(calls[0].body).toMatchObject({
    name: 'Journey Visitor', email, phone: '9000000001', topic: 'General enquiry', message: 'A test enquiry from the journeys.',
  });
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('contact: koott-b does not save the lead → "We couldn’t send that just now.", typed text kept', async ({ page, baseURL, request }) => {
  await startJourney(page, { baseURL });
  await setSwitches(request, { leadsDown: true });
  const email = 'contact-down@e2e.test';
  await fillContact(page, { email });
  await page.getByRole('button', { name: 'Send message' }).click();
  // Story 6.1: the route's line with today's care@koott.in, in the block above the button.
  await expect(page.getByRole('alert').filter({ hasText: 'We couldn’t send that just now. Please email care@koott.in.' })).toBeVisible();
  await expectContactKept(page, email);
  expect(await relayed(request, '/leads/inbound', email)).toHaveLength(1);
});

test('contact: koott-b answers 429 → its line, typed text kept', async ({ page, baseURL, request }) => {
  await startJourney(page, { baseURL });
  await setSwitches(request, { leadsRateLimited: true });
  const email = 'contact-429@e2e.test';
  await fillContact(page, { email });
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert').filter({ hasText: RATE_LIMITED_MESSAGE })).toBeVisible();
  await expectContactKept(page, email);
  const calls = await relayed(request, '/leads/inbound', email);
  expect(calls).toHaveLength(1);
  expectRelayHeaders(calls[0]);
});

// ---- the event page → /api/events/workshop-register → koott-b -------------------------

async function register(page, { email }) {
  await page.goto(`/events/${WORKSHOP_EVENT_SLUG}`);
  await page.getByRole('button', { name: 'Register', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('#modal-fullName').fill('Journey Parent');
  await dialog.locator('#modal-email').fill(email);
  await dialog.locator('#modal-phone').fill('9000000002');
  await dialog.getByRole('button', { name: 'Submit registration' }).click();
  return dialog;
}

test('workshop: the registration reaches koott-b with the relay headers; the success view shows', async ({ page, baseURL, request }) => {
  const { api } = await startJourney(page, { baseURL });
  const email = 'workshop-ok@e2e.test';
  const dialog = await register(page, { email });
  await expect(dialog.locator('#register-success-title')).toBeVisible();

  const calls = await relayed(request, '/events/workshop-register', email);
  expect(calls).toHaveLength(1);
  expectRelayHeaders(calls[0]);
  expect(calls[0].body).toEqual({
    fullName: 'Journey Parent', email, countryCode: '+91', phone: '9000000002', eventSlug: WORKSHOP_EVENT_SLUG,
  });
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('workshop: koott-b answers 429 → its line in the form, typed text kept', async ({ page, baseURL, request }) => {
  await startJourney(page, { baseURL });
  await setSwitches(request, { workshopRateLimited: true });
  const email = 'workshop-429@e2e.test';
  const dialog = await register(page, { email });
  await expect(dialog.getByRole('alert').filter({ hasText: RATE_LIMITED_MESSAGE })).toBeVisible();
  await expect(dialog.locator('#modal-email')).toHaveValue(email);
  await expect(dialog.locator('#register-success-title')).toHaveCount(0);
  const calls = await relayed(request, '/events/workshop-register', email);
  expect(calls).toHaveLength(1);
  expectRelayHeaders(calls[0]);
});
