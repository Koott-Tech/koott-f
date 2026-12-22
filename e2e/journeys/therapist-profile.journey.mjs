// The therapist profile on the 12 Dec design (story 3.2), at 390 and 1280: the
// server HTML is the same with and without the koott_session cookie and has one
// h1 (the name); the tabs take the reader to their sections; a concern chip opens
// its sheet; the story viewer opens from the photo, and the ring keeps turning once
// every story is watched (D11.3), a reload included, with the watched stories
// remembered; Share says "Link
// copied"; the Book bar opens booking on the date step (18 Dec, P3: there is
// no Availability section any more; signed in, so the booking gate goes straight
// through). Axe scans
// the page and the open sheet.

import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const PATH = `/service-page/${THERAPIST_SLUG}`;

for (const width of [390, 1280]) {
  test.describe(`Therapist profile at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`the profile's tabs, concerns, stories, share and times work at ${width}`, async ({ page, baseURL, request, context }) => {
      const { api } = await startJourney(page, { baseURL, signedIn: true });

      await test.step('the server HTML is the same with and without the koott_session cookie, with one h1', async () => {
        const html = (headers) => request.get(PATH, { headers })
          .then((r) => { expect(r.status()).toBe(200); return r.text(); })
          .then((h) => h.replace(/nonce="[^"]*"/g, 'nonce=""'));
        const [signedOut, signedIn] = await Promise.all([
          html({}),
          html({ cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` }),
        ]);
        expect(signedOut).toContain('data-therapist-profile');
        expect((signedOut.match(/<h1[\s>]/g) || []).length).toBe(1);
        expect(signedOut === signedIn, 'the server HTML differs for a signed-in visitor').toBe(true);
      });

      await test.step('the page loads: the name, the band, the tabs, the book bar', async () => {
        const res = await page.goto(PATH);
        expect(res.status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        await expect(page.getByText(/^Reg\. No: RCI A/)).toBeVisible();
        const nav = page.getByRole('navigation', { name: 'Profile sections' });
        await expect(nav.getByRole('button')).toHaveText(['Overview', 'About', 'Media']);
        const next = page.locator('[data-next-free]');
        await expect(next).toBeVisible();
        await expect(next).toHaveText(/^Next available(Today, \d{1,2}:\d{2} [AP]M| in(\d+ min|Under a minute))$/);
        await expect(page.getByRole('button', { name: 'Book a session' })).toBeVisible();
        await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'turning');
        await scanScreen(page, `Therapist profile @${width}`, { include: '[data-therapist-profile]' });
      });

      await test.step('a tab takes the reader to its section and lights up', async () => {
        const nav = page.getByRole('navigation', { name: 'Profile sections' });
        await nav.getByRole('button', { name: 'Media' }).click();
        await expect(nav.getByRole('button', { name: 'Media' })).toHaveAttribute('aria-current', 'true');
        await expect(page.getByRole('heading', { level: 2, name: 'Media' })).toBeInViewport();
        await nav.getByRole('button', { name: 'Overview' }).click();
        await expect(page.getByRole('button', { name: "Play Meera's voice intro" })).toBeInViewport();
      });

      await test.step('the concern lines open in full; a concern chip opens its sheet', async () => {
        await expect(page.getByText('My mind races at night and I wake up tired.')).toHaveCount(0);
        await page.getByRole('button', { name: 'Show all concerns' }).click();
        await expect(page.getByText('My mind races at night and I wake up tired.')).toBeVisible();
        await page.getByRole('group', { name: 'Kind of session' }).getByRole('button', { name: 'Couple' }).click();
        await page.getByRole('button', { name: /^Relationships/ }).click();
        const sheet = page.getByRole('dialog', { name: 'Relationships' });
        await expect(sheet).toBeVisible();
        expect(await sheet.evaluate((el) => Boolean(el.closest('[data-k-skin="dec12"]')))).toBe(true);
        // Scan once the sheet has finished sliding and fading in (mid-fade text
        // reads as low contrast).
        await page.locator('[data-concern-sheet]').evaluate((el) =>
          Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
        await scanScreen(page, `Therapist profile · concern sheet @${width}`, { include: '[data-concern-sheet]' });
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
      });

      await test.step('the stories: the viewer opens; once all are watched they are remembered, and the ring keeps turning (D11.3), after a reload too', async () => {
        await page.evaluate(() => window.scrollTo(0, 0));
        const watch = page.getByRole('button', { name: "Watch Meera's story" });
        await expect(watch).toHaveAttribute('data-stories', 'new');
        await watch.click();
        const viewer = page.getByRole('dialog', { name: 'Meera Nair — story' });
        await expect(viewer).toBeVisible();
        await expect(viewer.getByRole('button', { name: 'Book a session' })).toBeVisible();
        for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
        await viewer.getByRole('button', { name: 'Close' }).click();
        await expect(viewer).toBeHidden();
        await expect(watch).toHaveAttribute('data-stories', 'seen');
        await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'turning');
        await page.reload();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        await expect(watch).toHaveAttribute('data-stories', 'seen');
        await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'turning');
        await expect(page.locator('[data-ring] .km-loop-ring')).toHaveCount(1);
      });

      await test.step('Share copies the link and says so', async () => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
        await page.getByRole('button', { name: 'Share this profile' }).click();
        await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
      });

      await test.step('Book opens booking on the date step', async () => {
        await page.getByRole('button', { name: 'Book a session' }).click();
        await page.waitForURL(`**/book/${THERAPIST_SLUG}?**`);
        const url = new URL(page.url());
        expect(url.searchParams.get('step')).toBe('date');
        expect(url.searchParams.get('type')).toBe('individual');
        await expect(page.getByRole('heading', { level: 1, name: 'Select slot' })).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
