// Finishing a session (story 5.2), at 390 wide on the mock backend:
//   - the therapist's Complete Session window: a follow-up opens filled in from the last
//     session, a first one empty; what is required, a save that fails and one that works;
//     one client's answers never in another's form; an API without the pre-fill route;
//     a session that was undone opens with its own texts, and closing asks first;
//   - the admin's Mark complete: the same questions, none required, filled in from the
//     session's record; only what was changed is sent.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { signIn } from '../support/mockBackend.mjs';
import {
  ANU, DEVAN, MEERA, MEERA_INTAKE, NILA, NILA_OWN, adminOverrides, adminRecord, bookedSessions, prefillOverrides,
} from '../support/mock/fixtures/sessionCompletion.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** The admin's What's new version, so its first-visit intro counts as seen (staff-therapist-form). */
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

const KEPT = 'The client record kept the Age Group it already had, not the one in the form.';
const SAVED_EARLIER = 'This session is completed now, probably by your earlier save. Before you close this form, compare what is saved with what you typed: anything missing there was not saved.';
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
    await expect(form.getByRole('alert')).toContainText('may have been saved. Everything you typed is still here.');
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

test('the therapist’s form for a session that was undone: its own texts, and nothing lost by a stray tap', async ({ page, baseURL }) => {
  const saves = `POST /psychologists/sessions/${NILA.id}/complete`;
  const overrides = {
    'GET /psychologists/sessions': bookedSessions(), ...prefillOverrides(), [saves]: { session: { ...NILA, status: 'completed' }, details_kept: [] },
  };
  const { api } = await startJourney(page, { baseURL, overrides });
  await signIn(page, 'psychologist');
  await page.goto('/psychologist/sessions');
  const form = page.getByRole('dialog', { name: 'Complete Session' });
  const text = (name) => form.getByRole('textbox', { name });
  const ask = page.getByRole('alertdialog', { name: 'Discard changes?' });

  await test.step('it opens with its own texts and files, not with the previous session’s', async () => {
    await page.getByRole('row', { name: /Nila/ }).getByRole('button', { name: 'Finish' }).click();
    await expect(text(/Visible to Client/)).toHaveValue(NILA_OWN.summary);
    await expect(text(/Message to other therapist/)).toHaveValue(NILA_OWN.message_to_therapists);
    await expect(text(/To Operation/)).toHaveValue(NILA_OWN.message_to_operations);
    await expect(text(/Main Concern/)).toHaveValue(NILA_OWN.intake.condition);
    await expect(form.getByRole('button', { name: NILA_OWN.client_status })).toHaveAttribute('aria-pressed', 'true');
    await expect(form.getByRole('status')).toContainText('This session was completed before');
    await expect(form.getByText('plan.pdf')).toBeVisible();
    await expect(form.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
  });

  await test.step('an emptied text says that the saved one stays', async () => {
    await text(/Message to other therapist/).fill('');
    await expect(text(/Message to other therapist/)).toHaveAccessibleDescription('Left empty, the saved text stays.');
  });

  await test.step('Go Back and the close button ask first; Keep editing keeps all', async () => {
    for (const button of ['Go Back', 'Close']) {
      await form.getByRole('button', { name: button }).click();
      await expect(ask).toBeVisible();
      await inView(page, ask.getByRole('button', { name: 'Discard' }));
      await ask.getByRole('button', { name: 'Keep editing' }).click();
      await expect(ask).toBeHidden();
    }
    await expect(text(/Main Concern/)).toHaveValue(NILA_OWN.intake.condition);
  });

  await test.step('Enter in Location saves nothing, and Complete waits for a file', async () => {
    await text(/Location/).press('Enter');
    let uploaded;
    const late = new Promise((resolve) => { uploaded = resolve; });
    await page.route('**/psychologists/upload/file', async (route) => {
      await late;
      await route.fulfill({ json: { success: true, url: '/api/files/session-attachments/new.pdf', filename: 'new.pdf' }, headers: { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' } });
    });
    await form.locator('input[type="file"]').setInputFiles({ name: 'new.pdf', mimeType: 'application/pdf', buffer: Buffer.from('made up') });
    await expect(form.getByRole('button', { name: 'Uploading…' })).toBeDisabled();
    uploaded();
    await expect(form.getByRole('button', { name: 'Remove new.pdf' })).toBeVisible();
    expect(completes(api, NILA)).toHaveLength(0);
  });

  await test.step('a save without an answer, then "already completed": told as saved, and the form stays', async () => {
    const works = overrides[saves];
    overrides[saves] = (ctx) => ctx.raw(504, { success: false, message: 'Gateway timeout' });
    await form.getByRole('button', { name: 'Complete Session' }).click();
    await expect(form.getByRole('alert')).toContainText('may have been saved');
    overrides[saves] = (ctx) => ctx.raw(400, { success: false, message: 'Session is already completed' });
    await form.getByRole('button', { name: 'Complete Session' }).click();
    await expect(form.getByRole('alert')).toHaveText(SAVED_EARLIER);
    await inView(page, form.getByRole('alert'));
    await expect(text(/Main Concern/)).toHaveValue(NILA_OWN.intake.condition);
    overrides[saves] = works;
  });

  await test.step('the emptied text and the saved file are not sent; the rest goes as it came', async () => {
    await form.getByRole('button', { name: 'Complete Session' }).click();
    await expect(form).toBeHidden();
    const { body } = completes(api, NILA).at(-1);
    expect(body).toEqual({
      client_status: NILA_OWN.client_status,
      summary: NILA_OWN.summary, completion_date: '2026-12-08',
      report: `--- Message to Operations ---\n${NILA_OWN.message_to_operations}\n\n--- Client Opening Statement ---\n${NILA_OWN.intake.client_opening_statement}\n\n--- Operation Attachments ---\n- [new.pdf]: /api/files/session-attachments/new.pdf`,
      client_sex: 'Female', client_age_group: '18-24', client_location: 'Kannur', ...NILA_OWN.intake, message_to_operations: NILA_OWN.message_to_operations,
      prefilled: { client_sex: 'Female', client_age_group: '18-24', client_location: 'Kannur' },
      unchanged: ['client_status', 'summary', 'message_to_operations', ...Object.keys(NILA_OWN.intake)],
    });
  });
  await expectNotKept(page, api, 'exams');
  expect(unexpectedMisses(api)).toEqual([]);
});

test('the admin’s form: the same questions, none required', async ({ page, baseURL }) => {
  const overrides = adminOverrides();
  const { api } = await startJourney(page, { baseURL, overrides });
  await signIn(page, 'admin');
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);

  const form = page.getByRole('dialog', { name: 'Mark complete' });
  const save = form.getByRole('button', { name: 'Complete session' });
  const open = async (s) => {
    await page.goto(`/admin/bookings?booking=${s.id}`);
    await page.getByRole('dialog', { name: new RegExp(s.client.first_name) }).getByRole('button', { name: 'Mark complete' }).click();
    await expect(form).toBeVisible();
  };

  await test.step('answers go without the empty ones, and what was filled in and left alone does not go back', async () => {
    await open(MEERA);
    await expect(form.getByRole('textbox', { name: 'Location' })).toHaveValue('Kochi');
    await expect(form.getByRole('textbox', { name: /Main Concern/ })).toHaveValue('');
    await inView(page, save);
    await form.getByRole('textbox', { name: /Main Concern/ }).fill('Trouble sleeping');
    await form.getByRole('button', { name: /Gender/ }).click();
    await page.getByRole('option', { name: 'Male', exact: true }).click();
    await save.click();
    await expect(form).toBeHidden();
    const { body } = completes(api, MEERA)[0];
    expect(body).toEqual({ completion_date: '2026-12-08', condition: 'Trouble sleeping', client_sex: 'Male', prefilled: { client_sex: 'Female' } });
  });

  await test.step('a couple is asked for both people, and none is required', async () => {
    await open(ANU);
    await form.getByRole('group', { name: 'Person 2' }).getByRole('textbox', { name: 'Location' }).fill('Thrissur');
    await save.click();
    await expect(form).toBeHidden();
    expect(completes(api, ANU)[0].body).toMatchObject({ partner_location: 'Thrissur' });
    expect(completes(api, ANU)[0].body).not.toHaveProperty('client_location');
  });

  await test.step('a session that was undone opens with its saved texts and file; Enter saves nothing', async () => {
    await open(NILA);
    await expect(form.getByRole('textbox', { name: 'Visible to client' })).toHaveValue(NILA_OWN.summary);
    await expect(form.getByRole('textbox', { name: 'Message to other therapists' })).toHaveValue(NILA_OWN.message_to_therapists);
    await expect(form.getByRole('textbox', { name: 'To Operation' })).toHaveValue(NILA_OWN.message_to_operations);
    await expect(form.getByRole('listitem').filter({ hasText: 'plan.pdf' })).toContainText('Saved');
    await expect(form.getByRole('button', { name: / Client$/ })).toContainText(NILA_OWN.client_status);
    await expect(form.getByRole('textbox', { name: /Main Concern/ })).toHaveValue(NILA_OWN.intake.condition);
    await expect(form.getByRole('textbox', { name: 'Location' })).toHaveValue('Kannur');
    await expect(form.getByRole('textbox', { name: 'Therapist notes (private)' }))
      .toHaveAccessibleDescription('Private notes are already saved for this session. What you write here is added below them.');
    await form.getByRole('textbox', { name: 'Location' }).fill('Kochi');
    await form.getByRole('textbox', { name: 'Location' }).press('Enter');
    await expect(save).toBeEnabled();
    expect(completes(api, NILA)).toHaveLength(0);
  });

  await test.step('completed meanwhile: it says so and keeps what was typed', async () => {
    overrides[`POST /admin/sessions/${NILA.id}/complete`] = (ctx) => ctx.raw(400, { success: false, message: 'Session is already completed' });
    await save.click();
    await expect(form.getByRole('alert')).toContainText('This session is already completed, so nothing was saved this time. Everything you typed is still here.');
    await expect(form.getByRole('textbox', { name: 'Location' })).toHaveValue('Kochi');
  });

  await test.step('but after a save without an answer: told as saved', async () => {
    overrides[`POST /admin/sessions/${NILA.id}/complete`] = (ctx) => ctx.raw(504, { success: false, message: 'Gateway timeout' });
    await save.click();
    await expect(form.getByRole('alert')).toContainText('may have been saved');
    overrides[`POST /admin/sessions/${NILA.id}/complete`] = (ctx) => ctx.raw(400, { success: false, message: 'Made-up words', code: 'ALREADY_COMPLETED' });
    await save.click();
    await expect(form.getByRole('alert')).toHaveText(SAVED_EARLIER);
    await inView(page, form.getByRole('alert'));
    await expect(form.getByRole('textbox', { name: 'Location' })).toHaveValue('Kochi');
  });

  await test.step('the toast names a detail the client’s record kept', async () => {
    overrides[`POST /admin/sessions/${NILA.id}/complete`] = { session: { ...NILA, status: 'completed' }, details_kept: ['client_location'] };
    await save.click();
    await expect(form).toBeHidden();
    await expect(page.getByText('Nila Menon: completed. The client record kept the Location it already had, not the one in the form.')).toBeVisible();
    const { body } = completes(api, NILA).at(-1);
    expect(body).toEqual({ completion_date: '2026-12-08', client_location: 'Kochi', prefilled: { client_location: 'Kannur' } });
  });

  await test.step('an older koott-b: it says that answers could not be read, and gets the saved texts back, which it would blank', async () => {
    const { session_summary, report } = adminRecord(NILA);
    overrides[`GET /admin/sessions/${NILA.id}`] = { session: { ...NILA, has_private_notes: undefined, session_summary, report } };
    await open(NILA);
    await expect(form.getByText('We couldn’t read this session’s earlier answers, so they are not filled in. What is saved stays if you leave a box empty.')).toBeVisible();
    await expect(form.getByRole('textbox', { name: 'Therapist notes (private)' })).not.toHaveAccessibleDescription(/already saved/);
    await save.click();
    await expect(form).toBeHidden();
    expect(completes(api, NILA).at(-1).body).toEqual({ completion_date: '2026-12-08', summary: NILA_OWN.summary, report });
  });

  expect(api.requests.some((r) => r.path.endsWith('/completion-prefill'))).toBe(false); // the therapist's only
  expect(unexpectedMisses(api)).toEqual([]);
});
