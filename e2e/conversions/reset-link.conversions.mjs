// Story 5.10: the token of the password email's link, and the password chosen with it, are
// in the one request that needs them and nowhere else. On this suite's build, where
// PostHog (to a stand-in on this machine), Google and Meta are on with made-up ids and both
// consents are given. Everything the browser sends, logs, stores and remembers is written
// down while the link is opened, refused, unanswered, used, opened again and reloaded.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { startJourney } from '../journeys/support/journey.mjs';
import { posthogLog } from './posthog-stub.mjs';
import { stubVendors } from './vendor-stubs.mjs';

const TOKENS = ['made-up-token-0123456789abcdef', 'second-made-up-token-456789'];
const PASSWORD = 'Made-up-Pa55!';
const SECRETS = [...TOKENS, PASSWORD];
const RESET = 'POST /auth/reset-password';

test.describe.configure({ mode: 'serial' }); // the PostHog stand-in has one log
// PostHog records nothing from a browser that says it is automated.
test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Resetlink/1' }); // the last word tells this test's PostHog requests and events

for (const slowStyles of [false, true]) {
  test(`the token and the password go into their one request only${slowStyles ? ', with slow style sheets' : ''}`, async ({ page, context, baseURL }) => {
    await posthogLog.clear();
    const logged = [];
    const requests = [];
    page.on('console', (m) => logged.push(m.text()));
    page.on('pageerror', (e) => logged.push(String(e.stack)));
    page.on('request', (r) => requests.push(r));
    const overrides = {};
    const { api } = await startJourney(page, { baseURL, overrides });
    const vendors = await stubVendors(page);
    // As assessments-private does: Playwright loses the keepalive request behind this 308.
    await page.route(/\/posthog\/e\/(\?|$)/, (route) => route.continue({ url: route.request().url().replace('/posthog/e/', '/posthog/e') }));
    // The style sheets stand before the head script and hold it up; the bundles do not wait.
    if (slowStyles) await page.route(/\.css(\?|$)/, async (route) => { await new Promise((r) => { setTimeout(r, 1500); }); await route.continue(); });
    await page.addInitScript((at) => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
      localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: true, version: 'v2', at }));
      // Every address the site itself asks the browser to remember.
      window.__addresses = [];
      for (const how of ['pushState', 'replaceState']) {
        const real = History.prototype[how];
        History.prototype[how] = function record(state, title, url) {
          window.__addresses.push([how, JSON.stringify(state), String(url)]);
          return real.call(this, state, title, url);
        };
      }
    }, FIXED_NOW_MS);
    const events = async (name) => (await posthogLog.events()).filter((e) => e.event === name && JSON.stringify(e).includes('Resetlink'));
    const cdp = await context.newCDPSession(page);

    /** Everywhere a secret could have been left in the browser. */
    const left = async () => {
      const inPage = await page.evaluate(() => {
        const globals = Object.getOwnPropertyNames(window).map((k) => {
          try { const v = window[k]; return [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]; } catch { return [k, '']; }
        });
        // The two fields hold what was typed, in their `value` too (React's way, as in every form).
        const html = document.documentElement.cloneNode(true);
        html.querySelectorAll('[data-email-panel] input[placeholder$="new password" i]').forEach((i) => i.removeAttribute('value'));
        return JSON.stringify([
          window.location.href, document.URL, document.referrer, document.title, document.cookie, window.name, history.state,
          { ...localStorage }, { ...sessionStorage }, window.__addresses, globals, window.dataLayer?.map((x) => JSON.stringify(x)),
          window.navigation?.entries().map((e) => [e.url, JSON.stringify(e.getState() ?? null)]),
          [window.navigation?.activation?.entry?.url, window.navigation?.activation?.from?.url, window.navigation?.currentEntry?.url],
          html.outerHTML,
          performance.getEntries().map((e) => e.name),
        ]);
      });
      // `userTypedURL`, the browser's own note of what it was told to open, keeps the link: no page can read or change it.
      const { entries } = await cdp.send('Page.getNavigationHistory');
      entries.forEach((e) => { delete e.userTypedURL; });
      return [inPage, JSON.stringify(await context.cookies()), JSON.stringify(entries)].join('\n');
    };
    const clean = async (when) => {
      const text = await left();
      for (const secret of SECRETS) expect(text, when).not.toContain(secret);
    };
    const panel = page.locator('[data-email-panel]');
    const submit = async (answer) => {
      overrides[RESET] = answer;
      await panel.getByRole('button', { name: 'Reset Password' }).click();
    };

    await page.goto(`/login?next=%2Ffaq#reset=${TOKENS[0]}`);
    const field = panel.getByPlaceholder('New password', { exact: true });
    await expect(field).toBeVisible();
    await clean('opened');
    // The entry the page was opened with: a clean address, and the key that Next.js compares.
    expect(await page.evaluate(() => [window.navigation.activation.entry.url, window.navigation.activation.entry.key === window.navigation.currentEntry.key || window.navigation.entries().some((e) => e.key === window.navigation.activation.entry.key)]))
      .toEqual([`${baseURL}/login?next=%2Ffaq`, true]);
    // A reload loses the link; the mark that asks for it again has no secret.
    await page.reload();
    await expect(panel.getByText('Please open the link in your email again.')).toBeVisible();
    await clean('reloaded with the form open');
    await page.goto(`/login?next=%2Ffaq#reset=${TOKENS[0]}`);
    await expect(field).toBeVisible();
    await clean('opened again');
    await expect.poll(async () => (await events('$pageview')).length, { timeout: 30_000 }).toBeGreaterThan(0);

    // Typed in plain sight: a text field, which PostHog may look at more closely.
    for (let i = 0; i < 2; i += 1) await panel.getByRole('button', { name: '👁️' }).first().click();
    for (const name of ['New password', 'Confirm new password']) {
      await panel.getByPlaceholder(name, { exact: true }).fill(PASSWORD);
      await panel.getByPlaceholder(name, { exact: true }).blur();
    }
    await submit((ctx) => ctx.raw(400, { success: false, message: `Refused ${TOKENS[0]}`, error: ['Too common', `Not ${PASSWORD}`] }));
    await expect(panel.getByRole('alert')).toContainText('Too common');
    await clean('refused, by an answer that repeats both');
    await submit((ctx) => ctx.raw(504, `<html>${TOKENS[0]}</html>`));
    await expect(panel.getByRole('alert')).toContainText('may already be saved');
    await clean('no answer');

    // An error on the page with its address in it, which PostHog and the error reports take up.
    await page.evaluate(() => { queueMicrotask(() => { throw new Error(`Failed at ${window.location.href}`); }); });
    await expect.poll(async () => (await events('$exception')).length, { timeout: 20_000 }).toBeGreaterThan(0);

    // A second link in the same tab, used.
    await page.evaluate((hash) => { window.location.hash = hash; }, `#reset=${TOKENS[1]}`);
    await expect(field).toHaveValue('');
    await clean('a second link');
    await field.fill(PASSWORD);
    await panel.getByPlaceholder('Confirm new password').fill(PASSWORD);
    await submit((ctx) => ctx.raw(200, { success: true, message: 'ok' }));
    await expect(panel.getByPlaceholder('Password', { exact: true })).toBeVisible();
    await clean('used');

    // Time for the timers of PostHog and the tags, then away, back, and a reload.
    await page.waitForTimeout(4000);
    await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
    await expect.poll(async () => (await events('$pageleave')).length).toBeGreaterThan(0);
    await page.goto('/faq'); // a page the Meta pixel may be on, as /login is not
    await expect.poll(() => vendors.meta('PageView').length).toBeGreaterThan(0);
    await page.waitForTimeout(2000);
    await clean('the next page');
    await page.goBack();
    await expect(page).toHaveURL(`${baseURL}/login?next=%2Ffaq`);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
    await expect(panel).toHaveCount(0);
    await page.waitForTimeout(2000);
    await clean('reloaded');

    // What was sent: three requests with a token and the password, in their bodies.
    const all = await Promise.all(requests.map(async (r) => ({
      own: r.method() === 'POST' && new URL(r.url()).pathname === '/api/auth/reset-password',
      body: r.postData() || '',
      rest: [r.method(), decodeURIComponent(r.url()), JSON.stringify(await r.allHeaders().catch(() => r.headers()))].join('\n'),
    })));
    expect(all.filter((r) => r.own).map((r) => JSON.parse(r.body)))
      .toEqual([TOKENS[0], TOKENS[0], TOKENS[1]].map((token) => ({ token, newPassword: PASSWORD })));
    expect(all.length).toBeGreaterThan(30);
    for (const r of all) for (const secret of SECRETS) expect(r.rest + (r.own ? '' : r.body)).not.toContain(secret);

    // What was received by the stand-ins (their logs hold unzipped bodies), and the console.
    const posthog = await posthogLog.requests();
    expect(posthog.filter((r) => r.headers['user-agent']?.includes('Resetlink')).length).toBeGreaterThan(3);
    expect(vendors.pageViews().length).toBeGreaterThan(0);
    const heard = [posthog.map((r) => r.text), vendors.log.map((r) => r.text), logged, api.requests.filter((r) => r.path !== '/auth/reset-password').map((r) => JSON.stringify(r))].flat().join('\n');
    expect(heard).toContain('/login');
    for (const secret of SECRETS) expect(heard).not.toContain(secret);
  });
}
