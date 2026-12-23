// YouTube hears nothing from a visitor's browser before they play a video (story 6.2): not on
// arrival, not after "Only necessary", not after "Accept all". On each kind of page that has a
// video of YouTube's: a CMS page (both kinds), /videos, a therapist's page; and a condition
// page, which has none.
//
//   - the still is drawn from the site's own address;
//   - one tap, and Enter by keyboard, loads the player, which starts; nothing moves.
//
// /ads is not here: its middle video plays by itself, by design.
// YouTube's hosts are answered in the browser; nothing reaches YouTube, the stills included
// (the site's picture service is answered before it could fetch one).

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney } from './support/journey.mjs';

const STILL = fs.readFileSync(fileURLToPath(new URL('../../public/design/home2/hero-landscape.webp', import.meta.url)));
const AT_YOUTUBE = /(^|\.)(youtube|youtube-nocookie|ytimg|googlevideo|ggpht)\.com$|(^|\.)youtu\.be$/;
/** A stand-in player: it says whether it was opened to start, and what it was told. */
const PLAYER = `<!doctype html><title>player</title><body><script>
  document.body.dataset.autoplay = new URLSearchParams(location.search).get('autoplay');
  addEventListener('message', (e) => { document.body.dataset.told = JSON.parse(e.data).func; });
</script>`;

const CMS = 'What an assessment looks like';
/** [page, address, the button that plays its video, the player's video id, is it drawn in place] */
const PLACES = [
  ['an assessment page', '/assessments/e2e-youtube', `Play video: ${CMS}`, 'e2ePage0001', true],
  ['a parenting page', '/better-parenting/e2e-youtube', `Play video: ${CMS}`, 'e2ePage0001', true],
  ['/videos', '/videos', 'Watch Meet Joseph, Joseph Kurian', 'e2eIntro001', false],
  ['a therapist\'s videos', '/service-page/joseph-kurian', /On grief/, 'e2eGrief001', false],
  ['a therapist\'s media', '/service-page/joseph-kurian', /On loneliness/, 'e2eLonely01', false],
  ['a therapist\'s story', '/service-page/joseph-kurian', 'Watch Joseph\'s story', 'e2eIntro001', false],
  ['a condition page', '/anxiety-treatment', null, null, false],
];
const CHOICES = [['no choice', null], ['a no', 'Only necessary'], ['a yes', 'Accept all']];

async function visit(page, baseURL) {
  await startJourney(page, { baseURL, newVisitor: true });
  const asked = [];
  const stills = [];
  page.on('request', (r) => { const { hostname } = new URL(r.url()); if (AT_YOUTUBE.test(hostname)) asked.push(hostname); });
  await page.route((url) => AT_YOUTUBE.test(url.hostname), (route) => route.fulfill({ contentType: 'text/html', body: PLAYER }));
  await page.route((url) => url.pathname === '/_next/image' && AT_YOUTUBE.test(new URL(url.searchParams.get('url'), baseURL).hostname), (route) => {
    stills.push(new URL(route.request().url()).searchParams.get('url'));
    return route.fulfill({ contentType: 'image/webp', body: STILL });
  });
  return { asked, stills };
}
/** The whole page scrolled past, so everything that loads late has loaded; then time to ask. */
async function readAll(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => { setTimeout(r, 60); }); }
  });
  await page.waitForTimeout(1500);
}
const middle = (locator) => locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));

for (const [width, height, how] of [[390, 844, 'tap'], [1280, 900, 'keyboard']]) {
  test.describe(`${width}, by ${how}`, () => {
    test.use({ viewport: { width, height }, hasTouch: how === 'tap' });

    for (const [place, path, name, id, inPlace] of PLACES) {
      for (const [choice, press] of CHOICES) {
        test(`${place}, ${choice}: YouTube is asked for nothing before the video is played`, async ({ page, baseURL }) => {
          const { asked, stills } = await visit(page, baseURL);
          await page.goto(path);
          const banner = page.getByRole('dialog', { name: 'Cookie choices' });
          await expect(banner).toBeVisible();
          if (press) {
            await banner.getByRole('button', { name: press, exact: true }).click();
            await expect(banner).toHaveCount(0);
          }
          await readAll(page);
          expect(asked, 'asked of YouTube before the tap').toEqual([]);
          if (!name) return;

          const button = page.getByRole('button', { name }).first();
          await middle(button);
          if (place !== 'a therapist\'s story') expect(stills.length, 'stills from the site\'s own address').toBeGreaterThan(0);
          const page2 = () => page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, footer')].map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY)));
          const before = [await button.boundingBox(), await page2()];
          if (inPlace && choice === 'no choice') await scanScreen(page, `YouTube video · ${place} @${width}`, { include: '[data-k-skin="dec12"]' });
          if (how === 'tap') await button.tap();
          else {
            await page.keyboard.press('Shift'); // the keyboard is in use: a focused button shows its ring
            await button.focus();
            if (inPlace) expect(await button.evaluate((el) => getComputedStyle(el.parentElement).outlineStyle), 'the ring round the video').toBe('solid');
            await page.keyboard.press('Enter');
          }

          const player = page.locator('iframe[src*="youtube-nocookie.com/embed/"]');
          await expect(player).toHaveAttribute('src', new RegExp(`/embed/${id}\\?`));
          const inside = page.frameLocator('iframe[src*="youtube-nocookie.com/embed/"]').locator('body');
          await expect(inside, 'opened to start').toHaveAttribute('data-autoplay', '1');
          if (inPlace) {
            await expect(inside, 'and told to').toHaveAttribute('data-told', 'playVideo');
            await expect(player).toBeFocused();
            expect([await player.boundingBox(), await page2()], 'nothing moved').toEqual(before);
          }
        });
      }
    }
  });
}

test('without scripts the player is on the page, as before', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  await context.route((url) => !url.href.startsWith(baseURL), (route) => route.abort());
  await context.route((url) => url.pathname === '/_next/image', (route) => route.abort());
  const page = await context.newPage();
  await page.goto('/assessments/e2e-youtube');
  await expect(page.locator('iframe[title="What an assessment looks like"]')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/e2ePage0001?rel=0&modestbranding=1&playsinline=1');
  await context.close();
});
