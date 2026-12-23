// Finishing a session (story 5.2), at 390 wide on the mock backend:
//   - the therapist's Complete Session window: a follow-up opens filled in from the last
//     session, a first one empty; what is required, a save that fails and one that works;
//     one client's answers never in another's form; an API without the pre-fill route;
//   - the admin's Mark complete: the same questions, none required, nothing pre-filled.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from '../support/mockBackend.mjs';
import {
  ANU, DEVAN, MEERA, MEERA_INTAKE, adminOverrides, bookedSessions, prefillOverrides,
} from '../support/mock/fixtures/sessionCompletion.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** The admin's What's new version, so its first-visit intro counts as seen (staff-therapist-form). */
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

const KEPT = 'The client record kept the Age Group it already had, not the one in the form.';
const completes = (api, s) => api.requests.filter((r) => r.method === 'POST' && r.path.endsWith(`/sessions/${s.id}/complete`));
const inView = async (page, locator) => {
  const box = await locator.boundingBox();
  const { width, height } = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
};
/** No answer in the browser's storage or in an address. */
const expectNotKept = async (page, api, text) => {
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href]));
  expect(kept).not.toContain(text);
  expect(JSON.stringify(api.requests.map((r) => [r.path, r.query]))).not.toContain(text);
};

test('the therapist’s form: filled in for a follow-up, empty for a first session, and safe when things fail', async ({ page, baseURL }) => {
  const overrides = {
    'GET /psychologists/sessions': bookedSessions(),
    ...prefillOverrides(),
    [`POST /psychologists/sessions/${DEVAN.id}/complete`]: { session: { ...DEVAN, status: 'completed' } },
  };
  const { api } = await startJourney(page, { baseURL, overrides });
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  await signIn(page, 'psychologist');
  await page.goto('/psychologist/sessions');

  const form = page.getByRole('dialog', { name: 'Complete Session' });
  const text = (name) => form.getByRole('textbox', { name });
  const complete = form.getByRole('button', { name: 'Complete Session' });
  const open = async (s) => {
    await page.getByRole('row', { name: new RegExp(s.client.first_name) }).getByRole('button', { name: 'Finish' }).click();
    await expect(form).toBeVisible();
  };

  await test.step('a follow-up opens filled in and says from when; this session’s own parts are empty', async () => {
    await open(MEERA);
    await expect(text(/Main Concern/)).toHaveValue(MEERA_INTAKE.condition);
    await expect(form.getByRole('status')).toContainText('from your last session on 1 Dec 2026');
    await expect(text(/Location/)).toHaveValue('Kochi');
    await expect(form.getByRole('button', { name: 'Follow up' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of [/Visible to Client/, /Message to other therapist/, /To Operation/, /Therapist Notes/]) await expect(text(name)).toHaveValue('');
    await inView(page, complete); // the long form scrolls, its buttons stay
  });

  await test.step('Complete with a required answer missing: focus goes there, nothing is sent', async () => {
    await complete.click();
    await expect(text(/To Operation/)).toBeFocused();
    await expect(text(/To Operation/)).toHaveAccessibleDescription(/Required/);
    await expect(text(/To Operation/)).toBeInViewport();
    expect(completes(api, MEERA)).toHaveLength(0);
  });

  await test.step('a save that fails says so and keeps everything; the next one sends the answers', async () => {
    await text(/Main Concern/).fill('Sleep is better, work stress');
    await text(/Location/).fill('Thrissur');
    await form.getByRole('combobox', { name: /Age Group/ }).selectOption('35-44');
    await text(/To Operation/).fill('Please book the next one');
    await page.mouse.click(5, 5); // beside the window: nothing typed is thrown away
    await expect(text(/To Operation/)).toHaveValue('Please book the next one');
    overrides[`POST /psychologists/sessions/${MEERA.id}/complete`] = (ctx) => ctx.raw(500, { success: false, message: 'Please try again.' });
    await complete.click();
    await expect(form.getByRole('alert')).toContainText('Everything you typed is still here.');
    await expect(text(/Main Concern/)).toHaveValue('Sleep is better, work stress');
    overrides[`POST /psychologists/sessions/${MEERA.id}/complete`] = { session: { ...MEERA, status: 'completed' }, details_kept: ['client_age_group'] };
    await complete.dblclick();
    await expect(form).toBeHidden();
    expect(completes(api, MEERA)).toHaveLength(2); // the failed one and one more
    const { body } = completes(api, MEERA)[1];
    expect(body).toMatchObject({
      ...MEERA_INTAKE, condition: 'Sleep is better, work stress', client_status: 'Follow up',
      client_sex: 'Female', client_age_group: '35-44', client_location: 'Thrissur', message_to_operations: 'Please book the next one',
    });
    expect(body.prefilled).toEqual({ client_sex: 'Female', client_age_group: '25-34', client_location: 'Kochi' });
    for (const absent of ['partner_sex', 'client_age', 'client_pronouns', 'summary_notes']) expect(body).not.toHaveProperty(absent);
  });

  await test.step('the page says that the session is completed, and which detail the record kept', async () => {
    const said = page.getByRole('status').filter({ hasText: KEPT });
    await expect(said).toContainText('Session finished successfully');
    await expect(said).not.toContainText(/35-44|25-34|Thrissur/);
  });

  await test.step('the next client’s form has none of it, also when the last answer comes late', async () => {
    let answerMeera;
    const late = new Promise((resolve) => { answerMeera = resolve; });
    await page.route(`**/sessions/${MEERA.id}/completion-prefill`, async (route) => { await late; await route.fallback(); });
    await open(MEERA);
    await form.getByRole('button', { name: 'Go Back' }).click();
    await open(DEVAN);
    const answered = page.waitForResponse((r) => r.url().includes(`${MEERA.id}/completion-prefill`));
    answerMeera();
    await answered;
    await expect(form.getByRole('status')).toBeEmpty();
    for (const name of [/Main Concern/, /Location/, /Opening Statement/]) await expect(text(name)).toHaveValue('');
    await form.getByRole('button', { name: 'Go Back' }).click();
  });

  await test.step('a couple is asked for both people', async () => {
    await open(ANU);
    await expect(form.getByRole('group', { name: 'Person 2' }).getByRole('textbox', { name: /Location/ })).toBeVisible();
    await form.getByRole('button', { name: 'Go Back' }).click();
  });

  await test.step('an API without the pre-fill route: it says nothing was filled in, and the session can be completed', async () => {
    Object.assign(overrides, prefillOverrides((_, ctx) => ctx.raw(404, { success: false, message: 'Not found' })));
    await open(DEVAN);
    await expect(form.getByRole('status')).toContainText('nothing was filled in');
    await form.getByRole('combobox', { name: /Age Group/ }).selectOption('35-44');
    await form.getByRole('combobox', { name: /Gender/ }).selectOption('Male');
    await form.getByRole('combobox', { name: /How long/ }).selectOption('1+ year');
    await form.getByRole('combobox', { name: /How aware/ }).selectOption('Very aware');
    await form.getByRole('combobox', { name: /tried therapy/ }).selectOption('Yes');
    for (const name of [/Location/, /Main Concern/, /What made them/, /common thought/, /Opening Statement/, /To Operation/]) await text(name).fill('Answer');
    await complete.click();
    await expect(form).toBeHidden();
    const { body } = completes(api, DEVAN)[0];
    expect(body).toMatchObject({ client_age_group: '35-44', concern_duration: '1+ year' });
    expect(body).not.toHaveProperty('client_status');
    expect(body).not.toHaveProperty('prefilled');
    await expect(page.getByRole('status').filter({ hasText: 'Session finished successfully' })).not.toContainText('The client record');
  });

  for (const answer of ['work stress', 'Kochi', 'Thrissur']) await expectNotKept(page, api, answer);
  expect(logs.join('\n')).not.toMatch(/work stress|Kochi|Thrissur|Trouble sleeping/);
  expect(unexpectedMisses(api)).toEqual([]);
});

test('the admin’s form: the same questions, none required', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, overrides: adminOverrides() });
  await signIn(page, 'admin');
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);

  const form = page.getByRole('dialog', { name: 'Mark complete' });
  const save = form.getByRole('button', { name: 'Complete session' });
  const open = async (s) => {
    await page.goto(`/admin/bookings?booking=${s.id}`);
    await page.getByRole('dialog', { name: new RegExp(s.client.first_name) }).getByRole('button', { name: 'Mark complete' }).click();
    await expect(form).toBeVisible();
  };

  await test.step('answers go without the empty ones', async () => {
    await open(MEERA);
    await expect(form.getByRole('textbox', { name: /Main Concern/ })).toHaveValue('');
    await inView(page, save);
    await form.getByRole('textbox', { name: /Main Concern/ }).fill('Trouble sleeping');
    await form.getByRole('button', { name: /Gender/ }).click();
    await page.getByRole('option', { name: 'Female' }).click();
    await save.click();
    await expect(form).toBeHidden();
    const { body } = completes(api, MEERA)[0];
    expect(body).toEqual({ completion_date: '2026-12-08', condition: 'Trouble sleeping', client_sex: 'Female' });
  });

  await test.step('a couple is asked for both people, and none is required', async () => {
    await open(ANU);
    await form.getByRole('group', { name: 'Person 2' }).getByRole('textbox', { name: 'Location' }).fill('Thrissur');
    await save.click();
    await expect(form).toBeHidden();
    expect(completes(api, ANU)[0].body).toMatchObject({ partner_location: 'Thrissur' });
    expect(completes(api, ANU)[0].body).not.toHaveProperty('client_location');
  });

  expect(api.requests.some((r) => r.path.endsWith('/completion-prefill'))).toBe(false); // the therapist's only
  expect(unexpectedMisses(api)).toEqual([]);
});
