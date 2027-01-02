// The site frame on real routes (story 2.1, requirements 15 and 18), on the
// production build and the mock backend.
//
// The walk (requirement 15; Verify): every route of requirements 8–13 the mock
// backend can serve, at 390 and 1280: no KoottHeader (`header.kh`), KoottFooter
// (`footer.kf`) or WhatsAppWidget (`.whatsapp-widget-container`) markup; the
// SiteHeader at the widths its route asks for; SiteFooter only where the story
// puts it; exactly one "Contact options" button, none on /book/* and
// /service-page/*. Staff portals, /staff-login and /dev/* show no public frame
// (/board-kit is development only: a production build answers 404).
//
// The frame journey (requirement 18): signed out, "Log in" opens the popup in
// place; signed in through signIn(), the avatar and "My sessions" appear after
// hydration while the server HTML of the same page (fetched with the
// koott_session cookie) has no name, initial or "My sessions"; SiteMenu opens,
// Tab stays inside, Esc returns focus, the WhatsApp button is named and hidden
// while it is open; its links open their pages; the footer shows on /faq and
// not on /profile or /book/<slug>; /lp opens SiteMenu from its burger. Every
// test records 0 CSP violations and no call without a fixture.
//
// The footer from the editor (story 2.2, requirements 1 and 6): the server HTML
// of /faq has the same footer with and without the koott_session cookie; with
// the mock's `editedFooter` switch on (and the `pages` tag expired through POST
// /api/revalidate, as a publish hook would), /faq shows each edit in its place
// at 390 and 1280 and leaves out the unsafe link; switched off, today's footer.

import { expect, test } from '@playwright/test';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { FOOTER_EDITS } from '../support/mock/fixtures/site.mjs';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { CLIENT_PROFILE, REFUND_ID, SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS, signIn } from '../support/mockBackend.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const OLD_FRAME = 'header.kh, footer.kf, .whatsapp-widget-container';
// D10.2: the floating contact button is a speed-dial; closed, it is named "Contact options".
const WHATSAPP = { name: 'Contact options', exact: true };

// header: 'all' (solid SiteHeader at every width), 'md' (from 768 only), 'none'
// (the page draws its own bar). backBar: PageShell's BackBar below 768.
const PUBLIC = { header: 'all', footer: true, whatsapp: true };
const ACCOUNT = { client: true, header: 'md', footer: false, whatsapp: true };
const APP = { header: 'all', footer: false, whatsapp: true };

/** Requirements 8–13, as far as the mock backend serves them (see the story's Group D Status for the rest). */
const ROUTES = [
  // Requirement 8: public pages.
  ...['/about-us', '/plans-pricing', '/faq', '/get-in-touch', '/blog', '/jobs', '/jobs/e2e-consultant-psychologist', '/event-list', '/event-details/e2e-marital-conflict-workshop',
    '/counselling', '/assessments', '/better-parenting', '/assessments/adhd-assessment', '/better-parenting/calm-mornings',
    '/anxiety-treatment', '/best-psychologist-in-kochi', '/business',
    '/post/anxiety-vs-stress-whats-the-difference', '/blog/categories/anxiety', '/members-area/adheeba-beevi-bk/profile',
    '/privacy-policy', '/refundpolicy', '/terms-and-conditions',
    '/agreement', '/ads', '/kit', '/no-such-page-e2e'].map((path) => ({ path, ...PUBLIC })),
  // Story 4.1: the listing draws Home's bar. The old child list is a 308 to it
  // ("Child & teen"); the old listing address sends visitors there through it.
  { path: '/book-malayali-psychologists', header: 'none', footer: true, whatsapp: true },
  { path: '/online-child-psychologist', at: '/book-malayali-psychologists', header: 'none', footer: true, whatsapp: true },
  { path: '/therapist-profile', at: '/book-malayali-psychologists', header: 'none', footer: true, whatsapp: true },
  // Requirement 9: Home draws its own bar.
  { path: '/', header: 'none', footer: true, whatsapp: true },
  // Requirement 11.
  { path: `/service-page/${THERAPIST_SLUG}`, header: 'md', footer: true, whatsapp: false },
  { path: `/book/${THERAPIST_SLUG}`, client: true, header: 'md', footer: false, whatsapp: false },
  { path: '/conditions/anxiety', ...PUBLIC },
  // 31 Dec: Account has no floating button (Help is a row on the page), nor has Personal
  // details while its Save bar is there. These screens draw their own back button.
  ...['/profile', '/profile/profile'].map((path) => ({ path, ...ACCOUNT, whatsapp: false, ownBack: true })),
  ...['/profile/sessions', `/profile/sessions/${SESSION_ID}`, '/profile/refunds', `/profile/refunds/${REFUND_ID}`,
    '/profile/reports', '/profile/help'].map((path) => ({ path, ...ACCOUNT, ownBack: true })),
  { path: '/profile/payments', ...ACCOUNT },
  // Requirement 12.
  ...['/profile/packages', '/profile/receipts']
    .map((path) => ({ path, ...ACCOUNT, backBar: true })),
  ...['/payment/success', '/payment/failure', '/auth/callback'].map((path) => ({ path, client: true, ...APP })),
  // Requirement 13.
  { path: '/lp/anxiety-treatment', header: 'all', footer: true, whatsapp: true },
  // Story 3.10: Online therapy v2 draws its own bar, like /lp.
  { path: '/ad-malayalipsychologist', header: 'all', footer: true, whatsapp: true },
];

/**
 * What the page's own frame shows now. The kit page's demos (inside `#kit`) are
 * left out: only the frame /kit itself wears counts.
 */
const frameOf = (page) => page.evaluate(({ old, name }) => {
  const own = (el) => !el.closest('#kit');
  const all = (sel) => [...document.querySelectorAll(sel)].filter(own);
  const shown = (el) => Boolean(el && el.checkVisibility({ visibilityProperty: true }));
  const headers = all('[data-site-header]');
  const main = all('main[data-page-shell]');
  return {
    old: document.querySelectorAll(old).length,
    headers: headers.length,
    headerShown: headers.some(shown),
    footers: all('[data-site-footer]').length,
    shell: main.length,
    // A named WhatsApp button that is not hidden (aria-hidden while a dialog is open).
    whatsapp: all(`button[aria-label="${name}"]`).filter((a) => !a.closest('[aria-hidden="true"]')).length,
    ownBack: all('main button[aria-label="Go back"]').filter(shown).length,
    backBar: shown(main[0]?.previousElementSibling?.querySelector('button[aria-label="Back"]')),
  };
}, { old: OLD_FRAME, name: WHATSAPP.name });

/** The `<footer>` of a page's server HTML (scripts left out: Next's flight data is not markup). */
async function serverFooter(request, path = '/faq', headers = {}) {
  const res = await request.get(path, { headers });
  expect(res.status(), path).toBe(200);
  const html = (await res.text()).replace(/<script\b[\s\S]*?<\/script>/g, '');
  const from = html.indexOf('<footer');
  return from < 0 ? '' : html.slice(from, html.indexOf('</footer>', from) + 9);
}

/**
 * Publish (on) or withdraw (off) the mock's edited footer: the switch on the
 * HTTP mock the Next server reads, then `pages` expired through the revalidate
 * hook, then wait until /faq's server HTML shows it.
 */
async function publishEditedFooter(request, on) {
  const sw = await request.put(`${MOCK_ORIGIN}/__switch`, { data: { editedFooter: on } });
  expect(sw.ok()).toBe(true);
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['pages'] } });
  expect(r.status()).toBe(200);
  // The footer draws the © in its own span, so the words are read with the tags left out.
  const words = (html) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
  await expect.poll(async () => words(await serverFooter(request)).includes(FOOTER_EDITS.copyright), { timeout: 30_000 }).toBe(on);
}

/** Open a route and wait until it has drawn and stopped fetching. */
async function open(page, path) {
  const res = await page.goto(path);
  await page.waitForLoadState('networkidle');
  return res;
}

for (const width of [390, 1280]) {
  test.describe(`the frame on every route at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    for (const signedIn of [false, true]) {
      const routes = ROUTES.filter((r) => Boolean(r.client) === signedIn);
      test(`${signedIn ? 'client' : 'public'} routes at ${width}`, async ({ page, baseURL }) => {
        test.setTimeout(300_000);
        const { api } = await startJourney(page, { baseURL, signedIn });
        const wrong = [];
        for (const r of routes) {
          await test.step(r.path, async () => {
            const before = api.unmatched.length;
            await open(page, r.path);
            const f = await frameOf(page);
            const at = new URL(page.url()).pathname;
            const headerWanted = r.header === 'all' || (r.header === 'md' && width >= 768);
            const problems = [
              f.old !== 0 && `old frame markup ×${f.old}`,
              f.shell !== 1 && `${f.shell} PageShell <main>`,
              r.header === 'none' ? f.headers !== 0 && 'a SiteHeader' : f.headers !== 1 && `${f.headers} SiteHeaders`,
              f.headerShown !== headerWanted && `SiteHeader ${f.headerShown ? 'shown' : 'not shown'}`,
              f.footers !== (r.footer ? 1 : 0) && `${f.footers} SiteFooters`,
              f.whatsapp !== (r.whatsapp ? 1 : 0) && `${f.whatsapp} WhatsApp buttons`,
              r.backBar && f.backBar !== (width < 768) && `BackBar ${f.backBar ? 'shown' : 'not shown'}`,
              r.ownBack && f.ownBack !== 1 && `${f.ownBack} back buttons of its own`,
              r.ownBack && f.backBar && 'a BackBar too',
              api.unmatched.length !== before && `no fixture: ${api.unmatched.slice(before).join(', ')}`,
              at !== (r.at || r.path) && `ended on ${at}`,
            ].filter(Boolean);
            if (problems.length) wrong.push(`${r.path} @${width}: ${problems.join('; ')}`);
          });
        }
        expect(wrong, 'routes whose frame is not the one the story gives them').toEqual([]);
        expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      });
    }
  });
}

test.describe('staff portals and tools show no public frame', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('/staff-login, /marketing/login, an admin page and /dev/*: no site header, footer or WhatsApp', async ({ page, baseURL, request }) => {
    const admin = { cookie: `${SESSION_COOKIE}=${sessionToken(USERS.admin)}` };
    // /board-kit answers 404 on a production build (development only), so it is not walked here.
    const PATHS = ['/staff-login', '/marketing/login', '/admin/coupons', '/dev/google-sign-in'];

    await test.step('server HTML: no frame part', async () => {
      for (const path of PATHS) {
        const res = await request.get(path, { headers: admin, maxRedirects: 0 });
        expect(res.status(), path).toBe(200);
        // The markup only: Next's flight data in <script> carries the root
        // not-found tree (which wears PageShell) on every page, unrendered.
        const html = (await res.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
        for (const mark of ['data-site-header', 'data-site-footer', 'data-whatsapp-button', 'data-page-shell', 'class="kh ', 'class="kf ', 'whatsapp-widget-container']) {
          expect(html, `${path}: ${mark}`).not.toContain(mark);
        }
      }
    });

    // /staff-login and /marketing/login draw nothing themselves: in the browser they
    // send the visitor on to Home's Log In popup, so only their server HTML is theirs.
    const { api } = await startJourney(page, { baseURL });
    const noFrame = async (path) => {
      await open(page, path);
      expect({ path, at: new URL(page.url()).pathname, ...(await frameOf(page)) }).toMatchObject({
        path, at: path, old: 0, headers: 0, footers: 0, shell: 0, whatsapp: 0,
      });
    };
    await test.step('/dev/google-sign-in', () => noFrame('/dev/google-sign-in'));
    await signIn(page, 'admin');
    await test.step('/admin/coupons', () => noFrame('/admin/coupons'));
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });
});

test.describe('the frame journey (requirement 18)', () => {
  for (const width of [390, 1280]) {
    test(`signed out at ${width}: Log in in place, SiteMenu, WhatsApp, the links, the footer`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const { api } = await startJourney(page, { baseURL });
      await open(page, '/faq');
      const header = page.locator('header[data-site-header]');

      await test.step('"Log in" opens the login popup in place', async () => {
        await header.getByRole('button', { name: 'Log in', exact: true }).click();
        const popup = page.getByRole('dialog', { name: 'Sign in to Koott' });
        await expect(popup).toBeVisible();
        await expect(page).toHaveURL(`${baseURL}/faq`);
        await page.keyboard.press('Escape');
        await expect(popup).toHaveCount(0);
        await expect(page).toHaveURL(`${baseURL}/faq`);
      });

      await test.step('the WhatsApp button is named, one on the page', async () => {
        await expect(page.getByRole('button', WHATSAPP)).toHaveCount(1);
        await page.getByRole('button', WHATSAPP).click();
        // D11.4: three choices, each named by its own words.
        await expect(page.getByRole('link', { name: 'WhatsApp us', exact: true })).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=/);
        await expect(page.getByRole('link', { name: 'Call us', exact: true })).toHaveAttribute('href', 'tel:+918606040400');
        await expect(page.getByRole('link', { name: 'Email us', exact: true })).toHaveAttribute('href', 'mailto:care@koott.in');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('button', WHATSAPP)).toHaveAttribute('aria-expanded', 'false');
      });

      // The navbar's Menu button opens it; from 1100 the bar shows its links instead.
      if (width < 1100) await test.step('SiteMenu opens; Tab stays inside; WhatsApp hidden while open; Esc returns focus', async () => {
        const opener = header.getByRole('button', { name: 'Menu' });
        await opener.focus();
        await page.keyboard.press('Enter');
        const menu = page.getByRole('dialog', { name: 'Menu' });
        await expect(menu).toBeVisible();
        await expect(page.getByRole('button', WHATSAPP)).toHaveCount(0);
        await expect(page.locator('[data-whatsapp-button]').first()).toHaveAttribute('data-hidden', 'true');
        for (let i = 0; i < 14; i += 1) {
          await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
          expect(await menu.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} left the menu`).toBe(true);
        }
        await page.keyboard.press('Escape');
        await expect(menu).toHaveCount(0);
        await expect(opener).toBeFocused();
        await expect(page.getByRole('button', WHATSAPP)).toHaveCount(1);
      });

      if (width < 1100) await test.step('a group of the menu opens, and its link opens its page', async () => {
        await open(page, '/faq');
        await header.getByRole('button', { name: 'Menu' }).click();
        const menu = page.getByRole('dialog', { name: 'Menu' });
        await menu.getByRole('button', { name: 'Experts' }).click();
        await menu.getByRole('link', { name: 'Clinical Psychologist' }).click();
        await expect(page).toHaveURL(`${baseURL}/experts/clinical-psychologist`);
        await expect(menu).toHaveCount(0);
      });
      else await test.step('the drop-downs and Book a session open their pages', async () => {
        await open(page, '/faq');
        const main = header.getByRole('navigation', { name: 'Main' });
        await main.getByRole('button', { name: 'Services' }).hover();
        await main.getByRole('link', { name: 'Elderly Care' }).click();
        await expect(page).toHaveURL(`${baseURL}/services/elderly-care`);
        await main.getByRole('button', { name: 'Conditions' }).focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        await expect(main.getByRole('link', { name: 'Anxiety' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(main.getByRole('button', { name: 'Conditions' })).toBeFocused();
        await expect(main.getByRole('link', { name: 'Anxiety' })).toHaveCount(0);
        await header.getByRole('link', { name: 'Book a session' }).click();
        await expect(page).toHaveURL(`${baseURL}/book-malayali-psychologists`);
      });

      await test.step('the footer shows on /faq', async () => {
        await open(page, '/faq');
        await expect(page.getByRole('contentinfo')).toHaveCount(1);
        await expect(page.locator('footer[data-site-footer]')).toBeVisible();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`signed in at ${width}: the avatar and My sessions after hydration, never in server HTML; no footer on /profile or /book`, async ({ page, baseURL, request }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const { api } = await startJourney(page, { baseURL, signedIn: true });

      await test.step('the server HTML of /faq, fetched with the koott_session cookie, is the signed-out header', async () => {
        const res = await request.get('/faq', { headers: { cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` } });
        expect(res.status()).toBe(200);
        const html = await res.text();
        const header = html.slice(html.indexOf('<header'), html.indexOf('</header>') + 9);
        expect(header).toContain('data-site-header="solid"');
        expect(header).not.toContain('data-signed-in');
        expect(header).toContain('>Log In<');
        // The fixture client's name, email and initials, and "My sessions", nowhere in the page.
        for (const text of [CLIENT_PROFILE.first_name, CLIENT_PROFILE.last_name, CLIENT_PROFILE.email, 'My sessions', 'Account menu']) {
          expect(html, text).not.toContain(text);
        }
        expect(header).not.toMatch(/>AM</);
      });

      await test.step('the server HTML\'s footer is byte-identical with and without the koott_session cookie (story 2.2)', async () => {
        // The footer journey below may publish the edited footer meanwhile: compare a pair fetched together, up to three times.
        let same = false;
        for (let i = 0; i < 3 && !same; i += 1) {
          const [signedOut, signedIn] = await Promise.all([
            serverFooter(request),
            serverFooter(request, '/faq', { cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` }),
          ]);
          expect(signedOut).toContain('data-site-footer');
          same = signedOut === signedIn;
        }
        expect(same, 'the footer differs for a signed-in visitor').toBe(true);
      });

      await test.step('Home\'s server HTML is the same with and without the koott_session cookie (story 3.1)', async () => {
        // Per-request nonces aside; the footer journey may publish meanwhile, so up to three pairs.
        const page_ = (headers) => request.get('/', { headers }).then((r) => r.text()).then((h) => h.replace(/nonce="[^"]*"/g, 'nonce=""'));
        let same = false;
        for (let i = 0; i < 3 && !same; i += 1) {
          const [signedOut, signedIn] = await Promise.all([
            page_({}),
            page_({ cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` }),
          ]);
          expect(signedOut).toContain('data-therapist-card');
          same = signedOut === signedIn;
        }
        expect(same, 'Home\'s server HTML differs for a signed-in visitor').toBe(true);
      });

      await test.step('after hydration: My sessions in place of Log in', async () => {
        await open(page, '/faq');
        const header = page.locator('header[data-site-header]');
        await expect(header).toHaveAttribute('data-signed-in', 'client');
        await expect(header.getByRole('link', { name: 'My sessions' })).toBeVisible();
        await expect(header.getByRole('button', { name: 'Log in' })).toHaveCount(0);
      });

      await test.step('no footer on /profile or /book/<slug>', async () => {
        for (const path of ['/profile', `/book/${THERAPIST_SLUG}`]) {
          await open(page, path);
          await expect(page.locator('main[data-page-shell]'), path).toHaveCount(1);
          await expect(page.locator('[data-site-footer]'), path).toHaveCount(0);
        }
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    if (width < 1100) test(`/lp at ${width}: the Menu button opens SiteMenu`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const { api } = await startJourney(page, { baseURL });
      await open(page, '/lp/anxiety-treatment');
      const burger = page.locator('header[data-site-header]').getByRole('button', { name: 'Menu' });
      await burger.click();
      const menu = page.getByRole('dialog', { name: 'Menu' });
      await expect(menu).toBeVisible();
      await expect(menu.getByRole('link', { name: 'Book a session' })).toBeVisible();
      await expect(page.getByRole('button', WHATSAPP)).toHaveCount(0);
      const scan = await scanScreen(page, `Frame · SiteMenu on /lp @${width}`, { include: '[data-k-sheet]' });
      expect(scan.violations.filter((v) => v.impact === 'critical' && !v.exception), 'critical axe issues in the menu').toEqual([]);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(burger).toBeFocused();
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`the navbar is the homepage's on every page at ${width}`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await startJourney(page, { baseURL });
      const look = async (path) => {
        await open(page, path);
        return page.locator('[data-top-bar]').evaluate((bar) => ({
          top: bar.getBoundingClientRect().top,
          height: bar.getBoundingClientRect().height,
          parts: [...bar.querySelectorAll('button, a, svg, img')].filter((el) => getComputedStyle(el).visibility !== 'hidden').map((el) => {
            const r = el.getBoundingClientRect();
            const c = getComputedStyle(el);
            return [el.tagName === 'BUTTON' || el.tagName === 'A' ? 'press' : el.tagName, el.children.length ? '' : el.textContent,
              Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height),
              c.color, c.backgroundColor, c.borderTopColor, c.fontFamily, c.fontSize, c.fontWeight, c.letterSpacing].join(' ');
          }),
        }));
      };
      const home = await look('/');
      for (const path of ['/book-malayali-psychologists', '/about-us', '/faq', '/services', '/counselling', '/content-library', '/blog', '/plans-pricing', '/lp/anxiety-treatment', '/ad-malayalipsychologist', '/auth/login']) {
        await test.step(path, async () => expect(await look(path)).toEqual(home));
      }
    });

    if (width >= 1100) test('each drop-down shows whole, over the page, on every kind of page', async ({ page, baseURL }) => {
      await startJourney(page, { baseURL });
      for (const size of [{ width: 1100, height: 700 }, { width: 1280, height: 900 }]) {
        await page.setViewportSize(size);
        for (const path of ['/', '/book-malayali-psychologists', '/faq', '/lp/anxiety-treatment', '/ad-malayalipsychologist', `/service-page/${THERAPIST_SLUG}`]) {
          await open(page, path);
          const main = page.getByRole('navigation', { name: 'Main' });
          for (const [name, first] of [['Experts', 'Consultant Psychologist'], ['Services', 'Individual Therapy'], ['Conditions', 'Anxiety'], ['About us', 'Careers']]) {
            await main.getByRole('button', { name }).click();
            const list = main.getByRole('list').filter({ hasText: first });
            await expect(list).toBeVisible();
            // Each link's middle, pressed there, is the link: nothing covers or clips it.
            await expect.poll(() => list.evaluate((ul) => [...ul.querySelectorAll('a')].filter((a) => {
              const r = a.getBoundingClientRect();
              return !a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) || r.right > window.innerWidth;
            }).map((a) => a.textContent)), `${path} @${size.width} ${name}: covered links`).toEqual([]);
          }
        }
      }
    });
  }
});

// Both footer groups below read the one published footer (the mock's `editedFooter`
// switch and the Next cache it fills); the journeys share one server and run fully
// parallel, so they take turns here instead of flipping the footer under each other.
test.describe('the published footer, one test at a time', () => {
test.describe.configure({ mode: 'serial' });

test.describe('the footer shows what staff publish (story 2.2, requirements 1 and 6)', () => {
  test('/faq at 390 and 1280: each edit in its place, the unsafe link left out; switched off, today\'s footer', async ({ page, baseURL, request }) => {
    test.setTimeout(180_000);
    const e = FOOTER_EDITS;
    const { api } = await startJourney(page, { baseURL });
    const footer = page.locator('footer[data-site-footer]');
    const column = (name) => footer.getByRole('heading', { level: 2, name, exact: true }).locator('xpath=..');
    const linkIn = (scope, l) => scope.getByRole('link', { name: l.label, exact: true });

    try {
      await test.step('publish the edited footer', () => publishEditedFooter(request, true));
      for (const width of [390, 1280]) {
        await test.step(`the edits in their places at ${width}`, async () => {
          await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          await open(page, '/faq');
          await expect(footer).toBeVisible();
          // The Figma footer (18 Dec, D1.3): each top-row column its own section, the second
          // row's first column and Join us under About Koott, the sitemap at the end of Links.
          await expect(linkIn(column('Services'), e.experts)).toHaveAttribute('href', e.experts.href);
          await expect(linkIn(column('About Koott'), e.koott)).toHaveAttribute('href', e.koott.href);
          await expect(linkIn(column('About Koott'), e.join)).toHaveAttribute('href', e.join.href);
          await expect(linkIn(column('About Koott'), e.support)).toHaveAttribute('href', e.support.href);
          const legal = column('Links');
          await expect(linkIn(legal, e.legal)).toHaveAttribute('href', e.legal.href);
          await expect(legal.getByRole('link').last()).toHaveText(e.sitemap.label);
          await expect(legal.getByRole('link').last()).toHaveAttribute('href', e.sitemap.href);
          await expect(linkIn(column('About Koott'), { label: 'About Us' })).toHaveAttribute('href', '/about-us');
          const social = footer.getByRole('link', { name: e.social.label, exact: true });
          await expect(social).toHaveAttribute('href', e.social.href);
          await expect(social).toHaveAttribute('target', '_blank');
          for (const t of [e.copyright, e.crisis, e.helpline, `${e.company}, ${e.address.join(', ')}`]) {
            await expect(footer.getByText(t, { exact: true })).toHaveCount(1);
          }
          await expect(footer.getByText(e.unsafe.label)).toHaveCount(0);
          await expect(footer.locator('a[href^="javascript:" i]')).toHaveCount(0);
          // One heading per section with a live link, in Figma's two columns; email and WhatsApp from lib/contact, no pills.
          // D6.4 put Experts and Treatment Approaches live, so their sections show (D1.3's list).
          await expect(footer.getByRole('heading', { level: 2 })).toHaveText(['Experts', 'Services', 'About Koott', 'Links', 'Locations', 'Treatment Approaches', 'Conditions', 'Resources']);
          await expect(footer.getByRole('link', { name: 'Chat with us', exact: true })).toHaveCount(0);
          await expect(footer.getByRole('link', { name: 'care@koott.in', exact: true })).toHaveCount(1);
        });
      }
    } finally {
      await test.step('withdraw it: today\'s footer again', () => publishEditedFooter(request, false));
    }

    await test.step('switched off: today\'s footer on /faq', async () => {
      await open(page, '/faq');
      await expect(footer.getByText('© Copyright 2026 Koott. All Rights Reserved.', { exact: true })).toHaveCount(1); // D11.6, Figma's words
      await expect(footer.getByRole('link', { name: e.experts.label })).toHaveCount(0);
      await expect(linkIn(column('Services'), { label: 'Couple Therapy' })).toHaveAttribute('href', '/online-couples-therapy');
    });
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });
});

/**
 * Story 14.1, requirement 8: one footer, one look. On the pages that used to
 * wear `.legacy` (About, FAQ, Pricing) the old layer's 0.01em letter spacing
 * wrapped one footer link at 390, making the footer 24px taller. With the layer
 * gone their footer must match a reference page's (Home) at the same width:
 * the same height, and every text line breaking at the same words.
 */
const footerLook = (page) => page.locator('[data-site-footer]').first().evaluate((footer) => {
  const lines = [];
  for (const el of footer.querySelectorAll('a, button, p, li, span, [role="heading"], h2, h3')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!el.checkVisibility()) continue;
    // One rect per line box: the count is the element's line breaks.
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
    lines.push(`${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}: ${tops.size}`);
  }
  // Home's footer is the `overlap` variant: its last section slides 120px over the
  // footer (margin-top -120px, padding-top 120px). That band is Home's section, not
  // the footer's content, so the height compared is the content's.
  const padTop = parseFloat(getComputedStyle(footer).paddingTop) || 0;
  return { height: Math.round(footer.getBoundingClientRect().height - padTop), lines };
});

for (const width of [390, 1280]) {
  test.describe(`the footer on the former legacy pages at ${width} (story 14.1)`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`About, FAQ and Pricing draw Home's footer at ${width}`, async ({ page, baseURL, request }) => {
      const { api } = await startJourney(page, { baseURL });
      // Today's footer on every page: the editor test above may have left its edits
      // published in the Next cache (the journeys share one server).
      await publishEditedFooter(request, false);
      await open(page, '/');
      const reference = await footerLook(page);
      expect(reference.lines.length).toBeGreaterThan(10);
      for (const path of ['/about-us', '/faq', '/plans-pricing']) {
        await test.step(path, async () => {
          await open(page, path);
          expect(await footerLook(page), `${path} footer vs Home's @${width}`).toEqual(reference);
        });
      }
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });
  });
}
});
