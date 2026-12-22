// Story 5.1: the three public assessments, /assessments/big-five, /dass-21 and /kalyana-raman.
// Each one from start to result at 390 and 1280 (DASS-21 with the keyboard only), an axe scan
// of every step, what is sent, what each refusal leaves on the page, and that no answer or
// detail goes anywhere but koott-b. Made-up people only.
//
//   SHOTS=/some/folder npx playwright test -c playwright.journeys.config.mjs assessments
//   also saves a picture of every step there, for a review by eye (no baselines).

import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { ALREADY_SUBMITTED, NOT_SAVED, RATE_LIMITED, RECEIVED, TOO_LARGE } from '../support/mock/fixtures/assessmentReports.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const PERSON = { name: 'Zubin Testperson', email: 'zubin.testperson@example.com', phone: '9000000001', dob: '1990-05-03', sex: 'Prefer not to say' };
const ASSESSMENTS = {
  'big-five': { title: 'Big Five Personality Inventory (BFI-44)', count: 44, value: (i) => 1 + (i % 5), min: 1, done: 'The BFI-44 describes personality style' },
  'dass-21': { title: 'Depression Anxiety Stress Scales (DASS-21)', count: 21, value: (i) => i % 4, min: 0, done: 'The DASS-21 is a screening measure' },
  'kalyana-raman': { title: 'Kalyana Raman: Pre-Marital Readiness Assessment', count: 30, value: (i) => `Zebrafinch answer ${i + 1}`, done: 'A qualified psychologist will review your responses' },
};
const WIDTHS = [[390, 844], [1280, 900]];

const flow = (page) => page.locator('[data-k-skin="dec12"]').filter({ has: page.locator('form, h2') }).first();
const button = (page, name) => page.getByRole('button', { name, exact: true });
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

async function intro(page, slug) {
  if (slug === 'kalyana-raman') await page.getByText('Partner B', { exact: true }).click();
  await page.getByText('I have read and agree to the Informed Consent.').click();
  await page.getByLabel('Email ID').fill(PERSON.email);
  await button(page, 'Continue').click();
}
async function details(page) {
  await page.getByLabel('Name', { exact: true }).fill(PERSON.name);
  await page.getByLabel('Mobile number').fill(PERSON.phone);
  await page.getByLabel('Date of birth').fill(PERSON.dob);
  await page.getByRole('button', { name: /Sex/ }).click();
  await page.getByRole('option', { name: PERSON.sex }).click();
  await button(page, 'Start assessment').click();
}
async function questions(page, slug, { each } = {}) {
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
async function toReview(page, slug) {
  await page.goto(`/assessments/${slug}`);
  await intro(page, slug);
  await details(page);
  await questions(page, slug);
  await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeFocused();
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
    await page.keyboard.type('03051990');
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

test('each refusal keeps the answers and says what happened; the same key until a 409', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await toReview(page, 'dass-21');
  const keys = () => sent(api).map((r) => r.body.request_key);
  const submitWith = async (name, words) => {
    api.state.switches[name] = true;
    await button(page, 'Submit').click();
    await expect(page.getByRole('alert').filter({ hasText: words })).toBeVisible();
    await expect(page.getByRole('listitem').getByRole('button')).toHaveCount(21);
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

test('no answer or detail reaches the console, the address, storage, analytics or another host', async ({ page, baseURL }) => {
  const logged = [];
  const requests = [];
  const addresses = [];
  page.on('console', (m) => logged.push(m.text()));
  page.on('request', (r) => requests.push({ url: r.url(), body: r.postData() ?? '' }));
  page.on('framenavigated', (f) => addresses.push(f.url()));
  const { api } = await startJourney(page, { baseURL });
  // Everything accepted: the most the site's own analytics ever records.
  await page.addInitScript((at) => localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: true, version: 'v1', at })), FIXED_NOW_MS);
  await toReview(page, 'kalyana-raman');
  api.state.switches.assessmentServerError = true;
  await button(page, 'Submit').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Something went wrong' })).toBeVisible();
  api.state.switches.assessmentServerError = false;
  await button(page, 'Submit').click();
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  await page.goto('/jobs'); // leaving sends what the analytics still holds

  const own = (r) => r.url.includes('/api/assessment-reports/');
  expect(requests.filter(own).length).toBeGreaterThanOrEqual(2);
  expect(api.requests.some((r) => r.path === '/analytics/events')).toBe(true);
  const elsewhere = JSON.stringify([logged, addresses, stored, requests.filter((r) => !own(r)), api.requests.filter((r) => !r.path.startsWith('/assessment-reports/')).map((r) => [r.path, r.query, r.body])]);
  for (const secret of ['Zebrafinch', PERSON.name, PERSON.email, PERSON.phone, PERSON.dob, 'Partner B']) expect(elsewhere).not.toContain(secret);
});

test('the three pages stay out of search, the sitemap and the menus; the CMS pages still answer', async ({ page, baseURL, request }) => {
  await startJourney(page, { baseURL });
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [slug, { title }] of Object.entries(ASSESSMENTS)) {
    const html = await (await request.get(`/assessments/${slug}`)).text();
    expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    expect(html).toContain(`<title>${title} | Koott</title>`);
    expect(html).not.toMatch(/href="\/assessments\/(big-five|dass-21|kalyana-raman)"/);
    expect(sitemap).not.toContain(`/assessments/${slug}`);
  }
  for (const address of ['/assessments', '/assessments/adhd-assessment']) {
    expect((await page.goto(address)).status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.locator('a[href^="/assessments/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h) => /big-five|dass-21|kalyana-raman/.test(h)))).toEqual([]);
  }
});
