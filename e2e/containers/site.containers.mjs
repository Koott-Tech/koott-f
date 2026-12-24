// Criteria 3, 4 and 5 of story 1.3 on the running stack: the commits, no way out, the visitor's
// country from either host, a therapist's edit without a build, and no personal data in what the
// server draws. No width matters here, so they run once.
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { API, SITE, inContainer, rows, settings } from './stack.mjs';

test.beforeEach(({}, info) => { test.skip(info.project.name !== '390', 'the same at every width'); });

const LIST = '/book-malayali-psychologists'; // the public list of therapists
const ADMIN = 'admin@example.test';
const text = async (path, headers = {}) => { const r = await fetch(`${SITE}${path}`, { headers }); expect(r.status, path).toBe(200); return r.text(); };

test('/health of the site and of the API say the commits the images were built from', async () => {
  const label = (image) => execFileSync('docker', ['image', 'inspect', '--format', '{{index .Config.Labels "org.opencontainers.image.revision"}}', image], { encoding: 'utf8' }).trim();
  for (const [url, image] of [[`${SITE}/health`, 'koott-f-image:whole-local'], [`${API}/health`, 'koott-b-image:whole-local']]) {
    const { commit } = await (await fetch(url)).json();
    expect(commit, url).toMatch(/^[0-9a-f]{7}$/);
    expect(commit, url).toBe(label(image).slice(0, 7));
  }
});

test('the site, the API and the worker have no way out', () => {
  const ask = "Promise.all(['https://api.razorpay.com/v1/x', 'https://www.koott.in', 'https://1.1.1.1'].map((u) => fetch(u, { signal: AbortSignal.timeout(4000) }).then(() => 'answered', () => 'nothing'))).then((a) => console.log(a.join()))";
  expect(inContainer('site', 'node', '-e', ask)).toBe('nothing,nothing,nothing'); // the site does not trust the stand-in's certificate
  for (const service of ['api', 'worker']) expect(inContainer(service, 'node', '-e', ask), service).toBe('answered,nothing,nothing');
});

test("/api/geo answers from CloudFront's headers, from Vercel's, or with nulls", async () => {
  const geo = async (headers) => (await fetch(`${SITE}/api/geo`, { headers })).json();
  const cloudfront = { 'cloudfront-viewer-country': 'IN', 'cloudfront-viewer-city': 'Kochi' };
  const vercel = { 'x-vercel-ip-country': 'AE', 'x-vercel-ip-city': 'Abu%20Dhabi' };
  expect(await geo(cloudfront)).toEqual({ country: 'IN', city: 'Kochi' });
  expect(await geo(vercel)).toEqual({ country: 'AE', city: 'Abu Dhabi' });
  expect(await geo({ ...vercel, ...cloudfront })).toEqual({ country: 'IN', city: 'Kochi' });
  expect(await geo({})).toEqual({ country: null, city: null });
});

test("a therapist edited through the API shows on the public list, with no build", async () => {
  test.setTimeout(240_000);
  const soon = { timeout: 45_000 }; // the worker looks every 20 s
  const login = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify({ email: ADMIN, password: settings.SAMPLE_PASSWORD }) });
  expect(login.status).toBe(200);
  const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const [{ id, first_name: before }] = rows("select id, first_name from psychologists where slug = 'esha-sample'");
  const save = async (name) => {
    const r = await fetch(`${API}/admin/psychologists/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: SITE, cookie }, body: JSON.stringify({ first_name: name }) });
    expect(r.status, await r.text()).toBe(200);
  };
  const started = () => inContainer('site', 'node', '-p', 'require("fs").readFileSync(".next/BUILD_ID", "utf8")');
  const build = started();
  const edited = `Eshamma${String.fromCharCode(...Array.from({ length: 5 }, () => 97 + Math.floor(Math.random() * 26)))}`;
  expect((await text(LIST)).includes(before)).toBe(true);
  await save(edited);
  try {
    await expect.poll(() => text(LIST).then((t) => t.includes(edited)), soon).toBe(true);
    await expect.poll(() => text('/service-page/esha-sample').then((t) => t.includes(edited)), soon).toBe(true);
    expect(started()).toBe(build);
  } finally { await save(before); }
  await expect.poll(() => text(LIST).then((t) => t.includes(edited)), soon).toBe(false);
});

test('what the server draws holds no personal data, also for somebody signed in', async () => {
  // The admin is the person here: her cookie opens every kind of page.
  const login = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify({ email: ADMIN, password: settings.SAMPLE_PASSWORD }) });
  const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  expect(cookie).toContain('koott_session=');
  const people = rows('select first_name, last_name, email, phone_number from clients').flatMap((c) => [`${c.first_name} ${c.last_name}`, c.email, c.phone_number, String(c.phone_number || '').slice(3)]);
  const personal = [...people, ADMIN, 'Made Up Admin'].filter((v) => v && v.trim().length > 5);
  for (const path of ['/', LIST, '/service-page/asha-sample', '/book/asha-sample', '/plans-pricing', '/profile', '/profile/sessions', '/profile/refunds']) {
    const html = await text(path, { cookie });
    expect(personal.filter((v) => html.includes(v)), path).toEqual([]);
  }
});
