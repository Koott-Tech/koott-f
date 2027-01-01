// The cookie banner is never in the way (story 6.2, requirement 7), measured in the real
// layout: on a therapist's page, a condition page, the booking steps, an assessment, the
// login page and a job's page, from 320 to 1280 and on a small phone (320×568)
//
//   - it stands above the bar at the foot of the window, whose button takes the tap, and
//     clear of the contact button and the header;
//   - the end of the page can be scrolled into view; nothing jumps when it closes;
//   - it steps aside for a sheet, a menu, the login pop-up, a story and the on-screen
//     keyboard, and comes back with nothing chosen;
//   - axe on both of its states, by keyboard too, and no layout shift from it.

import { expect, test } from '@playwright/test';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { PERSON, button as named, intro } from './support/assessments.mjs';
import { scanScreen, settled } from './support/axe.mjs';
import { expectReview, expectTicket, pickKind, pickPlan, pickTime } from './support/book.mjs';
import { startJourney } from './support/journey.mjs';
import { onScreenKeyboard } from './support/keyboard.mjs';

const PROFILE = `/service-page/${THERAPIST_SLUG}`;
const SIZES = [[320, 568], [320, 700], [390, 844], [768, 1024], [1024, 768], [1280, 900]];
const banner = (page) => page.getByRole('dialog', { name: 'Cookie choices' });
const inBanner = (page, name) => banner(page).getByRole('button', { name, exact: true });
const choice = (page) => page.evaluate(() => localStorage.getItem('koott_consent'));
/** Two frames: the banner has measured the page and the page has moved. */
const drawn = (page) => page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50))); }));

/** Where everything at the foot of the window is, now. */
const measure = (page) => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const panel = document.querySelector('[data-cookie-banner]');
  // Held at the window: fixed, or a sticky bar that is at the foot now (scrolled up with the page it is part of the page).
  const isHeld = (e) => { const { position } = getComputedStyle(e); return position === 'fixed' || (position === 'sticky' && e.getBoundingClientRect().bottom >= innerHeight - 64); };
  const held = (el) => { for (let e = el; e; e = e.parentElement) if (isHeld(e)) return e; return null; };
  const bars = [...document.querySelectorAll('[data-k-kb-bar]')].filter((el) => seen(el) && held(el) === el);
  // The bar's button takes a tap at its middle (a link over two lines: the middle of its first line).
  const buttons = bars.flatMap((bar) => [...bar.querySelectorAll('button, a[href]')]).filter(seen).map((el) => {
    const r = el.getBoundingClientRect();
    const line = el.getClientRects()[0];
    const hit = document.elementFromPoint(line.left + line.width / 2, line.top + line.height / 2);
    return { name: el.textContent.trim(), inside: r.top >= 0 && r.bottom <= innerHeight, taps: el.contains(hit) };
  });
  // Text and controls that belong to the page (not held at the window) under the banner.
  const top = panel.getBoundingClientRect().top;
  const under = [...document.querySelectorAll('h1, h2, h3, p, a[href], button, input, li')]
    .filter((el) => seen(el) && !panel.contains(el) && !held(el) && !el.closest('dialog, [role="dialog"], [data-whatsapp-button]'))
    .filter((el) => el.getBoundingClientRect().bottom > top + 1).map((el) => el.textContent.trim().slice(0, 40));
  const contact = [...document.querySelectorAll('[data-whatsapp-button]')].filter(seen).map(box)[0] || null;
  return {
    banner: box(panel), bars: bars.map(box), buttons, under, contact,
    window: { width: document.documentElement.clientWidth, height: window.innerHeight },
    wide: document.documentElement.scrollWidth, scrollY: window.scrollY, padding: document.body.style.paddingBottom,
  };
});
const apart = (a, b) => a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5 || a.right <= b.left + 0.5 || b.right <= a.left + 0.5;

async function expectClear(page, where) {
  await expect(banner(page)).toBeVisible();
  await settled(page); // while a page fades in, its named parts take no taps
  await drawn(page);
  const m = await measure(page);
  expect(m.banner.top, `${where}: under the header`).toBeGreaterThanOrEqual(64);
  expect(m.banner.bottom, `${where}: inside the window`).toBeLessThanOrEqual(m.window.height);
  expect(m.banner.left, where).toBeGreaterThanOrEqual(0);
  expect(m.banner.right, where).toBeLessThanOrEqual(m.window.width);
  for (const bar of m.bars) expect(apart(m.banner, bar), `${where}: over a bar ${JSON.stringify([m.banner, bar])}`).toBe(true);
  for (const b of m.buttons) expect(b, `${where}: "${b.name}" is in the window and takes the tap`).toMatchObject({ inside: true, taps: true });
  if (m.contact) expect(apart(m.banner, m.contact), `${where}: over the contact button ${JSON.stringify([m.banner, m.contact])}`).toBe(true);
  for (const name of ['Accept all', 'Only necessary', 'Choose']) await expect(inBanner(page, name)).toBeInViewport({ ratio: 1 });
  return m;
}
/** At the very end of the page nothing of it is left under the banner. */
async function expectEndInView(page, where) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await drawn(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const m = await expectClear(page, `${where}, at its end`);
  expect(m.under, `${where}: the end of the page under the banner`).toEqual([]);
}

/** The bar's own button, wholly in the window without scrolling. */
const inSight = (page, name) => expect(page.locator('[data-k-kb-bar]').getByRole('button', { name })).toBeInViewport({ ratio: 1 });
const PLACES = [
  ['a therapist\'s page', async (page) => { await page.goto(PROFILE); await expect(page.getByRole('button', { name: 'Book now' })).toBeVisible(); }],
  ['a condition page', async (page) => { await page.goto('/anxiety-treatment'); }],
  ['booking, the first step', async (page) => { await page.goto(`/book/${THERAPIST_SLUG}`); await expect(page.getByRole('button', { name: /^Individual/ })).toBeVisible(); }],
  ['an assessment', async (page) => { await page.goto('/assessments/dass-21'); }],
  ['the login page', async (page) => { await page.goto('/login'); await expect(page.getByRole('button', { name: 'Try another way' })).toBeVisible(); }],
  ['a job\'s page', async (page) => { await page.goto('/jobs/e2e-clinical-psychologist-rci'); }],
];

for (const [width, height] of SIZES) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const [place, open] of PLACES) {
      test(`${place}: above the bar, clear of the contact button, and the end can be reached`, async ({ page, baseURL }) => {
        await startJourney(page, { baseURL, signedIn: !/login/.test(place), pack: false, newVisitor: true });
        await open(page);
        await expectClear(page, place);
        await inBanner(page, 'Choose').click();
        await drawn(page);
        await expect(banner(page).getByRole('checkbox', { name: /Analytics/ })).not.toBeChecked();
        const open2 = await measure(page);
        expect(open2.banner.top, '"Choose" open: under the header').toBeGreaterThanOrEqual(64);
        for (const bar of open2.bars) expect(apart(open2.banner, bar)).toBe(true);
        for (const b of open2.buttons) expect(b, '"Choose" open').toMatchObject({ inside: true, taps: true });
        if (open2.contact) expect(apart(open2.banner, open2.contact)).toBe(true);
        await expect(inBanner(page, 'Save choices')).toBeInViewport({ ratio: 1 });
        await page.reload();
        await open(page);
        await expectEndInView(page, place);
        // It goes: the page stays exactly where it is.
        const before = await page.evaluate(() => window.scrollY);
        await inBanner(page, 'Only necessary').click();
        await expect(banner(page)).toHaveCount(0);
        await drawn(page);
        expect(await page.evaluate(() => window.scrollY)).toBe(before);
        // Scrolled up, the room it had is gone.
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect.poll(() => page.evaluate(() => [document.body.style.paddingBottom, document.documentElement.hasAttribute('data-k-cookies-room')])).toEqual(['', false]);
      });
    }

    test('a time picked before and paying with the banner up: Continue and Pay take the tap', async ({ page, baseURL }) => {
      await startJourney(page, { baseURL, signedIn: true, pack: false, newVisitor: true });
      await page.goto(`/book/${THERAPIST_SLUG}`);
      await pickKind(page);
      await pickTime(page);
      // Back on the time step with a time already picked, the bar at the foot has Continue.
      await expect(page.getByRole('heading', { name: 'Choose a plan' })).toBeVisible();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectClear(page, 'pick a time');
      await inSight(page, 'Continue');
      await expectEndInView(page, 'pick a time');
      await page.getByRole('button', { name: 'Continue' }).click();
      await pickPlan(page);
      await expectReview(page);
      await expectClear(page, 'review and pay');
      await inSight(page, /^Agree & pay/);
      await expectEndInView(page, 'review and pay');
      await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
      await expectTicket(page);
      expect(await choice(page)).toBeNull();
    });
  });
}

test('it steps aside for a sheet, the menu, the login pop-up and a story, and comes back with nothing chosen', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, newVisitor: true });
  const aside = async (what, opener, dialog) => {
    await expect(banner(page)).toBeVisible();
    await opener.click();
    await expect(dialog, what).toBeVisible();
    await expect(page.locator('[data-cookie-banner]'), what).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(dialog, what).toBeHidden();
    await expect(banner(page), `after ${what}`).toBeVisible();
    expect(await choice(page)).toBeNull();
  };
  await page.goto(PROFILE);
  await aside('a sheet', page.getByRole('button', { name: /^Anxiety/ }).first(), page.locator('[data-concern-sheet]'));
  await page.evaluate(() => window.scrollTo(0, 0));
  await aside('a story', page.getByRole('button', { name: "Watch Meera's story" }), page.getByRole('dialog', { name: 'Meera Nair — story' }));
  await page.goto('/');
  await aside('the login pop-up', page.getByRole('button', { name: 'Log in', exact: true }), page.getByRole('dialog', { name: 'Sign in to Koott' }));
  await page.goto('/faq');
  await aside('the menu', page.getByRole('button', { name: 'Menu' }), page.getByRole('dialog', { name: 'Menu' }));
});

test('it stays on top while the page changes: the name the page transition holds still is its own', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, newVisitor: true });
  await page.goto('/');
  await expect(banner(page)).toBeVisible();
  expect(await banner(page).evaluate((el) => getComputedStyle(el).viewTransitionName)).toBe('k-cookies');
});

for (const os of ['android', 'ios']) {
  test(`the on-screen keyboard (${os}): aside while a field is being filled in, then back, with what was ticked`, async ({ page, baseURL }) => {
    const kb = await onScreenKeyboard(page, os);
    await startJourney(page, { baseURL, newVisitor: true });
    await page.goto('/assessments/dass-21');
    await intro(page, 'dass-21');
    await inBanner(page, 'Choose').click();
    await banner(page).getByText('Analytics', { exact: true }).click();
    await page.getByLabel('Name', { exact: true }).focus();
    await kb.up(336);
    await expect(page.locator('[data-cookie-banner]')).toBeHidden();
    await page.getByLabel('Name', { exact: true }).fill(PERSON.name);
    await kb.down();
    await expect(banner(page)).toBeVisible();
    await expect(banner(page).getByRole('checkbox', { name: /Analytics/ })).toBeChecked();
    expect(await choice(page)).toBeNull();
    await expect(named(page, 'Start assessment')).toBeVisible();
  });
}

for (const width of [390, 1280]) {
  test(`by keyboard at ${width}: reached first, every control has a name, and axe finds nothing in either state`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await startJourney(page, { baseURL, newVisitor: true });
    await page.goto('/');
    await expect(banner(page)).toBeVisible(); // drawn once the page's code has started
    const first = await scanScreen(page, `Cookie banner @${width}`, { include: '[data-cookie-banner]' });
    const focused = () => page.evaluate(() => document.activeElement.textContent.trim());
    const order = [];
    for (let i = 0; i < 4; i += 1) { await page.keyboard.press('Tab'); order.push(await focused()); }
    expect(order).toEqual(['Privacy policy', 'Accept all', 'Only necessary', 'Choose']);
    await page.keyboard.press('Enter');
    await expect(banner(page)).toBeFocused();
    const second = await scanScreen(page, `Cookie banner, Choose @${width}`, { include: '[data-cookie-banner]' });
    for (const { violations } of [first, second]) expect(violations).toEqual([]);
    for (const name of [/Analytics/, /Advertising/]) {
      const box = banner(page).getByRole('checkbox', { name });
      while (!(await box.evaluate((el) => el === document.activeElement))) await page.keyboard.press('Tab');
      await expect(box).not.toBeChecked();
    }
    await page.keyboard.press('Tab');
    expect(await focused()).toBe('Save choices');
    await page.keyboard.press('Enter');
    await expect(banner(page)).toHaveCount(0);
    expect(JSON.parse(await choice(page))).toMatchObject({ analytics: false, advertising: false, version: 'v2' });
  });
}

for (const path of ['/', PROFILE]) {
  test(`no layout shift from the banner coming and going: ${path}`, async ({ page, baseURL }, info) => {
    await page.addInitScript(() => {
      window.__shifts = [];
      new PerformanceObserver((list) => list.getEntries().filter((e) => !e.hadRecentInput).forEach((e) => window.__shifts.push({
        value: e.value, nodes: e.sources.map((s) => s.node?.nodeName + (s.node?.className?.baseVal ?? s.node?.className ?? '')),
      }))).observe({ type: 'layout-shift', buffered: true });
    });
    await startJourney(page, { baseURL, newVisitor: true });
    await page.goto(path);
    await expect(banner(page)).toBeVisible();
    await page.waitForTimeout(2500);
    const total = () => page.evaluate(() => window.__shifts.reduce((sum, s) => sum + s.value, 0));
    const arrival = await total();
    await inBanner(page, 'Choose').click();
    await page.waitForTimeout(600);
    await inBanner(page, 'Save choices').click();
    await page.waitForTimeout(1000);
    const end = await total();
    info.annotations.push({ type: 'cls', description: `${path}: ${arrival.toFixed(4)} on arrival, ${end.toFixed(4)} after the banner has gone` });
    expect(end, JSON.stringify(await page.evaluate(() => window.__shifts))).toBeLessThan(0.01);
  });
}
