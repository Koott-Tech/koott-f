// Phone LCP baseline (story 13.1, requirement 8; story 14.1 compares against it).
//
// Home, the therapist listing and booking, each loaded 5 times at 390 × 844 with
// phone emulation (touch, mobile viewport, DPR 3, an Android Chrome user agent),
// in a fresh browser context every time (cold cache), under two conditions:
//
//   unthrottled  this machine as it is
//   throttled    Chrome's 4× CPU slowdown + a fast-3G-like network (150 ms RTT,
//                1.6 Mbps down, 750 kbps up), set through the DevTools protocol
//
// The median of the five is the number. Written to e2e/perf/lcp-baseline.json with
// the date, the commit and the conditions.
//
// What it is: a lab number on localhost. `next start` on this machine, the
// fixed-data mock backend answering at once (its answers come through Playwright's
// routing, so the network throttle does not slow them; the app's own HTML, JS, CSS,
// images and fonts are throttled). Compare it only with another run of this script
// on the same machine. It is not what visitors on real phones and networks get.
//
// Each load is a returning visit within the browser session, as the gate and the
// journeys open pages: Home's once-per-session splash (no minimum since story
// 14.1; it waits for the therapists, capped at 8 s) already seen and the cookie
// choice already made, so the number is
// the page's own content. Booking is opened signed in as the fixture client, as
// the gate's booking reference page is (signed out it asks for a phone number first).

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { devices, test } from '@playwright/test';
import { installMockBackend } from '../support/mock/browser.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(root, 'e2e/perf/lcp-baseline.json');
const RUNS = 5;

const PHONE = {
  viewport: { width: 390, height: 844 },
  screen: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: devices['Pixel 7'].userAgent,
};

const PAGES = [
  { id: 'home', name: 'Home', path: '/' },
  { id: 'listing', name: 'Therapist listing', path: '/book-malayali-psychologists' },
  { id: 'booking', name: 'Booking', path: `/book/${THERAPIST_SLUG}`, client: true },
];

const CONDITIONS = [
  { id: 'unthrottled', label: 'No throttling (this machine)' },
  {
    id: 'throttled',
    label: '4× CPU slowdown + fast-3G-like network (150 ms RTT, 1.6 Mbps down, 750 kbps up)',
    cpu: 4,
    network: { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  },
];

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const git = (cmd) => { try { return execSync(`git ${cmd}`, { cwd: root, encoding: 'utf8' }).trim(); } catch { return null; } };

/** Record every LCP candidate; the last one before we read is the LCP. */
const observeLcp = () => {
  window.__lcp = null;
  new PerformanceObserver((list) => {
    const e = list.getEntries().at(-1);
    if (!e) return;
    const el = e.element;
    window.__lcp = {
      ms: e.startTime,
      size: e.size,
      element: el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.classList.length ? `.${[...el.classList].slice(0, 2).join('.')}` : ''}` : null,
      url: e.url ? e.url.replace(location.origin, '') : null,
    };
  }).observe({ type: 'largest-contentful-paint', buffered: true });
};

async function measureOnce(browser, baseURL, pg, cond) {
  const context = await browser.newContext({ ...PHONE, baseURL, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
  try {
    await skipSplashAndConsent(context);
    await installMockBackend(context, { appOrigin: baseURL });
    if (pg.client) await signIn(context, 'client');
    await context.addInitScript(observeLcp);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (cond.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cond.cpu });
    if (cond.network) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', cond.network);
    }
    await page.goto(pg.path, { waitUntil: 'load', timeout: 120_000 });
    await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {});
    // Give late paints (images, fonts, client data) a moment to land as candidates.
    await page.waitForTimeout(cond.cpu ? 2500 : 1000);
    const lcp = await page.evaluate(() => window.__lcp);
    if (!lcp) throw new Error(`no LCP entry for ${pg.path}`);
    return lcp;
  } finally {
    await context.close();
  }
}

const results = {};

for (const cond of CONDITIONS) {
  for (const pg of PAGES) {
    test(`${pg.name} · ${cond.id}`, async ({ browser, baseURL }) => {
      // One load first, not counted: the production server compiles nothing,
      // but its first response for a route fills Next's caches.
      await measureOnce(browser, baseURL, pg, CONDITIONS[0]);
      const runs = [];
      for (let i = 0; i < RUNS; i += 1) runs.push(await measureOnce(browser, baseURL, pg, cond));
      const ms = runs.map((r) => Math.round(r.ms));
      results[pg.id] = results[pg.id] || { name: pg.name, path: pg.path, signedIn: Boolean(pg.client) };
      results[pg.id][cond.id] = {
        medianMs: Math.round(median(ms)),
        runsMs: ms,
        lcpElement: runs.map((r) => r.element).find(Boolean) || null,
        lcpElements: [...new Set(runs.map((r) => r.element))],
        lcpUrl: runs.map((r) => r.url).find(Boolean) || null,
      };
      process.stdout.write(`  ${pg.name} · ${cond.id}: median ${results[pg.id][cond.id].medianMs} ms (${ms.join(', ')}) · ${results[pg.id][cond.id].lcpElements.join(' | ')}\n`);
    });
  }
}

test.afterAll(async ({ browser }) => {
  if (Object.keys(results).length !== PAGES.length) return; // a partial run (-g) keeps the last baseline
  const dirty = git('status --porcelain --untracked-files=no -- src public');
  const out = {
    what: 'Phone LCP baseline (story 13.1, requirement 8): median of 5 cold loads per page and condition.',
    caveat: 'Lab number on localhost: next start on this machine with the fixed-data mock backend (no real network or backend). Compare only with another run of npm run perf:lcp on the same machine; it is not field data.',
    measuredAt: new Date().toISOString(),
    commit: git('rev-parse --short HEAD'),
    appSourceChangedSinceCommit: Boolean(dirty),
    machine: `${process.platform} ${process.arch}, node ${process.version}`,
    browser: `chromium ${browser.version()}`,
    device: { width: PHONE.viewport.width, height: PHONE.viewport.height, deviceScaleFactor: PHONE.deviceScaleFactor, mobile: true, touch: true },
    visit: 'Returning visit within the session: splash already seen, cookie choice made. Booking signed in as the fixture client. Fresh browser context (cold cache) per load; one uncounted warm-up load per page.',
    runsPerPage: RUNS,
    conditions: Object.fromEntries(CONDITIONS.map((c) => [c.id, c.label])),
    pages: results,
  };
  fs.writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
  process.stdout.write(`\n[lcp] baseline written to ${path.relative(root, OUT)}\n`);
});
