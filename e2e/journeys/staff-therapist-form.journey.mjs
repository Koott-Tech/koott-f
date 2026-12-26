// The staff therapist form's 3.13 / 3.14 fields (stories 3.13 and 3.14, requirement 7),
// on the mock backend with the upload mocked: an admin opens Joseph Kurian's Edit
// profile, the Voice intro upload refuses a WAV in the browser and koott-b's refusal
// of a mislabelled file, then takes an M4A (player and Remove shown); Concern lines
// and each pack's Validity (days) are set (one emptied, one refused as "abc" first);
// koott-b's 400 INVALID_THERAPIST_FIELD shows on its field; the save sends them, and
// they read back when the form opens again. Then the same save reaches the Next
// server's koott-b, `therapists` is expired, and Joseph's card on Home plays the
// uploaded intro from the site's own address (report-only CSP: no violation).

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { MOCK_API } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { VOICE_UPLOAD_URL } from '../support/mock/fixtures/staffTherapists.mjs';
import { THERAPISTS } from '../support/mock/fixtures/therapists.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const JOSEPH = THERAPISTS.find((t) => t.first_name === 'Joseph');
const PKG = (n) => `${JOSEPH.id.slice(0, 8)}-pkg-${n}`; // fixtures/therapists.mjs: 2 = 3 sessions, 3 = 6 sessions, 5 = couple 3 sessions
const validity = (n) => new RegExp(`^Validity \\(days\\)\\s*, ${n} sessions$`);
/** The admin's What's new version (src/components/admin/tour/tours.js), so its first-visit intro counts as seen. */
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const audio = (name, mimeType) => ({ name, mimeType, buffer: Buffer.from('ID3fake-audio') });

/** Expire the `therapists` tag (the revalidate hook) and wait until Home's server HTML has (or lacks) the intro. */
async function homeShowsIntro(request, on) {
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['therapists'] } });
  expect(r.status()).toBe(200);
  await expect.poll(async () => (await (await request.get('/')).text()).includes(VOICE_UPLOAD_URL), { timeout: 30_000 }).toBe(on);
}

test.describe('staff therapist form: voice intro, concern lines, package validity', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('save, koott-b’s refusals, an empty value, read back; Home plays the uploaded intro', async ({ page, baseURL, request }) => {
    test.setTimeout(180_000);
    const overrides = {};
    const { api } = await startJourney(page, { baseURL, overrides });
    await signIn(page, 'admin');
    // The admin's first-visit "new look" intro, as seen (it would cover the drawer).
    await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
    const puts = () => api.requests.filter((r) => r.method === 'PUT' && r.path === `/admin/psychologists/${JOSEPH.id}`);
    const uploads = () => api.requests.filter((r) => r.method === 'POST' && r.path === '/admin/upload/audio');

    const form = page.getByRole('dialog', { name: 'Edit profile' });
    const openForm = async () => {
      await page.goto(`/admin/therapists?therapist=${JOSEPH.id}`);
      const drawer = page.getByRole('dialog', { name: 'Joseph Kurian' });
      await drawer.getByRole('button', { name: 'Edit profile' }).click();
      await expect(form.getByText('Concern lines', { exact: true })).toBeVisible();
    };
    const file = () => form.locator('input[type="file"]');

    // The mock names the plain and the couple 3-session pack alike ("3 sessions"); in size
    // order the plain one (stored first) comes first, the couple one second.
    const plain3 = () => form.getByRole('textbox', { name: validity(3) }).first();
    const couple3 = () => form.getByRole('textbox', { name: validity(3) }).nth(1);

    await test.step('Edit profile shows the new fields, empty for Joseph; validity 90 on each pack, the couple pack too', async () => {
      await openForm();
      await expect(form.getByRole('button', { name: 'Choose audio' })).toBeVisible();
      await expect(form.locator('audio')).toHaveCount(0);
      await expect(form.getByRole('textbox', { name: /Concern lines/ })).toHaveValue('');
      await expect(form.getByRole('textbox', { name: /^Validity \(days\)/ })).toHaveCount(3);
      await expect(plain3()).toHaveValue('90');
      await expect(couple3()).toHaveValue('90');
      await expect(form.getByRole('textbox', { name: validity(6) })).toHaveValue('90');
      await expect(form.getByText(/can’t take a validity/)).toHaveCount(0);
    });

    await test.step('a WAV is refused in the browser, in koott-b’s words, with no upload', async () => {
      await file().setInputFiles(audio('intro.wav', 'audio/wav'));
      await expect(form.getByText('Upload an MP3, M4A, AAC, OGG or WebM audio file.')).toBeVisible();
      expect(uploads()).toHaveLength(0);
    });

    await test.step('koott-b’s refusal (a file labelled MP3 that is not) shows under the field', async () => {
      overrides['POST /admin/upload/audio'] = (ctx) => ctx.raw(400, {
        success: false, code: 'UNSUPPORTED_FILE_TYPE', message: 'Upload an MP3, M4A, AAC, OGG or WebM audio file.',
      });
      await file().setInputFiles(audio('renamed.mp3', 'audio/mpeg'));
      await expect.poll(() => uploads().length).toBe(1);
      await expect(form.getByText('Upload an MP3, M4A, AAC, OGG or WebM audio file.')).toBeVisible();
      await expect(form.locator('audio')).toHaveCount(0);
      delete overrides['POST /admin/upload/audio'];
    });

    await test.step('an M4A uploads: a player for it, Replace and Remove', async () => {
      await file().setInputFiles(audio('joseph-intro.m4a', 'audio/x-m4a'));
      await expect(form.locator('audio')).toHaveAttribute('src', VOICE_UPLOAD_URL);
      await expect(form.getByRole('button', { name: 'Replace audio' })).toBeVisible();
      await expect(form.getByRole('button', { name: 'Remove' })).toBeVisible();
    });

    await test.step('concern lines and validity: "abc" refused before saving; one pack emptied, two set', async () => {
      await form.getByRole('textbox', { name: /Concern lines/ }).fill('grief | Room for what you carry\nloneliness | Someone on your side');
      await plain3().fill('');
      await couple3().fill('60');
      await form.getByRole('textbox', { name: validity(6) }).fill('abc');
      await form.getByRole('button', { name: 'Update profile' }).click();
      await expect(form.getByText('Validity must be a whole number of days from 1 to 730, or empty.')).toBeVisible();
      expect(puts()).toHaveLength(0);
      await form.getByRole('textbox', { name: validity(6) }).fill('120');
    });

    await test.step('koott-b’s 400 INVALID_THERAPIST_FIELD shows on the voice intro; the form stays open', async () => {
      overrides[`PUT /admin/psychologists/${JOSEPH.id}`] = (ctx) => ctx.raw(400, {
        success: false, code: 'INVALID_THERAPIST_FIELD', field: 'voice_intro_url', message: 'The voice intro must be an https:// link.',
      });
      await form.getByRole('button', { name: 'Update profile' }).click();
      await expect(form.getByText('The voice intro must be an https:// link.')).toBeVisible();
      await expect(form).toBeVisible();
      delete overrides[`PUT /admin/psychologists/${JOSEPH.id}`];
    });

    await test.step('koott-b’s refusals of the plans show in its own words, and the form keeps what was typed (5.8)', async () => {
      for (const [status, code, message] of [
        [400, 'PLAN_KIND_UNCLEAR', 'Is this plan for a couple or for one person? Please choose its type. Nothing was saved.'],
        [403, 'HIGHER_ROLE', 'This person has a login with a higher role than you may change. Please ask Admin or the superadmin.'],
        [409, 'PLAN_GONE', 'One of these plans is no longer there. Nothing was saved. Please reload the page.'],
        [500, 'PLANS_NOT_CERTAIN', 'It is not certain that the price and the plans were saved. Nothing else was saved. Please reload the page and look.'],
        [503, 'DATABASE_UPDATE_NEEDED', 'The price and the plans can’t be saved yet, because an update of the database is missing. Nothing was saved. Please tell the technical team.'],
      ]) {
        overrides[`PUT /admin/psychologists/${JOSEPH.id}`] = (ctx) => ctx.raw(status, { success: false, code, message });
        await form.getByRole('button', { name: 'Update profile' }).click();
        await expect(form.getByText(message)).toBeVisible();
        await expect(couple3()).toHaveValue('60');
        await expect(form.getByRole('textbox', { name: validity(6) })).toHaveValue('120');
      }
      delete overrides[`PUT /admin/psychologists/${JOSEPH.id}`];
    });

    let saved;
    await test.step('the save sends the intro, the lines and the changed validity', async () => {
      await form.getByRole('button', { name: 'Update profile' }).click();
      await expect(form).toBeHidden();
      await expect(page.getByText('Profile updated.')).toBeVisible();
      saved = puts().at(-1).body;
      expect(saved).toMatchObject({
        voice_intro_url: VOICE_UPLOAD_URL,
        concern_lines: 'grief | Room for what you carry\nloneliness | Someone on your side',
        packages: [
          { id: PKG(2), sessions: 3, validity_days: null },
          { id: PKG(5), sessions: 3, validity_days: 60 },
          { id: PKG(3), sessions: 6, validity_days: 120 },
        ],
      });
    });

    await test.step('opened again, the form reads every value back', async () => {
      await openForm();
      await expect(form.locator('audio')).toHaveAttribute('src', VOICE_UPLOAD_URL);
      await expect(form.getByRole('textbox', { name: /Concern lines/ })).toHaveValue('grief | Room for what you carry\nloneliness | Someone on your side');
      await expect(plain3()).toHaveValue('');
      await expect(couple3()).toHaveValue('60');
      await expect(form.getByRole('textbox', { name: validity(6) })).toHaveValue('120');
    });

    await test.step('what koott-b left out of a save stays on the screen until it is closed (5.8)', async () => {
      const note = 'Psychologist updated successfully. Not saved: ₹0 for “6 sessions”. A plan needs a price.';
      overrides[`PUT /admin/psychologists/${JOSEPH.id}`] = (ctx) => ctx.raw(200, { success: true, message: note, data: { id: JOSEPH.id } });
      await form.getByRole('button', { name: 'Update profile' }).click();
      await expect(form).toBeHidden();
      const notice = page.getByRole('region', { name: 'Notifications' });
      await expect(notice.getByText('Profile updated.')).toBeVisible();
      await page.mouse.move(5, 5); // over the notice it would wait
      await page.waitForTimeout(6000); // a plain notice leaves after 5 s
      await expect(notice.getByText(note)).toBeVisible();
      delete overrides[`PUT /admin/psychologists/${JOSEPH.id}`];
    });

    // The Next server reads its own koott-b (the HTTP mock), as Home does from the real one:
    // the same save goes there (the voice intro only, so no other page's packs change), then
    // `therapists` is expired. Put back in `finally`, so the other journeys see the six as before.
    try {
      await test.step('after the save, Joseph’s card on Home plays the uploaded intro', async () => {
        const put = await request.put(`${MOCK_API}/admin/psychologists/${JOSEPH.id}`, { data: { voice_intro_url: saved.voice_intro_url } });
        expect(put.status()).toBe(200);
        await homeShowsIntro(request, true);
        await page.goto('/');
        const card = page.locator('[data-therapist-card]').filter({ hasText: 'Joseph Kurian' });
        const clip = page.waitForResponse((r) => new URL(r.url()).pathname === VOICE_UPLOAD_URL);
        await card.getByRole('button', { name: "Play Joseph Kurian's introduction" }).click();
        await expect(card.getByRole('button', { name: "Pause Joseph Kurian's introduction" })).toHaveAttribute('aria-pressed', 'true');
        expect((await clip).ok()).toBe(true);
      });
    } finally {
      await request.put(`${MOCK_API}/admin/psychologists/${JOSEPH.id}`, { data: { voice_intro_url: '' } });
      await homeShowsIntro(request, false);
    }

    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });
});
