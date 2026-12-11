// The site frame on real routes (story 2.1, requirements 15 and 18), on the
// production build and the mock backend.
//
// The walk (requirement 15; Verify): every route of requirements 8–13 the mock
// backend can serve, at 390 and 1280: no KoottHeader (`header.kh`), KoottFooter
// (`footer.kf`) or WhatsAppWidget (`.whatsapp-widget-container`) markup; the
// SiteHeader at the widths its route asks for; SiteFooter only where the story
// puts it; exactly one "Chat with us on WhatsApp" button, none on /book/* and
// /service-page/*. Staff portals, /staff-login and /dev/* show no public frame
// (/board-kit is development only: a production build answers 404).
//
// The frame journey (requirement 18): signed out, "Log in" opens the popup in
// place; signed in through signIn(), the avatar and "My sessions" appear after
// hydration while the server HTML of the same page (fetched with the
// koott_session cookie) has no name, initial or "My sessions"; SiteMenu opens,
// Tab stays inside, Esc returns focus, the WhatsApp button is named and hidden
// while it is open; "How it works" lands on /#how; the footer shows on /faq and
// not on /profile or /book/<slug>; /lp opens SiteMenu from its burger. Every
// test records 0 CSP violations and no call without a fixture.

import { expect, test } from '@playwright/test';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { CLIENT_PROFILE, REFUND_ID, SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS, signIn } from '../support/mockBackend.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const OLD_FRAME = 'header.kh, footer.kf, .whatsapp-widget-container';
const WHATSAPP = { name: 'Chat with us on WhatsApp', exact: true };

// header: 'all' (solid SiteHeader at every width), 'md' (from 768 only), 'none'
// (the page draws its own bar). backBar: PageShell's BackBar below 768.
const PUBLIC = { header: 'all', footer: true, whatsapp: true };
const ACCOUNT = { client: true, header: 'md', footer: false, whatsapp: true };
const APP = { header: 'all', footer: false, whatsapp: true };

/** Requirements 8–13, as far as the mock backend serves them (see the story's Group D Status for the rest). */
const ROUTES = [
  // Requirement 8: public pages.
  ...['/about-us', '/plans-pricing', '/faq', '/get-in-touch', '/blog', '/jobs', '/career', '/events', '/event-list',
    '/counselling', '/assessments', '/better-parenting', '/anxiety-treatment', '/book-malayali-psychologists',
    '/online-child-psychologist', '/privacy-policy', '/refund-policy', '/terms-and-conditions',
    '/therapy-agreement', '/ads', '/kit', '/no-such-page-e2e'].map((path) => ({ path, ...PUBLIC })),
  // The old listing address: the page sends visitors on to /online-child-psychologist.
  { path: '/therapist-profile', at: '/online-child-psychologist', ...PUBLIC },
  // Requirement 9: Home draws its own bar.
  { path: '/', header: 'none', footer: true, whatsapp: true },
  // Requirement 11.
  { path: `/service-page/${THERAPIST_SLUG}`, header: 'md', footer: true, whatsapp: false },
  { path: `/book/${THERAPIST_SLUG}`, client: true, header: 'md', footer: false, whatsapp: false },
  { path: '/conditions/anxiety', ...PUBLIC },
  ...['/profile', '/profile/sessions', `/profile/sessions/${SESSION_ID}`, '/profile/payments', '/profile/refunds',
    `/profile/refunds/${REFUND_ID}`].map((path) => ({ path, ...ACCOUNT })),
  // Requirement 12.
  ...['/profile/profile', '/profile/packages', '/profile/reports', '/profile/receipts']
    .map((path) => ({ path, ...ACCOUNT, backBar: true })),
  ...['/dashboard', '/payment/success', '/payment/failure', '/auth/callback'].map((path) => ({ path, client: true, ...APP })),
  // Requirement 13.
  { path: '/lp/anxiety-treatment', header: 'none', footer: true, whatsapp: true },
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
    whatsapp: all(`a[aria-label="${name}"]`).filter((a) => !a.closest('[aria-hidden="true"]')).length,
    backBar: shown(main[0]?.previousElementSibling?.querySelector('button[aria-label="Back"]')),
  };
}, { old: OLD_FRAME, name: WHATSAPP.name });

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
    test(`signed out at ${width}: Log in in place, SiteMenu, WhatsApp, How it works, the footer`, async ({ page, baseURL }) => {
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
        await expect(page.getByRole('link', WHATSAPP)).toHaveCount(1);
        await expect(page.getByRole('link', WHATSAPP)).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=/);
      });

      await test.step('SiteMenu opens; Tab stays inside; WhatsApp hidden while open; Esc returns focus', async () => {
        // On a phone the header's Menu button opens it. From 1024 the header shows its
        // links instead, and the same SiteMenu opens from /lp's burger.
        if (width >= 1024) await open(page, '/lp/anxiety-treatment');
        const opener = width >= 1024 ? page.locator('button.l2-burger') : header.getByRole('button', { name: 'Menu' });
        await opener.focus();
        await page.keyboard.press('Enter');
        const menu = page.getByRole('dialog', { name: 'Menu' });
        await expect(menu).toBeVisible();
        await expect(page.getByRole('link', WHATSAPP)).toHaveCount(0);
        await expect(page.locator('[data-whatsapp-button]').first()).toHaveAttribute('data-hidden', 'true');
        for (let i = 0; i < 14; i += 1) {
          await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
          expect(await menu.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} left the menu`).toBe(true);
        }
        await page.keyboard.press('Escape');
        await expect(menu).toHaveCount(0);
        await expect(opener).toBeFocused();
        await expect(page.getByRole('link', WHATSAPP)).toHaveCount(1);
      });

      await test.step('"How it works" lands on /#how', async () => {
        await open(page, '/faq');
        if (width >= 1024) {
          await header.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'How it works' }).click();
        } else {
          await header.getByRole('button', { name: 'Menu' }).click();
          await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'How it works' }).click();
        }
        await expect(page).toHaveURL(`${baseURL}/#how`);
        await expect(page.locator('#how')).toBeAttached();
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
        expect(header).toContain('>Log in<');
        // The fixture client's name, email and initials, and "My sessions", nowhere in the page.
        for (const text of [CLIENT_PROFILE.first_name, CLIENT_PROFILE.last_name, CLIENT_PROFILE.email, 'My sessions', 'Account menu']) {
          expect(html, text).not.toContain(text);
        }
        expect(header).not.toMatch(/>AM</);
      });

      await test.step('after hydration: the avatar, and My sessions beside it from 1024', async () => {
        await open(page, '/faq');
        const header = page.locator('header[data-site-header]');
        await expect(header).toHaveAttribute('data-signed-in', 'client');
        await expect(header.getByRole('button', { name: 'Account menu' })).toBeVisible();
        await expect(header.getByRole('button', { name: 'Log in' })).toHaveCount(0);
        const mySessions = header.getByRole('link', { name: 'My sessions' });
        if (width >= 1024) await expect(mySessions).toBeVisible();
        else await expect(mySessions).toBeHidden();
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

    test(`/lp at ${width}: the burger opens SiteMenu`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const { api } = await startJourney(page, { baseURL });
      await open(page, '/lp/anxiety-treatment');
      const burger = page.locator('button.l2-burger');
      await expect(burger).toHaveAttribute('aria-label', 'Menu');
      await burger.click();
      const menu = page.getByRole('dialog', { name: 'Menu' });
      await expect(menu).toBeVisible();
      await expect(menu.getByRole('link', { name: 'Find a therapist' })).toBeVisible();
      await expect(page.getByRole('link', WHATSAPP)).toHaveCount(0);
      const scan = await scanScreen(page, `Frame · SiteMenu on /lp @${width}`, { include: '[data-k-sheet]' });
      expect(scan.violations.filter((v) => v.impact === 'critical' && !v.exception), 'critical axe issues in the menu').toEqual([]);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(burger).toBeFocused();
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  }
});
