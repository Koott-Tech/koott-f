// Clients of a therapist koott.in no longer shows (story 2.4), at a phone's width and a
// computer's, on the production build with the mock backend (koott-b cf1db68's answers,
// fixtures/ownTherapists.mjs). Devika Raman is hidden and still working; Nikhil Das is
// hidden and switched off; Leena Mathew is hidden and has a stored address; Arjun Varma is shown but switched off (the `arjunOff` switch).
// Everyone is made up.
//
//   paid        My Packages → Book a session, Home's Quick rebook, and moving a session:
//               through to the end with no price on the way
//   new         Book again, Continue booking and an old link: koott-b's sentence, with
//               another therapist or the team; nothing goes to payment
//   the others  signed out, or another client: the 404 of an unknown name, byte for byte
//   kept pages  nobody's query is left in them for the next visitor
//   no answer   koott-b fails or hangs: 503 with Try again, never a 404
//   cards       no Book now, price or next time for someone shown but switched off

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { CLIENT_USER, SINGLE_UPCOMING } from '../support/mock/fixtures/client.mjs';
import { FAILS, HANGS, followUpFromPackage, heldPackage } from '../support/mock/fixtures/ownTherapists.mjs';
import {
  HIDDEN_THERAPISTS, NOT_BOOKABLE, NO_LONGER_PACKAGE, SWITCHED_OFF, THERAPIST, THERAPISTS, slugOf,
} from '../support/mock/fixtures/therapists.mjs';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { scanScreen } from './support/axe.mjs';
import { expectTicket, pickTime, reviewPart } from './support/book.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const [DEVIKA, NIKHIL, LEENA] = HIDDEN_THERAPISTS;
const BOOK = `/book/${slugOf(DEVIKA)}`;
const PROFILE = `/service-page/${slugOf(DEVIKA)}`;
const PACK = 'c0ffee00-2424-4a1b-9c08-0000000000a1';
const PACK_OLD = 'c0ffee00-2424-4a1b-9c08-0000000000a3';
const PACK_OFF = 'c0ffee00-2424-4a1b-9c08-0000000000a2';
const LIST = '/book-malayali-psychologists';
const WHATSAPP = /^https:\/\/wa\.me\/918606040400\?text=/;
const NOT_TAKING = 'Not taking new bookings';
const SIZES = [{ width: 390, height: 844 }, { width: 1280, height: 900 }];

/**
 * No price of hers anywhere on the page, and nothing to pay. A held pack's Review says so in
 * so many words (31 Dec): "From your pack ₹0" and "To pay ₹0", which are no price.
 */
const noPrice = async (page, where) => {
  const words = (await page.locator('body').innerText()).replace(/₹0(?![\d.,])/g, '').replace(/\bTo pay\b/gi, '');
  expect(words, `${where}: no price`).not.toMatch(/₹|INR|Total|Pay\b/);
};
const orders = (api) => api.requests.filter((r) => r.path === '/payment/create-order');
const booked = (api) => api.requests.filter((r) => r.path === '/clients/book-remaining-session');
const signedCalls = (api, end) => api.requests.filter((r) => r.path.includes(DEVIKA.id) && r.path.endsWith(end));

/** Every call about Devika carried the session cookie. */
const expectCookie = (rows) => {
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) expect(r.headers.cookie, r.path).toContain(`${SESSION_COOKIE}=`);
};

/** What the page itself complained about: React's hydration errors among them. */
const watchErrors = (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (/hydrat|Minified React error/i.test(m.text())) errors.push(m.text()); });
  return errors;
};

async function expectWaysOn(page) {
  await expect(page.getByText(NOT_BOOKABLE.message)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Choose another therapist' })).toHaveAttribute('href', LIST);
  const team = page.getByRole('link', { name: 'Talk to our team' });
  await expect(team).toHaveAttribute('href', WHATSAPP);
  await expect(team).toHaveAttribute('target', '_blank');
}

for (const size of SIZES) {
  test.describe(`at ${size.width}`, () => {
    test.use({ viewport: size });

    test('paid sessions: My Packages, Quick rebook and moving a session go through with no price', async ({ page, baseURL }) => {
      const overrides = {};
      const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, overrides });
      const errors = watchErrors(page);
      api.state.heldPackages = [heldPackage(DEVIKA, PACK)];

      await test.step('My Packages → Book a session → a time → Book session → booked', async () => {
        await page.goto('/profile/packages');
        const card = page.locator('[data-package-card]').filter({ hasText: 'Devika Raman' });
        await expect(card.getByText('3 sessions remaining')).toBeVisible();
        await scanScreen(page, `My Packages, a package to book from @${size.width}`);
        await card.getByRole('link', { name: 'Book a session' }).click();
        await expect(page).toHaveURL((u) => u.pathname === BOOK && u.searchParams.get('package') === PACK);
        await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
        await noPrice(page, 'Pick a time');
        await pickTime(page);
        await expect(page.getByRole('heading', { name: 'Review and book', exact: true })).toBeVisible();
        await expect(page.getByText('Session 4 of 6')).toBeVisible();
        await noPrice(page, 'Review');
        await scanScreen(page, `Review of a paid session @${size.width}`);
        await page.getByRole('button', { name: 'Book session' }).click();
        await expectTicket(page);
        await noPrice(page, 'the ticket');
        expect(booked(api).map((r) => r.body.package_id)).toEqual([PACK]);
        expectCookie(signedCalls(api, '/slots'));
      });

      await test.step('Home → Quick rebook → Review with that time → booked; another one starts at the time', async () => {
        overrides['GET /clients/follow-up'] = () => followUpFromPackage(DEVIKA, PACK, [{ date: '2026-12-09', time: '10:30:00', startsAt: '2026-12-09T05:00:00.000Z' }]);
        await page.goto('/');
        const sheet = page.getByRole('dialog', { name: 'Book your next session with Devika?' });
        await sheet.getByRole('link', { name: 'Book Tomorrow, 10:30 AM' }).click();
        await expect(page.getByRole('heading', { name: 'Review and book', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'When: Wed, 9 Dec, 10:30 AM, IST, 50 minutes. Change' })).toBeVisible();
        await expect(reviewPart(page, 'Plan'), 'only the time can change').toHaveCount(0);
        await noPrice(page, 'Review from Quick rebook');
        await page.getByRole('button', { name: 'Book session' }).click();
        await expectTicket(page);
        expect(booked(api)[1].body).toMatchObject({ package_id: PACK, scheduled_date: '2026-12-09' });
        await page.getByRole('button', { name: /^Book another session/ }).click();
        await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
      });

      await test.step('with no free time in the answer, Quick rebook opens the package at the time step', async () => {
        overrides['GET /clients/follow-up'] = () => followUpFromPackage(DEVIKA, PACK, []);
        await page.goto('/');
        await expect(page.getByRole('link', { name: 'See available times' })).toHaveAttribute('href', `${BOOK}?package=${PACK}`);
        overrides['GET /clients/follow-up'] = () => ({ suggest: false, reason: 'not_bookable' });
        await page.goto('/');
        await expect(page.locator('[data-therapist-card]').first()).toBeVisible();
        await expect(page.getByRole('dialog', { name: /Book your next session/ })).toHaveCount(0);
      });

      await test.step('a package copied from the old system, by the stored address, to the end', async () => {
        const before = booked(api).length;
        api.state.heldPackages = [heldPackage(LEENA, PACK_OLD, { copied: true })];
        await page.goto('/profile/packages');
        await page.locator('[data-package-card]').filter({ hasText: 'Leena Mathew' }).getByRole('link', { name: 'Book a session' }).click();
        await expect(page).toHaveURL((u) => u.pathname === `/book/${LEENA.slug}` && u.searchParams.get('package') === PACK_OLD);
        await pickTime(page);
        await expect(page.getByText('Session 4 of 6')).toBeVisible();
        await noPrice(page, 'Review of an old package');
        await page.getByRole('button', { name: 'Book session' }).click();
        await expectTicket(page);
        expect(booked(api).slice(before).map((r) => r.body.package_id)).toEqual([PACK_OLD]);
        api.state.heldPackages = [heldPackage(DEVIKA, PACK)];
      });

      await test.step('a session with her is moved, with no price', async () => {
        const mine = {
          ...SINGLE_UPCOMING, id: 'b7e1c2d4-2424-4c2d-9e03-0000000000a1', scheduled_date: '2026-12-14',
          psychologist_id: DEVIKA.id, psychologist: heldPackage(DEVIKA, PACK).psychologist,
        };
        api.state.addedSessions = [mine];
        await page.goto(`/profile/sessions/${mine.id}`);
        await page.getByRole('button', { name: 'Session options' }).click();
        await page.getByRole('menuitem', { name: 'Reschedule' }).click();
        const sheet = page.getByRole('dialog');
        await sheet.locator('[data-day="2026-12-11"]').click();
        await sheet.getByRole('button', { name: '7:30 PM', exact: true }).click();
        await expect(sheet.getByRole('heading', { name: 'Move your session?' })).toBeVisible();
        expect(await sheet.innerText()).not.toMatch(/₹(?!0(?!\S))|INR/); // "To pay ₹0" is no price of hers
        await sheet.getByRole('button', { name: 'Move session' }).click();
        await expect(sheet.getByRole('heading', { name: 'Session moved' })).toBeVisible();
        expect(api.requests.filter((r) => r.path === `/clients/sessions/${mine.id}/reschedule`)).toHaveLength(1);
      });

      expect(orders(api)).toEqual([]);
      expect(await checkout.opened()).toHaveLength(0);
      expect(errors).toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });

    test('new bookings: koott-b\'s sentence and the ways on, never a price or a payment', async ({ page, baseURL }) => {
      const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
      const errors = watchErrors(page);

      await test.step('an old link, with a time in it', async () => {
        const res = await page.goto(`${BOOK}?type=individual&date=2026-12-09&time=10:30:00`);
        expect(res.status()).toBe(200);
        expect(res.headers()['cache-control']).toContain('no-store');
        await expect(page.getByRole('heading', { level: 1, name: NOT_TAKING })).toBeVisible();
        await expectWaysOn(page);
        await noPrice(page, 'an old link');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await scanScreen(page, `Booking, not taking bookings @${size.width}`);
      });

      await test.step('Continue booking from a kept draft: no price on the card, then the sentence', async () => {
        await page.evaluate(([slug, id, at]) => localStorage.setItem('koott_booking_draft', JSON.stringify({
          slug, therapistId: id, therapist: { name: 'Devika Raman', role: 'Counselling Psychologist', photo: '' },
          kind: 'individual', slot: { date: '2026-12-09', time: '15:00:00', startsAt: '2026-12-09T09:30:00.000Z' },
          planId: 'old-plan', planLabel: 'Single session', price: 1400, step: 3, updatedAt: at,
        })), [slugOf(DEVIKA), DEVIKA.id, FIXED_NOW_MS]);
        await page.goto('/anxiety-treatment');
        const card = page.locator('[data-resume-card]');
        // The card is drawn from this browser's draft, and drops the price once the list has answered.
        await expect(card).toBeVisible();
        await expect(card).not.toContainText('₹');
        await expect(card.getByText('Price')).toHaveCount(0);
        await card.getByRole('link', { name: 'Continue booking' }).click();
        await expect(page).toHaveURL((u) => u.pathname === BOOK);
        await expectWaysOn(page);
        await noPrice(page, 'Continue booking');
      });

      await test.step('Choose another therapist leaves for the list, unasked', async () => {
        await page.getByRole('link', { name: 'Choose another therapist' }).click();
        await expect(page).toHaveURL((u) => u.pathname === LIST);
      });

      await test.step('Book again: her page, with the sentence', async () => {
        const seen = {
          ...SINGLE_UPCOMING, id: 'b7e1c2d4-2424-4c2d-9e03-0000000000a2', status: 'completed', scheduled_date: '2026-12-01',
          psychologist_id: DEVIKA.id, psychologist: heldPackage(DEVIKA, PACK).psychologist,
        };
        api.state.addedSessions = [seen];
        await page.goto(`/profile/sessions/${seen.id}`);
        await page.getByRole('link', { name: 'Book again' }).click();
        await expect(page).toHaveURL((u) => u.pathname === PROFILE);
        await expect(page.getByRole('heading', { level: 1, name: 'Devika Raman' })).toBeVisible();
        await expectWaysOn(page);
        await expect(page.getByText(NOT_TAKING)).toBeVisible();
        await expect(page.getByRole('button', { name: /^Book (now|session)/ })).toHaveCount(0);
        await noPrice(page, 'her page');
        await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
        await scanScreen(page, `A hidden therapist's page, for their client @${size.width}`);
      });

      await test.step('a package with someone switched off: koott-b\'s sentence for it, and the team', async () => {
        api.state.heldPackages = [heldPackage(NIKHIL, PACK_OFF)];
        await page.goto('/profile/packages');
        await page.locator('[data-package-card]').filter({ hasText: 'Nikhil Das' }).getByRole('link', { name: 'Book a session' }).click();
        await expect(page.getByText(NO_LONGER_PACKAGE.message)).toBeVisible();
        await expect(page.getByRole('link', { name: 'Talk to our team' })).toHaveAttribute('href', WHATSAPP);
        await expect(page.getByRole('link', { name: 'Choose another therapist' })).toHaveCount(0);
        await noPrice(page, 'a switched-off therapist');
        await scanScreen(page, `A package with a therapist who has left @${size.width}`);
      });

      expect(orders(api)).toEqual([]);
      expect(await checkout.opened()).toHaveLength(0);
      expect(errors).toEqual([]);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });

    test('signed out: the usual 404; signing in there opens the page for their own client', async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL });
      const res = await page.goto(`${BOOK}?package=${PACK}`);
      expect(res.status()).toBe(404);
      await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
      await expect(page.getByText('Devika')).toHaveCount(0);

      api.state.heldPackages = [heldPackage(DEVIKA, PACK)];
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      const login = page.getByRole('dialog', { name: 'Sign in to Koott' });
      await login.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
      await login.getByRole('button', { name: 'Continue' }).click();
      await login.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
      await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
      await expect(page).toHaveURL((u) => u.pathname === BOOK && u.searchParams.get('package') === PACK);
    });
  });
}

test('signed out, or another client: a hidden name is answered exactly as an unknown one', async ({ request, playwright, baseURL }) => {
  const stranger = await playwright.request.newContext({
    baseURL, extraHTTPHeaders: { cookie: `${SESSION_COOKIE}=${sessionToken({ ...CLIENT_USER, id: 'u-client-someone-else' })}` },
  });
  const read = async (who, path) => {
    const res = await who.get(path, { maxRedirects: 0 });
    const headers = Object.fromEntries(Object.entries(res.headers()).filter(([k]) => !['date', 'etag', 'content-length'].includes(k)));
    return { status: res.status(), headers, html: await res.text() };
  };
  /** The address itself is in the page's data; nothing else may differ. */
  const plain = (html, slug) => {
    // Next sends the page's data in rows, in the order they happen to be ready: compared sorted.
    const rows = [];
    const page = html.replaceAll(slug, 'SLUG').replace(/<script[^>]*>self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)<\/script>/g, (_, row) => {
      rows.push(JSON.parse(row));
      return '';
    });
    expect(rows.length, 'the page\'s data was found').toBeGreaterThan(0);
    return [page, ...rows.join('').split('\n').sort()].join('\n');
  };
  /** Where two pages part, with some of each around it; null when they are the same. */
  const firstDifference = (one, two) => {
    if (one === two) return null;
    let i = 0;
    while (one[i] === two[i]) i += 1;
    return [one, two].map((t) => t.slice(Math.max(0, i - 200), i + 200));
  };
  try {
    for (const [name, who] of [['signed out', request], ['another client', stranger]]) {
      for (const page of ['book', 'service-page', 'own-therapist/book', 'own-therapist/service-page']) {
        for (const person of HIDDEN_THERAPISTS) {
          const label = `${name}: /${page}/${slugOf(person)}`;
          const unknown = 'nobody-atall'.padEnd(slugOf(person).length, 'x').slice(0, slugOf(person).length);
          await read(who, `/${page}/${unknown}`); // both answered once before, so both are kept or neither
          await read(who, `/${page}/${slugOf(person)}`);
          await read(who, `/${page}/${slugOf(person)}?package=${PACK}&resume=1`); // as their client's own link: none of it stays
          // Another test's refresh of the therapists' pages can fall between the two reads, and one of
          // them is then drawn anew: such a pair is read again. A lasting difference fails each time.
          let a;
          let b;
          for (let tries = 0; tries < 3; tries += 1) {
            a = await read(who, `/${page}/${unknown}`);
            b = await read(who, `/${page}/${slugOf(person)}`);
            if (a.headers['x-nextjs-cache'] === b.headers['x-nextjs-cache']) break;
          }
          expect(b.status, label).toBe(404);
          expect(b.headers, label).toEqual(a.headers);
          expect(b.html, label).not.toContain(person.first_name);
          expect(b.html, label).not.toContain(person.id);
          expect(b.html, label).not.toContain(PACK);
          expect(firstDifference(plain(b.html, slugOf(person)), plain(a.html, unknown)), `${label}: the same page`).toBeNull();
        }
      }
    }
    // An own client's visit in between leaves nothing behind for the next visitor.
    const own = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { cookie: `${SESSION_COOKIE}=${sessionToken(CLIENT_USER)}` } });
    for (const path of [BOOK, PROFILE]) {
      const mine = await read(own, path);
      expect(mine.status).toBe(200);
      expect(mine.html).toContain('Devika');
      expect(mine.headers['cache-control']).toContain('no-store');
      expect((await read(request, path)).status).toBe(404);
      expect((await read(stranger, path)).status).toBe(404);
    }
    await own.dispose();
  } finally {
    await stranger.dispose();
  }
});

test('nobody\'s query stays in a page kept for everyone, nor in its 404', async ({ page, request, baseURL }) => {
  const query = `?package=${PACK}&resume=1`;
  const paths = [BOOK, PROFILE, '/book/nobody-atall', `/book/${slugOf(THERAPIST)}`, `/service-page/${slugOf(THERAPIST)}`];
  for (const path of paths) await request.get(path);
  // The kept copies are old: the next visit draws them again.
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['therapists'] } });
  expect(r.status()).toBe(200);
  for (const path of paths) {
    const own = await request.get(`${path}${query}`);
    expect(own.headers()['cache-control'], path).toContain('no-store');
    expect(own.headers()['x-nextjs-cache'], `${path}: not the kept page`).toBeUndefined();
    for (let i = 0; i < 2; i += 1) expect(await (await request.get(path)).text(), path).not.toContain(PACK);
  }
  // The address keeps its query in the browser, and the booking reads it there.
  await startJourney(page, { baseURL, signedIn: true });
  const errors = watchErrors(page);
  await page.goto(`/book/${slugOf(THERAPIST)}?type=individual&step=date`);
  await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
  await expect(page).toHaveURL((u) => u.search === '?type=individual&step=date');
  await page.goto(`/service-page/${slugOf(THERAPIST)}?utm_source=x`);
  await expect(page.getByRole('heading', { level: 1, name: THERAPIST.name })).toBeVisible();
  expect(errors).toEqual([]);
});

test('koott-b cannot say whose they are: 503 with Try again on the same address, never a 404', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, signedIn: true });
  for (const [name, where] of [[FAILS, 'book'], [HANGS, 'service-page']]) {
    const address = `/${where}/${name}?package=${PACK}`;
    const res = await page.goto(address);
    expect(res.status()).toBe(503);
    expect(res.headers()['cache-control']).toBe('private, no-store');
    await expect(page.getByRole('heading', { name: 'Something went wrong on our side. Please try again in a moment.' })).toBeVisible();
    expect(await page.content()).not.toContain(PACK);
    const again = page.waitForResponse((r) => r.url() === `${baseURL}${address}`);
    await page.getByRole('link', { name: 'Try again' }).click();
    expect((await again).status()).toBe(503);
  }
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto(`/book/${FAILS}`);
    await scanScreen(page, `koott-b could not say @${size.width}`);
  }
});

/** The Next server's koott-b switches Arjun off (or on), and the kept pages are read again. */
async function switchArjun(request, off) {
  expect((await request.put(`${MOCK_ORIGIN}/__switch`, { data: { arjunOff: off } })).ok()).toBe(true);
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['therapists'] } });
  expect(r.status()).toBe(200);
  for (const path of ['/', LIST]) {
    await expect.poll(async () => (await (await request.get(path)).text()).includes(NOT_TAKING), { timeout: 30_000 }).toBe(off);
  }
}

test('shown but switched off: no Book now, price or next time on any card, nor in Change therapist', async ({ page, request, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const errors = watchErrors(page);
  api.state.switches.arjunOff = true;
  // Her session is with Meera, so Arjun is among the others to change to.
  api.state.addedSessions = [{ ...SINGLE_UPCOMING, psychologist_id: THERAPIST.id, psychologist: heldPackage(THERAPISTS[0], PACK).psychologist }];
  const cardOf = (name) => page.locator('[data-therapist-card]').filter({ hasText: name });
  const name = `${SWITCHED_OFF.first_name} ${SWITCHED_OFF.last_name}`;
  try {
    await switchArjun(request, true);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      for (const [what, path] of [['the list', LIST], ['the list, searched', `${LIST}?q=arjun`], ['Home', '/'], ['a landing page', '/lp/anxiety-treatment']]) {
        await test.step(`${what} at ${size.width}`, async () => {
          await page.goto(path);
          const card = cardOf(name).first();
          await card.scrollIntoViewIfNeeded();
          await expect(card.getByText(NOT_TAKING)).toBeVisible();
          await expect(card.getByRole('link', { name: 'Book now' })).toHaveCount(0);
          await expect(card.getByRole('link', { name: 'View Profile' })).toBeVisible();
          expect(await card.innerText()).not.toMatch(/₹|Per session|Next available/);
          if (!path.includes('?')) await expect(cardOf(THERAPIST.name).first().getByRole('link', { name: 'Book now' })).toBeVisible();
          if (what === 'the list') await scanScreen(page, `The list, one switched off @${size.width}`);
        });
      }
      await test.step(`Change therapist at ${size.width}`, async () => {
        await page.goto(`/profile/sessions/${SINGLE_UPCOMING.id}`);
        await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
        await page.getByRole('dialog').getByRole('button', { name: /^Change therapist/ }).click();
        const sheet = page.getByRole('dialog');
        // Since 1 Jan 2027 the list leaves him out altogether, under both of its tabs.
        for (const tab of [/^Free at/, 'Everyone']) {
          await sheet.getByRole('tab', { name: tab }).click();
          await expect(sheet.getByRole('button', { name: /Joseph Kurian/ })).toBeVisible();
          await expect(sheet.getByText(name)).toHaveCount(0);
        }
        await scanScreen(page, `Change therapist, one switched off @${size.width}`, { include: '[role="dialog"]' });
      });
      await test.step(`booking him by an old link at ${size.width}`, async () => {
        await page.goto(`/book/${slugOf(SWITCHED_OFF)}`);
        await expectWaysOn(page);
        await noPrice(page, 'a switched-off therapist');
      });
    }
  } finally {
    await switchArjun(request, false);
  }
  expect(orders(api)).toEqual([]);
  expect(errors).toEqual([]);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});
