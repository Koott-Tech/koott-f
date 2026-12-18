// How the gate gets a page ready and finds its content area. Tests only observe:
// nothing here changes a page's source, and what it does in the browser (fixed
// clock, eager images, hiding the site chrome for the capture) changes no pixel
// inside the content area.

import { FIXED_NOW, FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { signIn } from '../support/mockBackend.mjs';

/** Seven widths from EX-1; the height only sets what `vh` means. */
export const WIDTHS = [390, 768, 900, 1024, 1100, 1280, 1400];
export const heightFor = (w) => (w < 768 ? 844 : w < 1024 ? 1024 : 900);

/**
 * A returning visitor's storage: the home splash already seen this browser
 * session, and a cookie choice already made (necessary only), so neither the
 * splash nor the banner covers the page. Also used by the client journeys.
 */
export async function skipSplashAndConsent(target) {
  await target.addInitScript((at) => {
    try {
      sessionStorage.setItem('koott_splash_seen', '1');
      localStorage.setItem('koott_consent', JSON.stringify({ analytics: false, advertising: false, version: 'v1', at }));
    } catch (_) { /* storage blocked */ }
  }, FIXED_NOW_MS);
}

/**
 * Open a page the way the gate captures it: fixed clock (the fixtures' "now"),
 * the mock backend, no splash or cookie banner, signed in as the fixture client
 * when `client` is set; `overrides` swaps single mock answers (a fixture state).
 * Returns the mock's request log.
 */
export async function openForCapture(page, { path, width, client = false, appOrigin, overrides }) {
  await page.setViewportSize({ width, height: heightFor(width) });
  // A paused fake clock, not just a fixed Date: timers, requestAnimationFrame and
  // performance.now only move when the gate moves them (advance()), in the same
  // steps every run, so script-driven motion ends in the same place. (The cards'
  // concern marquee no longer moves at all under reduced motion, which the gate
  // uses: it used to ease to a stop on rAF only while its card had no data-off,
  // which an IntersectionObserver clears on real time, so where it stopped varied.)
  await page.clock.install({ time: FIXED_NOW_MS - 1000 });
  await page.clock.pauseAt(new Date(FIXED_NOW));
  await skipSplashAndConsent(page);
  const api = await installMockBackend(page, { appOrigin, overrides });
  if (client) await signIn(page, 'client');
  await page.goto(path, { waitUntil: 'load' });
  return api;
}

/** Let the page's own timers and frames run for a fixed stretch of fake time. */
export const advance = (page, ms = 3000) => page.clock.runFor(ms);

/**
 * Wait for an opened popover menu to finish opening. Its popIn animation (a
 * transform) runs on real time, not the fake clock, and while it runs the popover
 * is its own GPU layer, whose rounded corner is anti-aliased one shade off the
 * settled drawing (17 px on My sessions' ⋮ menu @ 1400 under load). So: the menu is
 * visible, react-aria has dropped data-entering, and no animation in the popover is
 * still running.
 */
export async function menuOpen(menu) {
  await menu.waitFor({ state: 'visible' });
  // The fake clock holds requestAnimationFrame and timers, so this waits on the
  // animations' own finished promises and a MutationObserver (both real time).
  await menu.evaluate(async (el) => {
    const pop = el.closest('[data-trigger]') || el.parentElement || el;
    await Promise.all(pop.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})));
    if (pop.hasAttribute('data-entering')) {
      await new Promise((resolve) => {
        const mo = new MutationObserver(() => {
          if (!pop.hasAttribute('data-entering')) { mo.disconnect(); resolve(); }
        });
        mo.observe(pop, { attributes: true, attributeFilter: ['data-entering'] });
      });
    }
  });
}

/**
 * Wait until nothing on the page is still arriving: the network is quiet, every
 * image (lazy ones made eager) has loaded and decoded, every font is in. The fake
 * clock runs a fixed 3 s before and after, so whatever the page does on a timer
 * (the loader lifting, hint bubbles, easing) has played out the same way.
 */
export async function settle(page) {
  await page.waitForLoadState('networkidle');
  await advance(page);
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
    const imgs = Array.from(document.images);
    await Promise.all(imgs.map((img) => (img.complete ? null : new Promise((r) => {
      img.addEventListener('load', r, { once: true });
      img.addEventListener('error', r, { once: true });
    }))));
    await Promise.all(imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : null)));
    await document.fonts.ready;
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
  await advance(page);
}

/**
 * The content area: PageShell's `<main data-page-shell>` that holds `anchor` (an
 * element only the page itself draws), or, for anything outside a PageShell (a
 * dialog in a portal), the top-level branch of <body> that holds it. The site
 * header, BackBar, footer, loader and floating widgets are other branches, so
 * this needs neither their markup nor their size. Since story 2.1 the frame
 * renders inside the route, next to `<main>` rather than beside it under
 * <body>: everything beside the path from <body> down to the content root is
 * hidden for the capture (the other <body> branches too), so a fixed header can't
 * paint over the top of the content. `<main>` has no box of its own (no class
 * with frame "none"), so it is the same box the body branch was.
 * Returns a locator for the content root.
 */
export async function contentArea(page, anchor) {
  await anchor.first().waitFor({ state: 'visible' });
  await anchor.first().evaluate((el) => {
    let top = el;
    while (top.parentElement && top.parentElement !== document.body) top = top.parentElement;
    const root = el.closest('[data-page-shell]') || top;
    for (const attr of ['data-gate-content', 'data-gate-path']) {
      document.querySelectorAll(`[${attr}]`).forEach((n) => n.removeAttribute(attr));
    }
    root.setAttribute('data-gate-content', '');
    for (let n = root.parentElement; n && n !== document.body; n = n.parentElement) n.setAttribute('data-gate-path', '');
    if (!document.getElementById('gate-hide-chrome')) {
      // Everything beside the path from <body> down to the content root, even a
      // part that mounts later (the WhatsApp button coming back after a sheet).
      const style = document.createElement('style');
      style.id = 'gate-hide-chrome';
      style.textContent = ':is(body, [data-gate-path]) > :not([data-gate-path], [data-gate-content]) { visibility: hidden !important; }';
      document.head.appendChild(style);
    }
  });
  return page.locator('[data-gate-content]');
}

/**
 * Linux only: toHaveScreenshot options that paint over the therapist cards'
 * concern-chip rows (TherapistCard's `[data-marquee]` row, on Home and the ad
 * landing) with one flat colour. The row is a script-driven marquee that eases
 * to a stop on rAF; on Linux Chromium its sub-pixel position still lands
 * differently between runs (~1,170 px on Home @ 390, x86-64 and arm64 alike),
 * while macOS is stable run after run. Everything else on the card, and the
 * row's box itself, is still compared at 0 px. macOS gets no options at all, so
 * its capture and baselines are exactly what they were. Since 17 Dec the row
 * does not move under reduced motion; the mask stays until Linux is shown
 * stable without it.
 */
export function platformScreenshotOptions(page) {
  if (process.platform !== 'linux') return {};
  return { mask: [page.locator('[data-marquee]')], maskColor: '#FF00FF' };
}

/**
 * Story 3.1's own state shots (FAQ toggle, Clinical tab) mask the cards' portrait
 * ring. Its drawing is a known flake (two drawings, 83 px at most 3 levels, since
 * d2cdb93) whose fix is held (H17); these shots test the states, not the ring.
 * The selector is the ring's image, the same before and after Home moved. Every
 * shot that existed before 3.1 keeps the ring. Mask colour as on Linux.
 */
export function ringMaskedOptions(page) {
  const base = platformScreenshotOptions(page);
  return {
    ...base,
    mask: [...(base.mask || []), page.locator('img[src="/design/card2/ring.svg"]')],
    maskColor: '#FF00FF',
  };
}

