// What the journeys on containers share: the stack's settings and database, and a visitor whose
// Razorpay window is the stand-in's (deploy/local-stack/outside.cjs).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { expect } from '@playwright/test';
import { readSettings } from '../../deploy/local-stack/settings.mjs';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { CHECKOUT_JS } from '../journeys/support/razorpay-stub.mjs';

export const settings = readSettings(fs.readFileSync(new URL('../../deploy/local-stack/.env', import.meta.url), 'utf8'));
export const SITE = `http://localhost:${settings.SITE_PORT}`;
export const API = `http://localhost:${settings.API_PORT}/api`;
const OUTSIDE = `http://localhost:${settings.OUTSIDE_PORT}`;

/** Who books at each width (booking.containers.mjs). */
export const WHO = {
  390: { therapist: 'Asha', slug: 'asha-sample', name: 'Nila Phone', email: 'nila.phone@example.test', phone: settings.PHONE_OTP_TEST_NUMBERS.split(',')[0] },
  1280: { therapist: 'Bina', slug: 'bina-sample', name: 'Mira Laptop', email: 'mira.laptop@example.test', phone: settings.PHONE_OTP_TEST_NUMBERS.split(',')[1] },
};

const post = async (path, body) => {
  const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify(body) });
  const answer = await r.json();
  expect(r.status, `${path}: ${answer.message}`).toBe(200);
  const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  return { data: answer.data, cookie };
};

/** The cookie of the made-up admin. */
export async function adminCookie() {
  const { cookie } = await post('/auth/login', { email: 'admin@example.test', password: settings.SAMPLE_PASSWORD });
  expect(cookie).toContain('koott_session=');
  return cookie;
}

/** The cookie of a client, by her number and the test code. On a database where she has not booked yet it makes her account. */
export async function clientCookie({ phone, name, email }) {
  const first = await post('/phone-verification/verify', { phone, code: settings.PHONE_OTP_TEST_CODE });
  const { cookie } = first.data.found ? first : await post('/phone-verification/create-account', { phoneToken: first.data.token, name, email, yearOfBirth: 1990 });
  expect(cookie).toContain('koott_session=');
  return cookie;
}

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', maxBuffer: 1e8 }).trim();
export const inContainer = (service, ...command) => docker('exec', `koott-whole-local-${service}-1`, ...command);

/** Rows of the stack's database. `sql` is this folder's own text, never a page's. */
export const rows = (sql) => JSON.parse(inContainer('db', 'psql', '-U', 'postgres', '-d', 'koott', '-At', '-v', 'ON_ERROR_STOP=1', '-c', `select coalesce(json_agg(x), '[]') from (${sql}) x`));

/** What a person does at Razorpay, and what the stand-ins saw. */
export async function atRazorpay(method, path, body) {
  const r = await fetch(`${OUTSIDE}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const answer = await r.json();
  expect(r.status, `${path}: ${answer.error}`).toBe(200);
  return answer;
}

/** India's date, `plus` days from now, as the site writes it: { iso, long } */
export function day(plus) {
  const iso = new Date(Date.now() + 330 * 60000 + plus * 864e5).toISOString().slice(0, 10);
  return { iso, long: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(iso)) };
}

const CHECKOUT = `window.Razorpay = function (o) { this.o = o; };
window.Razorpay.prototype = { on() { return this; }, close() {}, open() { window.__payAtRazorpay({ key: this.o.key, order_id: this.o.order_id, amount: this.o.amount, currency: this.o.currency }).then((a) => this.o.handler(a)); } };`;

/** A returning visitor. `windows`: what each Razorpay window was opened with. `trouble`: console errors, page errors, failed calls. */
export async function visit(page) {
  const windows = [];
  const trouble = [];
  await skipSplashAndConsent(page);
  await page.exposeFunction('__payAtRazorpay', async (o) => { windows.push(o); return atRazorpay('POST', '/pay', { order_id: o.order_id }); });
  await page.route(CHECKOUT_JS, (route) => route.fulfill({ contentType: 'application/javascript', body: CHECKOUT }));
  page.on('console', (m) => { if (m.type() === 'error') trouble.push(`console: ${m.text()} ${m.location().url || ''}`); });
  page.on('pageerror', (e) => trouble.push(`page: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 500) trouble.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  return { windows, trouble };
}
