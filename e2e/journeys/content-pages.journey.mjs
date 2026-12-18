// The content pages (story 6.1): About v3, FAQ, Contact and the legal pages.
//
// As the server sends them (JavaScript off): every 6.1 entry of the E6 parity
// fixture (live koott.in's title, description, canonical, h1, Open Graph,
// Twitter, structured data; redirects followed) at zero differences; each page
// on its new frame with one h1; the same HTML with and without the session
// cookie (no page reads it).
// From the editor: with the mock's editedFaq / editedAbout switches on (and the
// `pages` tag expired through POST /api/revalidate, as a publish hook would),
// /faq and /about-us show the published words; switched off, the built-in ones.
// About at 390 and 1280: under reduced motion the gallery stands still and the
// founder's letter has its words as alt text; with motion on the gallery runs
// and stops while the pointer is over it or it has focus; axe on the page.
// FAQ, Contact and the four legal pages at 390 and 1280: one h1 and axe.
// Contact: an empty phone shows its line and sends nothing; a sent enquiry's
// body is today's (the keys and their order). The relay's 429 and failure
// lines are public-forms.journey.mjs's.
// 6.2 adds its 277 entries (/blog, 86 categories, 165 /post/<slug>, served at
// that path since D6.1, 25 author pages) at zero differences, from the journeys'
// mock (its blog falls back to koott.in's recorded posts, categories and
// authors), and a sample of them on the new frame with one h1 and the post's
// text in the server's HTML. 6.3 adds its 15 (/jobs and 9 roles; /event-list,
// served at live's own path since D6.1, and /workshops, one 308 to it; 3
// /event-details/<slug>, served at that path) at zero differences, the old
// addresses' single 308 hops, and the two pages' server HTML the same with and
// without the session.

import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { LANDING_ALIASES } from '../seo/expectations.mjs';
import { extractParity, parityDiffs } from '../seo/parity.mjs';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { EDITED_ABOUT, EDITED_FAQ } from '../support/mock/fixtures/site.mjs';
import { SESSION_COOKIE } from '../support/mock/session.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const FIXTURE = JSON.parse(fs.readFileSync(new URL('../seo/fixtures/content-pages-parity.json', import.meta.url), 'utf8'));
const PAGES = FIXTURE.pages.filter((p) => p.story === '6.1');
const ROOT = '[data-k-skin="dec12"]';

/** A page's server HTML from its frame's main to the footer, scripts and nonces left out. */
const bodyOf = (html) => {
  const clean = html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/\snonce="[^"]*"/g, '');
  const at = clean.indexOf('<main');
  const end = clean.indexOf('<footer', at);
  return clean.slice(at, end > at ? end : undefined);
};

test.describe.configure({ mode: 'serial' });

test('the 6.1 pages as the server sends them match the parity fixture (live koott.in)', async ({ request }) => {
  expect(PAGES.map((p) => p.url)).toEqual([
    '/about-us', '/faq', '/get-in-touch', '/privacy-policy', '/terms-and-conditions', '/refund-policy',
    '/therapy-agreement', '/agreement', '/refundpolicy',
  ]);
  const diffs = [];
  for (const want of PAGES) {
    const res = await request.get(want.url);
    if (res.status() !== 200) { diffs.push(`${want.url}: status ${res.status()}`); continue; }
    if (new URL(res.url()).pathname !== want.landing) diffs.push(`${want.url}: landed on ${new URL(res.url()).pathname}; fixture ${want.landing}`);
    const held = want.held || {};
    for (const d of parityDiffs(want, extractParity(await res.text()))) {
      if (!Object.keys(held).some((field) => d.startsWith(`${field}:`))) diffs.push(`${want.url} ${d}`);
    }
  }
  expect(diffs, 'differences from the parity fixture').toEqual([]);
});

test('the 6.2 pages (the blog) as the server sends them match the parity fixture (live koott.in)', async ({ request }) => {
  test.setTimeout(600_000);
  const blog = FIXTURE.pages.filter((p) => p.story === '6.2');
  expect(blog).toHaveLength(277);
  const diffs = [];
  for (const want of blog) {
    const res = await request.get(want.url);
    if (res.status() !== 200) { diffs.push(`${want.url}: status ${res.status()}`); continue; }
    if (new URL(res.url()).pathname !== want.landing) diffs.push(`${want.url}: landed on ${new URL(res.url()).pathname}; fixture ${want.landing}`);
    const held = want.held || {};
    for (const d of parityDiffs(want, extractParity(await res.text()))) {
      if (!Object.keys(held).some((field) => d.startsWith(`${field}:`))) diffs.push(`${want.url} ${d}`);
    }
  }
  expect(diffs, 'differences from the parity fixture').toEqual([]);
});

test('the 6.3 pages (careers and events) as the server sends them match the parity fixture (live koott.in)', async ({ request }) => {
  const pages = FIXTURE.pages.filter((p) => p.story === '6.3');
  expect(pages).toHaveLength(15);
  const aliasOf = Object.fromEntries(Object.entries(LANDING_ALIASES).map(([landing, live]) => [live, landing]));
  const diffs = [];
  for (const fixture of pages) {
    // A landing path standing for another live URL (LANDING_ALIASES; none since D6.1).
    const moved = aliasOf[fixture.landing];
    const want = moved ? { ...fixture, landing: moved, canonical: moved, og: { ...fixture.og, url: moved } } : fixture;
    const res = await request.get(want.url);
    if (res.status() !== 200) { diffs.push(`${want.url}: status ${res.status()}`); continue; }
    if (new URL(res.url()).pathname !== encodeURI(want.landing) && decodeURIComponent(new URL(res.url()).pathname) !== want.landing) {
      diffs.push(`${want.url}: landed on ${new URL(res.url()).pathname}; fixture ${want.landing}`);
    }
    const held = want.held || {};
    for (const d of parityDiffs(want, extractParity(await res.text()))) {
      if (!Object.keys(held).some((field) => d.startsWith(`${field}:`))) diffs.push(`${want.url} ${d}`);
    }
  }
  expect(diffs, 'differences from the parity fixture').toEqual([]);
});

test('the 6.3 old addresses take exactly one 308 each', async ({ request }) => {
  const hops = [
    ['/career', '/jobs'],
    ['/career/e2e-consultant-psychologist', '/jobs/e2e-consultant-psychologist'],
    // D6.1 (decision U1): the old koott-f paths 308 to koott.in's own.
    ['/events', '/event-list'],
    ['/workshops', '/event-list'],
    ['/events/pre-marital-workshop-march', '/event-details/pre-marital-workshop-march'],
    ['/blog/adult-adhd-test', '/post/adult-adhd-test'],
    ['/therapy-agreement', '/agreement'],
    ['/refund-policy', '/refundpolicy'],
  ];
  for (const [from, to] of hops) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(308);
    expect(new URL(res.headers().location, 'http://x').pathname, from).toBe(to);
    const next = await request.get(to, { maxRedirects: 0 });
    expect(next.status(), `${to} answers itself`).toBe(200);
  }
});

test('/jobs and /event-list wear the new frame, keep one h1 and send the same HTML signed in or not', async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  for (const [path, h1] of [['/jobs', 'Careers at Koott'], ['/event-list', 'Upcoming Mental Health Workshops'], ['/jobs/e2e-consultant-psychologist', 'Consultant Psychologist']]) {
    await test.step(path, async () => {
      expect((await page.goto(path)).status()).toBe(200);
      await expect(page.locator(ROOT)).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      const plain = await (await request.get(path)).text();
      const withCookie = await (await request.get(path, { headers: { cookie: `${SESSION_COOKIE}=e2e-token` } })).text();
      expect(bodyOf(withCookie)).toBe(bodyOf(plain));
    });
  }
  await context.close();
});

test('the 6.2 pages wear the new frame, keep one h1 (live\u2019s) and carry the post in the server HTML', async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  const WORDMARK_LINE = 'കൂട്ടക്ഷരങ്ങൾ Mental Health Updates for Kerala';
  const sample = [
    ['/blog', WORDMARK_LINE],
    ['/blog/categories/adhd', WORDMARK_LINE],
    ['/post/adult-adhd-test', null],
    ['/members-area/4e860a11-2ebd-425b-a82d-5d5759d7d67422890/profile', 'Thejaswini M R'],
  ];
  for (const [path, h1] of sample) {
    await test.step(path, async () => {
      expect((await page.goto(path)).status()).toBe(200);
      await expect(page.locator(ROOT)).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      if (h1) await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    });
  }
  await test.step('a recorded post: its text is in the HTML, not painted in later', async () => {
    const want = FIXTURE.pages.find((p) => p.landing === '/post/adult-adhd-test');
    const html = await (await request.get('/post/adult-adhd-test')).text();
    expect(html).toContain(want.h1);
    await page.goto('/post/adult-adhd-test');
    expect((await page.locator('[data-page="blog-post"] p').allTextContents()).join(' ').length).toBeGreaterThan(200);
  });
  await context.close();
});

test('the 6.1 pages wear the new frame, keep one h1 and send the same HTML signed in or not', async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/about-us', '/faq', '/get-in-touch', '/privacy-policy', '/terms-and-conditions', '/refundpolicy', '/agreement']) {
    await test.step(path, async () => {
      expect((await page.goto(path)).status()).toBe(200);
      await expect(page.locator(ROOT)).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      const plain = await (await request.get(path)).text();
      const withCookie = await (await request.get(path, { headers: { cookie: `${SESSION_COOKIE}=e2e-token` } })).text();
      expect(bodyOf(withCookie)).toBe(bodyOf(plain));
    });
  }
  await test.step('/refundpolicy: live’s h1', async () => {
    await page.goto('/refundpolicy');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cancellation, Refund & Rescheduling Policy');
  });
  await test.step('/about-us: live’s mission h1 (visually hidden); the founder’s letter carries its words', async () => {
    await page.goto('/about-us');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Our mission is to make mental health care feel closer, calmer, and more human');
    await expect(page.getByRole('img', { name: /^Dear friend, Koott didn’t begin as a business idea\./ })).toHaveCount(1);
    await expect(page.getByText('32K')).toHaveCount(2); // the faded numeral and its words for screen readers
  });
  await context.close();
});

/** Publish (on) or withdraw (off) the mock's edited FAQ and About, then expire `pages`. */
async function publishEdits(request, on) {
  const sw = await request.put(`${MOCK_ORIGIN}/__switch`, { data: { editedFaq: on, editedAbout: on } });
  expect(sw.ok()).toBe(true);
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['pages'] } });
  expect(r.status()).toBe(200);
  await expect.poll(async () => (await (await request.get('/faq')).text()).includes(EDITED_FAQ.items[0].q), { timeout: 30_000 }).toBe(on);
  await expect.poll(async () => (await (await request.get('/about-us')).text()).includes(EDITED_ABOUT.mission.title), { timeout: 30_000 }).toBe(on);
}

test('FAQ and About show what staff published, and their own words again once withdrawn', async ({ page, baseURL, request }) => {
  await startJourney(page, { baseURL });
  try {
    await publishEdits(request, true);
    await test.step('/faq: the published intro and questions; a row with no answer left out', async () => {
      await page.goto('/faq');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently Asked Questions');
      await expect(page.getByText(EDITED_FAQ.intro.lead)).toBeVisible();
      await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveCount(2);
      await page.getByRole('button', { name: EDITED_FAQ.items[0].q }).click();
      await expect(page.getByText(EDITED_FAQ.items[0].a)).toBeVisible();
      await expect(page.getByText(EDITED_FAQ.items[2].q)).toHaveCount(0);
    });
    await test.step('/about-us: the published mission line and team heading; the h1 stays live’s; the unsafe photo left out', async () => {
      await page.goto('/about-us');
      await expect(page.getByText(EDITED_ABOUT.mission.title)).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: EDITED_ABOUT.leadership.title })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Our mission is to make mental health care feel closer, calmer, and more human');
      await expect(page.getByText(EDITED_ABOUT.story.title)).toHaveCount(0);
      await expect(page.locator('img[src^="javascript:"]')).toHaveCount(0);
    });
  } finally {
    await publishEdits(request, false);
  }
  await page.goto('/about-us');
  await expect(page.getByText('Our mission is to make mental health care feel closer, calmer and more human.')).toBeVisible();
});

for (const width of [390, 1280]) {
  test.describe(`About at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`About under reduced motion at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/about-us');
      const gallery = page.getByRole('region', { name: 'Photos from Koott' });
      await expect(gallery).toBeVisible();
      await test.step('the gallery stands still', async () => {
        const names = await gallery.locator('.km-loop-marquee').evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
        expect(names).toEqual(['none', 'none']);
      });
      await test.step('the numbers show their final values', async () => {
        const stats = page.getByRole('region', { name: 'Koott in numbers' });
        await stats.scrollIntoViewIfNeeded();
        await expect(stats.locator('[aria-hidden="true"]')).toHaveText(['32K', '103', '45+']);
      });
      await test.step('the story carousel: the pager follows the arrows', async () => {
        const story = page.locator('section[aria-labelledby="story-title"]');
        await story.scrollIntoViewIfNeeded();
        await story.getByRole('button', { name: 'Next' }).click();
        await expect(story.getByText('2 / 3')).toBeVisible();
      });
      await test.step('the company card and the join link', async () => {
        await expect(page.getByRole('link', { name: 'See open roles' })).toHaveAttribute('href', '/jobs');
        await expect(page.getByRole('region', { name: 'Koott Care Pvt Ltd' }).getByRole('link', { name: '+91 86060 40400' })).toHaveAttribute('href', 'tel:+918606040400');
      });
      await test.step('axe: About', async () => {
        const record = await scanScreen(page, `About @${width}`);
        expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
      });
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`About with motion on at ${width}`, async ({ page, baseURL }) => {
      await startJourney(page, { baseURL });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/about-us');
      const gallery = page.getByRole('region', { name: 'Photos from Koott' });
      const track = gallery.locator('.km-loop-marquee').first();
      const x = () => track.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);
      await test.step('the gallery runs', async () => {
        await expect(track).toHaveCSS('animation-name', 'km-marquee');
        const a = await x();
        await expect.poll(x, { timeout: 5_000 }).not.toBe(a);
      });
      await test.step('it stops while the pointer is over it', async () => {
        await gallery.hover();
        await expect(track).toHaveCSS('animation-play-state', 'paused');
        await page.mouse.move(1, 1);
        await expect(track).toHaveCSS('animation-play-state', 'running');
      });
      await test.step('and while it has focus', async () => {
        await gallery.focus();
        await expect(track).toHaveCSS('animation-play-state', 'paused');
      });
    });
  });
}

for (const width of [390, 1280]) {
  test.describe(`FAQ, Contact and the legal pages at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`axe on FAQ, Contact and the legal pages at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      for (const [path, name] of [
        ['/faq', 'FAQ'], ['/get-in-touch', 'Contact'], ['/privacy-policy', 'Privacy policy'],
        ['/terms-and-conditions', 'Terms'], ['/refundpolicy', 'Refund policy'], ['/agreement', 'Therapy agreement'],
      ]) {
        await test.step(name, async () => {
          await page.goto(path);
          await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
          const record = await scanScreen(page, `${name} @${width}`);
          expect(record.violations.filter((v) => !v.exception && v.impact === 'critical'), 'critical axe violations').toEqual([]);
        });
      }
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}

test('contact: an empty phone shows its line and sends nothing; a sent enquiry’s body is today’s', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  await page.goto('/get-in-touch');
  const posts = [];
  page.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/contact') posts.push(r); });
  await page.locator('#c-name').fill('Journey Visitor');
  await page.locator('#c-email').fill('contact-body@e2e.test');
  await page.locator('#c-reason').click();
  await page.getByRole('option', { name: 'General enquiry' }).click();
  await page.locator('#c-msg').fill('A test enquiry from the journeys.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Enter a 10-digit mobile number.')).toBeVisible();
  await expect(page.locator('#c-phone')).toBeFocused();
  expect(posts).toHaveLength(0);

  await page.locator('#c-phone').fill('9000000001');
  const sent = page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/contact');
  await page.getByRole('button', { name: 'Send message' }).click();
  const body = (await sent).postDataJSON();
  expect(Object.keys(body)).toEqual(['name', 'phone', 'email', 'reason', 'position', 'message', 'fileName', 'analytics']);
  expect(body).toMatchObject({
    name: 'Journey Visitor', phone: '9000000001', email: 'contact-body@e2e.test', reason: 'General enquiry', position: '', message: 'A test enquiry from the journeys.', fileName: null,
  });
  await expect(page.getByRole('status').filter({ hasText: 'Thanks — we’ll get back to you shortly.' })).toBeVisible();
});
