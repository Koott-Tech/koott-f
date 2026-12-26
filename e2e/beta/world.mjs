// What the beta's journeys share: the made-up people, the API as each of them, a visitor's view of
// the free times, and `undo`, which puts back what a journey changed, also when it fails halfway.
import fs from 'node:fs';
import { test as base, expect } from '@playwright/test';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { passwordFor } from '../seo/password.mjs';
import { readSettings } from './settings.mjs';

export { expect };
export const settings = readSettings();
const { site, api, password, sitePassword, people, standIn } = settings;

// The admin's "What's new", so that its first-visit intro counts as seen.
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8').match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const CHECKOUT_JS = 'https://checkout.razorpay.com/v1/checkout.js';
const cookies = new Map(); // in this process only

/** One request, never sent on by a redirect. An error says which call and what came, and no more. */
async function ask(base_, method, path, { cookie, body, headers } = {}) {
  let answer;
  try {
    answer = await fetch(`${base_}${path}`, {
      method, redirect: 'manual', signal: AbortSignal.timeout(30_000), body,
      headers: { ...headers, ...(cookie && { cookie }), ...(method !== 'GET' && { origin: site }) },
    });
  } catch { throw new Error(`${method} ${path.split('?')[0]}: no answer.`); }
  return answer;
}

/** The cookie of a made-up person ('admin', 'therapist', ...; '' for a visitor). Signed in once a run. */
async function cookieOf(who) {
  if (!who) return undefined;
  if (!cookies.has(who)) {
    const answer = await ask(api, 'POST', '/auth/login', { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: people[who], password }) });
    if (!answer.ok) throw new Error(`${people[who]} cannot sign in (${answer.status}). Is this person on this site, with this password?`);
    cookies.set(who, answer.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '));
  }
  return cookies.get(who);
}

/** The API as `who`: what it answers in `data`, or an error with the number it answered. */
export async function as(who, method, path, body) {
  const form = body instanceof FormData;
  const answer = await ask(api, method, path, {
    cookie: await cookieOf(who), body: body === undefined || form ? body : JSON.stringify(body), headers: body === undefined || form ? {} : { 'content-type': 'application/json' },
  });
  const said = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error(`${method} ${path.split('?')[0]} as ${who || 'a visitor'}: ${answer.status} ${said.message || ''}`);
  return said.data ?? said;
}

/** What the site's own address of a private file answers `who`: { status, link }. Never print `link`. */
export async function openFile(who, path) {
  if (!/^\/api\/files\/[\w-]+\/[\w.%-]+$/.test(path)) throw new Error('This is not the address of a private file.');
  const first = await ask(site, 'GET', path, { headers: passwordFor(site, site, sitePassword) });
  if (first.status !== 307) return { status: first.status };
  // The site may send it to its own API and nowhere else.
  const next = new URL(first.headers.get('location'), site);
  if (next.origin !== new URL(api).origin || next.pathname !== path) throw new Error('The site sent a private file\'s address to somebody else than its API.');
  const answer = await ask(next.origin, 'GET', next.pathname, { cookie: await cookieOf(who) });
  return { status: answer.status, link: answer.headers.get('location') };
}

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// ── Days, in India ───────────────────────────────────────────────────────────────────────────
/** India's date, `plus` days from now: { iso: '2027-01-04', long: '4 January', short: '4 Jan' } */
export function day(plus) {
  const iso = new Date(Date.now() + 330 * 60_000 + plus * 864e5).toISOString().slice(0, 10);
  const words = (month) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month }).format(new Date(iso));
  return { iso, long: words('long'), short: words('short').replace('Sept', 'Sep') };
}
/** '3:00 PM' → '15:00' */
export function hour24(time) {
  const [, h, m, half] = /^(\d{1,2}):(\d{2}) ([AP]M)$/i.exec(time);
  return `${String((Number(h) % 12) + (half.toUpperCase() === 'PM' ? 12 : 0)).padStart(2, '0')}:${m}`;
}

/** The therapist's own row: { id, first_name, last_name, slug, ... } */
export const therapist = () => as('therapist', 'GET', '/psychologists/profile');

/**
 * The free times a visitor is offered, asked as the booking page asks: { '2027-01-04': ['10:00 AM', ...] },
 * days `from` to `to` from now. Not from .../range, whose answer koott-b keeps for ten minutes.
 */
export async function freeTimes(therapistId, from, to = from) {
  const { days } = await as('', 'GET', `/availability/public/psychologist/${therapistId}/slots?startDate=${day(from).iso}&endDate=${day(to).iso}&type=individual`);
  return Object.fromEntries(days.map((d) => [d.date, d.slots.map((s) => s.displayTime)]));
}

/** The first day from `from` on that has `least` free times (and the day after it too, if `next`). */
export async function freeDay(therapistId, { from = 3, least = 1, next = false } = {}) {
  const free = await freeTimes(therapistId, from, from + 15);
  const has = (n) => (free[day(n).iso] || []).length >= least;
  for (let n = from; n < from + 15; n += 1) if (has(n) && (!next || has(n + 1))) return { plus: n, ...day(n), times: free[day(n).iso], nextTimes: free[day(n + 1).iso] || [] };
  throw new Error('The therapist has no day free for this in the next two weeks. Give free hours in /psychologist/availability, or name another BETA_THERAPIST.');
}

// ── In the browser ───────────────────────────────────────────────────────────────────────────
/** Typed without Playwright's fill(), which repeats the value in the log of a step that fails. */
async function typeSecret(field, value) {
  await field.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

/** Signs in as a person does: "Try another way" twice, email and password. Ends on `next`. */
export async function signIn(page, who, next) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  const sheet = page.locator('[data-login-page]');
  const email = page.getByPlaceholder('Email', { exact: true });
  await expect(async () => {
    if (!await email.isVisible()) await sheet.getByRole('button', { name: 'Try another way' }).click({ timeout: 2000 });
    await expect(email).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await email.fill(people[who]);
  await typeSecret(page.getByPlaceholder('Password', { exact: true }), password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await page.waitForURL((url) => url.origin === site && url.pathname === next.split('?')[0]);
}

/** For what cannot be tried on this site, said in the run's own lines and not passed over in silence. */
export const notChecked = (what) => console.log(`  NOT CHECKED: ${what}`);

/**
 * `page`: a returning visitor; `razorpay`: the windows that were opened. Before one opens, its key is
 * looked at in the page itself, so a live key opens none. On localhost the stand-in pays.
 * `undo(what, fn)`: called before the change it takes back. All run at the end, last first, whatever
 * happened, and each that fails is named.
 */
export const test = base.extend({
  page: async ({ page }, run) => {
    await skipSplashAndConsent(page);
    await page.addInitScript((version) => { try { localStorage.setItem('koott.admin.whatsNew.intro', version); } catch { /* storage blocked */ } }, WHATS_NEW_VERSION);
    await run(page);
  },
  razorpay: async ({ page }, run) => {
    const windows = [];
    await page.exposeFunction('__razorpayOpens', async (o) => { windows.push(o); });
    await page.addInitScript(() => {
      let shown;
      Object.defineProperty(window, 'Razorpay', {
        configurable: true,
        get: () => shown,
        // Razorpay's own object in every way, but nothing is made of it before the key was looked at.
        set: (real) => {
          shown = new Proxy(real, { construct(target, [o, ...rest]) {
            window.__razorpayOpens({ key: o.key, order_id: o.order_id, amount: o.amount, currency: o.currency });
            if (!/^rzp_test_/.test(String(o.key))) throw new Error('Not a test key: no window is opened.');
            return Reflect.construct(target, [o, ...rest]);
          } });
        },
      });
    });
    if (standIn) {
      await page.exposeFunction('__payAtRazorpay', async (order) => (await ask(standIn, 'POST', '/pay', { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ order_id: order }) })).json());
      await page.route(CHECKOUT_JS, (route) => route.fulfill({ contentType: 'application/javascript', body: `window.Razorpay = class { constructor(o) { this.o = o; } on() { return this; } close() {} open() { window.__payAtRazorpay(this.o.order_id).then((a) => this.o.handler(a)); } };` }));
    }
    await run(windows);
  },
  undo: async ({}, run) => {
    const steps = [];
    await run((what, fn) => steps.push({ what, fn }));
    const left = [];
    for (const { what, fn } of steps.reverse()) {
      try { await fn(); } catch (error) { left.push(`${what} (${error.message.split('\n')[0]})`); }
    }
    if (left.length) throw new Error(`NOT PUT BACK, do it by hand: ${left.join('; ')}`);
  },
});
