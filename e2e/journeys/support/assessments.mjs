// Walking a public assessment (story 5.1) as a person would, for the assessments' journey and
// for the check of what leaves the site (e2e/conversions). Made-up people only.
import { expect } from '@playwright/test';

/** Born on 5 May: a native date field asks for day or month first by the machine's language, and both are 05. */
export const PERSON = { name: 'Zubin Testperson', email: 'zubin.testperson@example.com', phone: '9000000001', dob: '1990-05-05', sex: 'Prefer not to say' };
export const ASSESSMENTS = {
  'big-five': { title: 'Big Five Personality Inventory (BFI-44)', count: 44, value: (i) => 1 + (i % 5), min: 1, done: 'The BFI-44 describes personality style' },
  'dass-21': { title: 'Depression Anxiety Stress Scales (DASS-21)', count: 21, value: (i) => i % 4, min: 0, done: 'The DASS-21 is a screening measure' },
  'kalyana-raman': { title: 'Kalyana Raman: Pre-Marital Readiness Assessment', count: 30, value: (i) => `Zebrafinch answer ${i + 1}`, done: 'A qualified psychologist will review your responses' },
};

export const button = (page, name) => page.getByRole('button', { name, exact: true });

export async function intro(page, slug) {
  if (slug === 'kalyana-raman') await page.getByText('Partner B', { exact: true }).click();
  await page.getByText('I have read and agree to the Informed Consent.').click();
  await page.getByLabel('Email ID').fill(PERSON.email);
  await button(page, 'Continue').click();
}
export async function details(page) {
  await page.getByLabel('Name', { exact: true }).fill(PERSON.name);
  await page.getByLabel('Mobile number').fill(PERSON.phone);
  await page.getByLabel('Date of birth').fill(PERSON.dob);
  await page.getByRole('button', { name: /Sex/ }).click();
  await page.getByRole('option', { name: PERSON.sex }).click();
  await button(page, 'Start assessment').click();
}
export async function questions(page, slug, { each } = {}) {
  const { count, value, min } = ASSESSMENTS[slug];
  for (let i = 0; i < count; i += 1) {
    await expect(page.getByRole('heading', { level: 2, name: `Question ${i + 1} of ${count}` })).toBeFocused();
    if (each) await each(i);
    if (min === undefined) {
      await page.getByLabel('Your answer').fill(value(i));
      await button(page, i < count - 1 ? 'Next' : 'Review my answers').click();
    } else {
      // A tap goes to the next question by itself; the last one waits for "Review my answers".
      // A question that has just come takes no tap for 0.4 s: a slow double tap is not two answers.
      if (i) await page.waitForTimeout(450);
      await page.locator('label').filter({ has: page.getByRole('radio') }).nth(value(i) - min).click();
      if (i === count - 1) await button(page, 'Review my answers').click();
    }
  }
}
export async function toReview(page, slug) {
  await page.goto(`/assessments/${slug}`);
  await intro(page, slug);
  await details(page);
  await questions(page, slug);
  await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeFocused();
}
