// Story 9.1, requirement 2: the staff stylesheet (BoardUI + the Koott theme) stays
// in the page after a client-side move to a public page. It must not change a
// public page's colours: About (/about-us, on the new frame since story 6.1, so no
// longer a legacy page) and Home drawn after /admin in the same tab show the same
// computed colours as when they are opened first.
//
// What is compared on each page:
//   - the purple, violet and indigo scales (Tailwind's own on About and Home) on the root, and on three elements drawn with
//     them: each gets one scale as its text, background and border colour, from
//     the page's own variables (the pages draw no purple classes of their own
//     today; any element that does is compared too);
//   - the text, background and border colours of the page's first 60 visible
//     headings, links and buttons (those both loads show).
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';
import { ADMIN_PAGES } from './support/smokePages.mjs';

const PUBLIC = [
  { path: '/about-us', legacy: false }, // About v3 (story 6.1) left the legacy layer
  { path: '/', legacy: false },
];
const ADMIN_HOME = ADMIN_PAGES.find((e) => e.path === '/admin');

/** The colours to compare on the page now showing. */
const readColours = (page) => page.evaluate(() => {
  const PROPS = ['color', 'background-color', 'background-image', 'border-top-color', 'border-bottom-color'];
  const pick = (el) => {
    const cs = getComputedStyle(el);
    return Object.fromEntries(PROPS.map((p) => [p, cs.getPropertyValue(p)]));
  };
  const scales = ['purple', 'violet', 'indigo'];
  const steps = ['50', '100', '200', '300', '500', '600', '700', '800', '900'];
  const rootCs = getComputedStyle(document.documentElement);
  const root = Object.fromEntries(scales.flatMap((s) => steps.map((n) => [`--color-${s}-${n}`, rootCs.getPropertyValue(`--color-${s}-${n}`).trim()])));

  // Three elements drawn with the scales, as a purple class would draw them.
  document.querySelectorAll('[data-e2e-scale]').forEach((el) => el.remove());
  const probes = scales.map((s) => {
    const el = document.createElement('span');
    el.dataset.e2eScale = s;
    el.textContent = s;
    el.style.cssText = `color: var(--color-${s}-700); background-color: var(--color-${s}-100); border: 1px solid var(--color-${s}-500)`;
    (document.querySelector('main') || document.body).appendChild(el);
    return [s, pick(el)];
  });
  const classed = [...document.querySelectorAll('[class*="purple-"], [class*="violet-"], [class*="indigo-"]')]
    .filter((el) => el.checkVisibility()).slice(0, 10).map((el) => [el.className, pick(el)]);
  document.querySelectorAll('[data-e2e-scale]').forEach((el) => el.remove());

  const sample = [...document.querySelectorAll('h1, h2, h3, a, button')]
    .filter((el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getClientRects().length)
    .slice(0, 60)
    .map((el) => [`${el.tagName.toLowerCase()} ${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}`, pick(el)]);
  return { legacy: document.documentElement.classList.contains('legacy'), root, probes, classed, sample };
});

/** Let a page settle: the network, fonts, and the entrance motion. */
const settle = async (page) => {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
};

test.describe('a public page after a staff page draws the same colours (story 9.1)', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const target of PUBLIC) {
    test(`/admin → ${target.path} (client-side move)`, async ({ browser }, testInfo) => {
      // Opened first, in a fresh tab (signed in and answered alike, so the page is the same).
      const fresh = await openAs(browser, testInfo, 'admin', { reducedMotion: 'reduce' });
      fresh.setApi(ADMIN_HOME.api);
      await fresh.page.goto(target.path);
      await settle(fresh.page);
      const first = await readColours(fresh.page);
      await fresh.close();
      expect(first.legacy).toBe(target.legacy);

      // After /admin, in the same tab, by the app's own router.
      const tab = await openAs(browser, testInfo, 'admin', { reducedMotion: 'reduce' });
      tab.setApi(ADMIN_HOME.api);
      await tab.page.goto('/admin');
      await expect(tab.page.locator('.board-root').first()).toBeAttached();
      // The staff stylesheet is in the page, and BoardUI's scales draw the shared green there.
      expect(await tab.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-purple-600').trim().toLowerCase()))
        .toBe('#2e7d5a');
      await tab.page.evaluate(() => { window.__e2eSameDocument = true; });
      await tab.page.waitForFunction(() => Boolean(window.next?.router));
      await tab.page.evaluate((p) => window.next.router.push(p), target.path);
      await tab.page.waitForURL((u) => u.pathname === target.path);
      await expect(tab.page.locator('.board-root')).toHaveCount(0);
      await settle(tab.page);
      expect(await tab.page.evaluate(() => window.__e2eSameDocument), 'moved without a full load').toBe(true);
      const after = await readColours(tab.page);
      await tab.close();

      expect(after.legacy).toBe(target.legacy);
      expect(after.root).toEqual(first.root);
      expect(after.probes).toEqual(first.probes);
      expect(after.classed).toEqual(first.classed);
      // The same element (by its words and their order) draws the same colours. A
      // hint shown on one load and not the other only shifts the list, so compare
      // the elements both loads show.
      const keyed = (list) => {
        const seen = {};
        return Object.fromEntries(list.map(([k, v]) => [`${k} #${(seen[k] = (seen[k] || 0) + 1)}`, v]));
      };
      const a = keyed(first.sample);
      const b = keyed(after.sample);
      const both = Object.keys(a).filter((k) => k in b);
      expect(both.length).toBeGreaterThan(20);
      expect(Object.fromEntries(both.map((k) => [k, b[k]]))).toEqual(Object.fromEntries(both.map((k) => [k, a[k]])));
    });
  }
});
