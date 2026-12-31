// The booking steps every journey walks (31 Dec design): the kind, a time, a plan, then
// Review; and what follows Pay. A tap on a kind, a time or a plan moves on by itself.
//
//   await page.goto(`/book/${THERAPIST_SLUG}`);
//   await pickKind(page);                 // "What kind of session?" → Individual
//   await pickTime(page, '3:00 PM');      // "Pick a time", today
//   await pickPlan(page, 'single');       // "Choose a plan"
//   await expectReview(page, { plan: 'single', when: 'Today, 3:00 PM' });
//   await expectTicket(page);              // after Pay

import { expect } from '@playwright/test';

/** The plans of the fixture therapist (Meera) and the other kinds, as the plan step and Review name them. */
export const PLANS = {
  single: { button: /^Single session\b.*₹1,500/, part: /^Plan: Single session, 50 minutes\. Change$/ },
  six: { button: /^6 sessions\b.*₹8,100/, part: /^Plan: 6 sessions(, Use by \d{1,2} \w{3,4} \d{4})?\. Change$/ },
};

/** "What kind of session?": the kind's button carries its line too ("Individual", "Just you"). */
export async function pickKind(page, kind = 'Individual') {
  await expect(page.getByRole('heading', { name: 'What kind of session?' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${kind}\\b`) }).click();
}

/** The free start times of the day shown. */
export const freeTimes = (scope) => scope.getByRole('group', { name: 'Free start times' });

/** "Pick a time": a tap on a time moves on. `day` is an IST day ("2026-12-11"); today is chosen already. */
export async function pickTime(page, time = '3:00 PM', { day } = {}) {
  await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
  if (day) await page.locator(`[data-day="${day}"]`).click();
  await freeTimes(page).getByRole('button', { name: time, exact: true }).click();
}

/** "Choose a plan": a tap moves on (to Review signed in, to the number's sheet signed out). */
export async function pickPlan(page, plan = 'single') {
  await expect(page.getByRole('heading', { name: 'Choose a plan' })).toBeVisible();
  await page.getByRole('button', { name: typeof plan === 'string' ? PLANS[plan].button : plan }).click();
}

/** One of Review's four parts, by its label: "When", "Session", "Meet on" (or "Where"), "Plan". */
export const reviewPart = (page, label) => page.getByRole('button', { name: new RegExp(`^${label}: .*\\. Change$`) });

/** Review and pay, holding what was chosen. */
export async function expectReview(page, { plan = 'single', when = 'Today, 3:00 PM', kind = 'Individual, Just you', pay } = {}) {
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
  await expect(page.getByRole('button', { name: `When: ${when}, IST, 50 minutes. Change` })).toBeVisible();
  await expect(page.getByRole('button', { name: `Session: ${kind}. Change` })).toBeVisible();
  await expect(page.getByRole('button', { name: PLANS[plan].part })).toBeVisible();
  if (pay) await expect(page.getByRole('button', { name: pay, exact: true })).toBeVisible();
}

/** The Booked moment, then the ticket that stays: its heading has the focus. */
export async function expectTicket(page) {
  const booked = page.locator('[data-booking-state="booked"]');
  await expect(booked).toBeVisible();
  await expect(page.getByRole('heading', { name: 'You’re booked' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'You’re booked' })).toBeFocused();
  return booked;
}

/** Signed out: the number, then the code, in the sheet over the plan step. */
export async function giveNumber(page, { phone, code = '123456', scan = async () => {} }) {
  const ask = page.getByRole('dialog', { name: 'Where should we send your link?' });
  await expect(ask).toBeVisible();
  await scan(page, 'Booking · number');
  await ask.getByRole('textbox', { name: /WhatsApp number/ }).fill(phone);
  await ask.getByRole('button', { name: 'Send code' }).click();
  const sheet = page.getByRole('dialog', { name: 'Enter the code' });
  await expect(sheet).toBeVisible();
  await scan(page, 'Booking · code');
  await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(code);
}
