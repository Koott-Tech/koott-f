// Clinical data on the therapist screens and private files (E11), on a production
// build and the mock backend:
//   - story 11.1 (requirement 7; SB-16): the therapist's sessions carry only
//     `has_private_notes`; Session Notes, Session Details and the client history show
//     the notes only after the password is checked on the server, read from
//     GET /psychologists/sessions/:id/private-notes; NOTES_LOCKED brings the prompt back;
//   - story 11.2 (requirement 7; SB-10, AD-17): a session attachment or payment proof
//     opens through koott-b's login-checked /api/files (302 to a signed link), whether
//     the link was stored before 11.2 (/api/images/<private bucket>/…, koott-b's 308) or
//     is new (/api/files/…). koott-f's /api/files only sends the browser on (307, no-store).

import { expect, test } from '@playwright/test';
import { signIn } from '../support/mockBackend.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { SIGNED_ORIGIN, SIGNED_PATH } from '../support/mock/fixtures/files.mjs';
import {
  DONE_SESSION_ID, NEW_ATTACHMENT, NOTES_PASSWORD, NOTES_UNLOCK_COOKIE, OLD_ATTACHMENT, PRIVATE_NOTES,
} from '../support/mock/fixtures/psychologistSessions.mjs';
import { MOCK_BROWSER_API } from '../support/mock/api.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const NOTES_PATH = `/psychologists/sessions/${DONE_SESSION_ID}/private-notes`;
const SIGNED = `${SIGNED_ORIGIN}${SIGNED_PATH}`;

/** The completed session's row actions on /psychologist/sessions (Completed tab). */
async function openRowAction(page, action) {
  await page.getByRole('tab', { name: /Completed/ }).click();
  const row = page.getByRole('row', { name: /Asha Menon/ });
  await row.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

/** Every response of a navigation, first to last. */
function chainOf(res) {
  const out = [];
  let req = res.request();
  while (req) {
    out.unshift(req);
    req = req.redirectedFrom();
  }
  return out;
}

test.describe('private notes open only after the server-side unlock', () => {
  test('Session Notes, Session Details and the client history', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const { api } = await startJourney(page, { baseURL });
    await signIn(page, 'psychologist');
    await page.goto('/psychologist/sessions');

    await test.step('the list carries no notes; Session Notes is locked', async () => {
      await expect.poll(() => api.requests.some((r) => r.path === '/psychologists/sessions'), 'the sessions list was read').toBe(true);
      await openRowAction(page, 'View Notes');
      await expect(page.getByText('These private notes are locked. Unlock to view.')).toBeVisible();
      await expect(page.getByText(PRIVATE_NOTES)).toHaveCount(0);
      expect(api.requests.filter((r) => r.path === NOTES_PATH)).toEqual([]);
    });

    await test.step('a wrong password: koott-b\'s message, nothing read', async () => {
      await page.getByRole('button', { name: 'Unlock', exact: true }).click();
      await page.getByPlaceholder('Password').fill('not-it');
      await page.getByRole('button', { name: 'Unlock', exact: true }).last().click();
      await expect(page.getByText('Incorrect password')).toBeVisible();
      expect(api.requests.filter((r) => r.path === NOTES_PATH)).toEqual([]);
    });

    await test.step('the right password: verify, then the notes from koott-b', async () => {
      await page.getByPlaceholder('Password').fill(NOTES_PASSWORD);
      await page.getByRole('button', { name: 'Unlock', exact: true }).last().click();
      await expect(page.getByText(PRIVATE_NOTES)).toBeVisible();
      const calls = api.requests.map((r) => `${r.method} ${r.path}`);
      expect(calls.lastIndexOf(`GET ${NOTES_PATH}`)).toBeGreaterThan(calls.lastIndexOf('POST /psychologists/private-notes/verify'));
      const unlock = (await page.context().cookies()).find((c) => c.name === NOTES_UNLOCK_COOKIE);
      expect(unlock).toMatchObject({ httpOnly: true, path: '/api/psychologists' });
    });

    await test.step('the attachments open through /api/files, the stored one too', async () => {
      // A popup's redirects reach the mock server itself (page.route covers neither a
      // popup nor a redirect), so the answers are read off the context's responses.
      const answers = [];
      const onResponse = (r) => answers.push({ href: r.url(), status: r.status() });
      page.context().on('response', onResponse);
      for (const [label, link] of [['View Attachment 1', OLD_ATTACHMENT], ['View Attachment 2', NEW_ATTACHMENT]]) {
        const key = link.split('/').pop();
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: label }).click()]);
        await popup.waitForURL((u) => u.href.startsWith(SIGNED));
        expect(popup.url()).toContain(`/session-attachments/${key}`);
        const atKoottB = answers.find((a) => a.href === `${MOCK_BROWSER_API}/files/session-attachments/${key}`);
        expect(atKoottB?.status, `${label} opened at koott-b's /api/files`).toBe(302);
        await popup.close();
      }
      page.context().off('response', onResponse);
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    });

    await test.step('NOTES_LOCKED (the unlock has ended) brings the prompt back in Session Details', async () => {
      await page.context().clearCookies({ name: NOTES_UNLOCK_COOKIE });
      await openRowAction(page, 'View Details');
      await page.getByRole('button', { name: 'Show' }).click();
      const prompt = page.getByRole('dialog', { name: 'Unlock Private Notes' });
      await expect(prompt).toBeVisible();
      await expect(page.getByText(PRIVATE_NOTES)).toHaveCount(0);
      await prompt.getByPlaceholder('Password').fill(NOTES_PASSWORD);
      await prompt.getByRole('button', { name: 'Unlock' }).click();
      await expect(prompt).toHaveCount(0);
      await expect(page.getByText(PRIVATE_NOTES)).toBeVisible();
      await page.getByRole('button', { name: 'Close', exact: true }).last().click();
    });

    await test.step('the client history: Unlock to view asks for the password', async () => {
      await page.context().clearCookies({ name: NOTES_UNLOCK_COOKIE });
      await openRowAction(page, 'History');
      const history = page.getByRole('dialog', { name: 'Session history' });
      await history.getByRole('button', { name: 'View' }).click();
      await page.getByRole('button', { name: 'Unlock to view' }).click();
      const prompt = page.getByRole('dialog', { name: 'Unlock Private Notes' });
      await prompt.getByPlaceholder('Password').fill(NOTES_PASSWORD);
      await prompt.getByRole('button', { name: 'Unlock' }).click();
      await expect(page.getByText(PRIVATE_NOTES)).toBeVisible();
      await expect(page.getByText('Visible only to you.')).toBeVisible();
    });

    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });
});

test.describe('attachments and payment proofs open only through koott-b', () => {
  const OLD_PROOF = '/api/images/manual-bookings/0b7e1a00-0003-4c1d-9a00-000000000003.png';
  const NEW_PROOF = '/api/files/manual-bookings/0b7e1a00-0004-4c1d-9a00-000000000004.png';

  /**
   * Open `link` on koott-f as `role` (null: signed out) in a fresh context: the final
   * answer and the redirect chain. The first request goes to koott-f; Playwright routes
   * no redirect, so the chain's later steps reach the mock server itself, as they
   * would reach koott-b (same route table, mock/server.mjs).
   */
  async function open(browser, baseURL, role, link) {
    const context = await browser.newContext({ baseURL });
    const api = await installMockBackend(context, { appOrigin: baseURL });
    if (role) await signIn(context, role);
    const page = await context.newPage();
    const res = await page.goto(link);
    const chain = chainOf(res);
    const out = {
      api,
      status: res.status(),
      url: page.url(),
      body: res.status() >= 400 ? await res.json().catch(() => null) : null,
      steps: await Promise.all(chain.map(async (r) => {
        const a = await r.response();
        return { href: r.url(), url: new URL(r.url()).pathname, status: a?.status(), cache: a?.headers()['cache-control'] };
      })),
    };
    await context.close();
    return out;
  }

  test('stored and new links: allowed roles reach the signed link; others are refused', async ({ browser, baseURL }) => {
    await test.step('Operations: a stored attachment link goes 308 → 307 → 302 → the signed link', async () => {
      const r = await open(browser, baseURL, 'operations', OLD_ATTACHMENT);
      expect(r.url.startsWith(SIGNED)).toBe(true);
      expect(r.status).toBe(200);
      const [proxy, ours, koottB] = r.steps;
      expect(proxy).toMatchObject({ url: OLD_ATTACHMENT, status: 308, cache: 'private, no-store' });
      expect(ours).toMatchObject({ url: NEW_ATTACHMENT.replace(/[^/]+$/, OLD_ATTACHMENT.split('/').pop()), status: 307, cache: 'private, no-store' });
      expect(koottB).toMatchObject({
        href: `${MOCK_BROWSER_API}/files/session-attachments/${OLD_ATTACHMENT.split('/').pop()}`, status: 302, cache: 'private, no-store',
      });
    });

    await test.step('finance: stored and new payment proofs open', async () => {
      for (const link of [OLD_PROOF, NEW_PROOF]) {
        const r = await open(browser, baseURL, 'finance', link);
        expect(r.url.startsWith(`${SIGNED}manual-bookings/`), link).toBe(true);
        expect(r.steps.at(-2)).toMatchObject({ href: `${MOCK_BROWSER_API}/files/manual-bookings/${link.split('/').pop()}`, status: 302 });
      }
    });

    await test.step('finance on a session attachment, marketing on either: 403 from koott-b, no link', async () => {
      for (const [role, link] of [['finance', NEW_ATTACHMENT], ['marketing', OLD_ATTACHMENT], ['marketing', NEW_PROOF]]) {
        const r = await open(browser, baseURL, role, link);
        expect(r.status, `${role} ${link}`).toBe(403);
        expect(r.body).toMatchObject({ success: false, code: 'FORBIDDEN' });
        expect(r.url.startsWith(SIGNED)).toBe(false);
      }
    });

    await test.step('signed out: 401, stored link or new', async () => {
      for (const link of [OLD_ATTACHMENT, NEW_PROOF]) {
        const r = await open(browser, baseURL, null, link);
        expect(r.status, link).toBe(401);
        expect(r.url.startsWith(SIGNED)).toBe(false);
      }
    });
  });
});
