// Story 5.1: the three public assessments, /assessments/big-five, /dass-21 and /kalyana-raman.
// Each one from start to result at 390 and 1280 (DASS-21 with the keyboard only), an axe scan
// of every step, what is sent, and what each refusal leaves on the page. Made-up people only.
// That nothing goes anywhere but koott-b, and that the pages stay out of search, need a build
// with PostHog and indexing on: e2e/conversions/assessments-private.conversions.mjs.
//
//   SHOTS=/some/folder npx playwright test -c playwright.journeys.config.mjs assessments
//   also saves a picture of every step there, for a review by eye (no baselines).

import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { ALREADY_SUBMITTED, NOT_SAVED, RATE_LIMITED, RECEIVED, TOO_LARGE } from '../support/mock/fixtures/assessmentReports.mjs';
import { ASSESSMENTS, PERSON, button, details, intro, questions, toReview } from './support/assessments.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const WIDTHS = [[390, 844], [1280, 900]];

const flow = (page) => page.locator('[data-k-skin="dec12"]').filter({ has: page.locator('form, h2') }).first();
const sent = (api) => api.requests.filter((r) => r.path.startsWith('/assessment-reports/'));

/** One step as the person gets it: its heading has the focus, axe finds nothing, nothing is wider than the screen, every control is at least 44 tall. */
async function look(page, name, { heading, scope } = {}) {
  if (heading) await expect(page.getByRole('heading', { level: 2, name: heading })).toBeFocused();
  const { violations } = await scanScreen(page, name);
  expect.soft(violations.filter((v) => !v.exception), `axe on ${name}`).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name}: sideways scroll`).toBeLessThanOrEqual(0);
  const small = await (scope ?? flow(page)).evaluate((root) => [...root.querySelectorAll('button, textarea, input:not([type=radio]):not([type=checkbox]), label:has(input)')]
    .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[aria-hidden="true"]'))
    .map((el) => ({ what: (el.getAttribute('aria-label') || el.textContent || el.type).slice(0, 40), h: Math.round(el.getBoundingClientRect().height) }))
    .filter(({ h }) => h > 1 && h < 44));
  if (!scope) expect.soft(small, `${name}: targets under 44 px`).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name.replace(/[^\w.-]+/g, '-')}.png`), fullPage: !scope });
}

/**
 * react-aria's live region announces the busy Submit a moment after the send, with an empty
 * role="img" that it takes away again after a few seconds (events.journey says more): the
 * scan is of the page, so it waits for that to have come and gone.
 */
async function announced(page) {
  const busyNode = page.locator('[data-live-announcer] [role="img"]');
  await busyNode.first().waitFor({ state: 'attached', timeout: 3_000 }).catch(() => {});
  await expect(busyNode).toHaveCount(0);
}

function expectBody(call, slug) {
  const { count, value, min } = ASSESSMENTS[slug];
  const { request_key: key, consent, answers, ...rest } = call.body;
  expect(key).toMatch(/^[0-9a-f-]{32,36}$/);
  expect(consent).toEqual({ agreed: true, agreedAt: expect.stringMatching(/^2026-12-08T.*Z$/) });
  expect(rest).toEqual({ ...PERSON, ...(slug === 'kalyana-raman' ? { partner: 'B' } : {}) });
  const all = Array.from({ length: count }, (_, i) => value(i));
  if (min === undefined) expect(answers).toEqual(Array.from({ length: 10 }, (_, a) => all.slice(a * 3, a * 3 + 3)));
  else expect(answers).toEqual(Object.fromEntries(all.map((v, i) => [String(i + 1), v])));
  expect(call.headers.cookie).toBeUndefined();
}

for (const [width, height] of WIDTHS) {
  for (const slug of ['big-five', 'kalyana-raman']) {
    test(`${slug} at ${width}: consent, details, questions, review, result`, async ({ page, baseURL }) => {
      const { count, title, value, done } = ASSESSMENTS[slug];
      const { api } = await startJourney(page, { baseURL });
      await page.setViewportSize({ width, height });
      await page.goto(`/assessments/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      const at = (name) => `${slug}-${width}-${name}`;
      await look(page, at('1-before-you-begin')); // a page that has just opened leaves the focus where it is

      await button(page, 'Read the Informed Consent').click();
      const consent = page.getByRole('dialog');
      await expect(consent).toBeVisible();
      await look(page, at('2-consent'), { scope: consent });
      await page.keyboard.press('Escape');
      await expect(button(page, 'Read the Informed Consent')).toBeFocused();

      await button(page, 'Continue').click();
      await look(page, at('3-before-you-begin-errors'));
      await intro(page, slug);
      await look(page, at('4-details'), { heading: 'Your details' });
      await button(page, 'Start assessment').click();
      await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
      await look(page, at('5-details-errors'));
      await details(page);
      await questions(page, slug, {
        each: async (i) => {
          if (i === 0) {
            await look(page, at('6-question'), { heading: `Question 1 of ${count}` });
            // Marked aria-disabled until there is an answer, but a press says what is missing.
            await button(page, 'Next').click({ force: true });
            await expect(page.getByText('Please answer this question.')).toBeVisible();
            await look(page, at('7-question-error'));
          }
          if (i === 1) {
            // Going back keeps the answer.
            await button(page, 'Previous').click();
            if (slug === 'kalyana-raman') await expect(page.getByLabel('Your answer')).toHaveValue(value(0));
            else await expect(page.getByRole('radio').nth(0)).toBeChecked();
            await button(page, 'Next').click();
          }
        },
      });
      await look(page, at('8-review'), { heading: 'Review your answers' });

      // Jump to a question and come back.
      await page.getByRole('listitem').getByRole('button').nth(4).click();
      await expect(page.getByRole('heading', { level: 2, name: `Question 5 of ${count}` })).toBeFocused();
      await look(page, at('9-changing-an-answer'));
      await button(page, 'Review my answers').click();

      await button(page, 'Submit').click();
      await expect(page.getByRole('heading', { level: 2, name: 'Thank you' })).toBeFocused();
      await announced(page);
      await look(page, at('10-result'));
      await expect(page.getByText(RECEIVED)).toBeVisible();
      await expect(page.getByText(done)).toBeVisible();
      expect(sent(api)).toHaveLength(1);
      expectBody(sent(api)[0], slug);
      expect(unexpectedMisses(api)).toEqual([]);
      expect(api.cspViolations).toEqual([]);
    });
  }

  test(`dass-21 at ${width}: start to result with the keyboard only`, async ({ page, baseURL }) => {
    const { api } = await startJourney(page, { baseURL });
    await page.setViewportSize({ width, height });
    const at = (name) => `dass-21-${width}-${name}`;
    const key = (...names) => names.reduce((p, k) => p.then(() => page.keyboard.press(k)), Promise.resolve());
    /** Tab until `target` has the focus (from the header on, when the page has just opened). */
    const tabTo = async (target) => {
      for (let i = 0; i < 30; i += 1) {
        if (await target.evaluate((el) => el === document.activeElement)) return;
        await key('Tab');
      }
      throw new Error(`Tab never reached ${target}`);
    };
    await page.goto('/assessments/dass-21');
    await look(page, at('1-before-you-begin')); // a page that has just opened leaves the focus where it is
    await tabTo(page.getByRole('checkbox'));
    await key('Space');
    await tabTo(button(page, 'Read the Informed Consent'));
    await key('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await look(page, at('2-consent'), { scope: page.getByRole('dialog') });
    await tabTo(page.getByRole('region', { name: 'Informed Consent' }).or(page.getByRole('dialog').getByRole('region')).first());
    await key('End');
    await key('Escape');
    await expect(button(page, 'Read the Informed Consent')).toBeFocused();
    await key('Tab', 'Enter'); // the email is still empty
    await expect(page.getByLabel('Email ID')).toBeFocused();
    await look(page, at('3-before-you-begin-errors'));
    await page.keyboard.type(PERSON.email);
    await key('Enter');
    await look(page, at('4-details'), { heading: 'Your details' });
    await tabTo(page.getByLabel('Name', { exact: true }));
    await page.keyboard.type(PERSON.name);
    await key('Enter');
    await expect(page.getByLabel('Mobile number')).toBeFocused();
    await look(page, at('5-details-errors'));
    await page.keyboard.type(PERSON.phone);
    await key('Tab');
    await page.keyboard.type('05051990'); // the same day first or month first (PERSON)
    await expect(page.getByLabel('Date of birth')).toHaveValue(PERSON.dob);
    await tabTo(page.getByRole('button', { name: /Sex/ }));
    await key('Enter');
    await expect(page.getByRole('option', { name: 'Female' })).toBeVisible();
    await page.keyboard.type('Pre');
    await expect(page.getByRole('option', { name: PERSON.sex })).toBeFocused();
    await key('Enter');
    await expect(page.getByRole('button', { name: /Sex/ })).toContainText(PERSON.sex);
    await tabTo(button(page, 'Start assessment'));
    await key('Enter');

    for (let i = 0; i < 21; i += 1) {
      await expect(page.getByRole('heading', { level: 2, name: `Question ${i + 1} of 21` })).toBeFocused();
      if (i === 0) {
        await look(page, at('6-question'), { heading: 'Question 1 of 21' });
        await tabTo(button(page, 'Next'));
        await key('Enter');
        await expect(page.getByRole('radio').first()).toBeFocused();
        await expect(page.getByRole('radiogroup')).toHaveAccessibleDescription(/Please answer this question/);
        await look(page, at('7-question-error'));
      }
      await tabTo(page.getByRole('radio').first());
      await key('Space');
      for (let n = 0; n < i % 4; n += 1) await key('ArrowDown');
      await expect(page.getByRole('radio').nth(i % 4)).toBeChecked();
      await tabTo(button(page, i < 20 ? 'Next' : 'Review my answers'));
      await key('Enter');
    }
    await look(page, at('8-review'), { heading: 'Review your answers' });
    await key('Tab', 'Enter');
    await expect(page.getByRole('heading', { level: 2, name: 'Question 1 of 21' })).toBeFocused();
    await look(page, at('9-changing-an-answer'));
    await tabTo(button(page, 'Review my answers'));
    await key('Enter');
    await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeFocused();
    for (let i = 0; i < 23; i += 1) await key('Tab');
    await expect(button(page, 'Submit')).toBeFocused();
    await key('Enter');
    await expect(page.getByRole('heading', { level: 2, name: 'Thank you' })).toBeFocused();
    await announced(page);
    await look(page, at('10-result'));
    expect(sent(api)).toHaveLength(1);
    expectBody(sent(api)[0], 'dass-21');
  });
}

test('a slow double tap answers one question, not two', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  await page.goto('/assessments/dass-21');
  await intro(page, 'dass-21');
  await details(page);
  await expect(page.getByRole('heading', { level: 2, name: 'Question 1 of 21' })).toBeFocused();
  const box = await page.locator('label').filter({ has: page.getByRole('radio') }).nth(2).boundingBox();
  const at = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(...at);
  await page.waitForTimeout(220);
  await page.mouse.click(...at);
  await page.waitForTimeout(800);
  await expect(page.getByRole('heading', { level: 2, name: 'Question 2 of 21' })).toBeVisible();
  await expect(page.getByText('1 of 21 answered')).toBeVisible();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
});

test('leaving with something filled in: the browser asks; staying keeps it, and nothing is asked before', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  const asked = [];
  let leave = false;
  page.on('dialog', (d) => { asked.push(d.type()); return leave ? d.accept() : d.dismiss(); });
  const link = page.locator('footer a[href^="/"]').first();
  await page.goto('/assessments/dass-21');
  await expect(page.getByRole('heading', { name: 'Before you begin' })).toBeVisible();
  await link.click();
  await expect(page).not.toHaveURL(/dass-21/);
  expect(asked).toEqual([]);

  await page.goto('/assessments/dass-21');
  await page.getByLabel(/Email ID/).fill('test.person@example.com');
  await link.click(); // a link of this site, which the router would open without a word
  await expect.poll(() => asked).toEqual(['beforeunload']);
  await page.evaluate(() => { setTimeout(() => window.location.reload()); });
  await expect.poll(() => asked).toEqual(['beforeunload', 'beforeunload']);
  await expect(page).toHaveURL(/dass-21/);
  await expect(page.getByLabel(/Email ID/)).toHaveValue('test.person@example.com');

  leave = true;
  await link.click();
  await expect(page).not.toHaveURL(/dass-21/);
  expect(asked).toHaveLength(3);
});

test('each refusal keeps the answers and says what happened; the same key until a 409', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await toReview(page, 'dass-21');
  const keys = () => sent(api).map((r) => r.body.request_key);
  const submitWith = async (name, words) => {
    api.state.switches[name] = true;
    await button(page, 'Submit').click();
    await expect(page.getByRole('alert').filter({ hasText: words })).toBeVisible();
    await expect(page.getByRole('main').getByRole('listitem').getByRole('button')).toHaveCount(21); // the footer has one too
    await expect(page.getByText('Not answered')).toHaveCount(0);
    api.state.switches[name] = false;
  };
  // The same form again is one set of responses; a changed one has a new key and is another.
  const unclear = 'If you send them again as they are, we will not receive them twice. If you change something first, we may receive both versions.';
  await submitWith('assessmentRateLimited', RATE_LIMITED);
  await submitWith('assessmentServerError', 'Something went wrong');
  await submitWith('assessmentNotSaved', NOT_SAVED);
  await submitWith('assessmentLostConnection', unclear);
  await announced(page);
  await look(page, 'dass-21-390-11-submit-failed');
  await submitWith('assessmentNotJson', unclear);
  await submitWith('assessmentTooLarge', TOO_LARGE);
  await submitWith('assessmentAlreadySubmitted', ALREADY_SUBMITTED);
  expect(new Set(keys()).size).toBe(1);
  await button(page, 'Submit').click();
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeFocused();
  expect(keys()).toHaveLength(8);
  expect(new Set(keys()).size).toBe(2);
});

test('a written answer that is too long says so before anything is sent', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/assessments/kalyana-raman');
  await intro(page, 'kalyana-raman');
  await details(page);
  const box = page.getByLabel('Your answer');
  await expect(page.getByText('Up to 5,000 characters, on up to 100 lines.')).toBeVisible();
  await box.fill('x'.repeat(5001));
  await expect(box).toHaveAccessibleDescription(/Please shorten this answer to 5000 characters\./);
  await look(page, 'kalyana-raman-390-11-answer-too-long');
  await button(page, 'Next').click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('x'.repeat(5001));
  await box.fill('x'.repeat(5000));
  await button(page, 'Next').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Question 2 of 30' })).toBeFocused();
  expect(sent(api)).toEqual([]);
});
