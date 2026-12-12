// EX-1 screenshot gate: each reference page's content area (everything between
// the site header and footer, including the phone BackBar a page draws itself)
// at the seven EX-1 widths, against the committed baseline, zero pixels allowed.
// A failing test is named "<page> @ <width>px"; Playwright saves the expected,
// actual and diff images under test-results/gate/.
//
// Each page lists its route, whether it needs the signed-in fixture client, and
// `ready`: an element only the loaded page draws (fixture data, not a skeleton).
// That element also says which branch of <body> is the content area
// (capture.mjs). `capture` narrows the shot further (the login sheet is a dialog
// over Home, so only the sheet is captured).

import { expect, test } from '@playwright/test';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { REFUND_ID, SESSION_ID, followUpSuggestion } from '../support/mock/fixtures/client.mjs';
import { WIDTHS, advance, contentArea, openForCapture, platformScreenshotOptions, ringMaskedOptions, settle } from './capture.mjs';

const PAGES = [
  { id: 'home', name: 'Home', path: '/', ready: (p) => p.getByText('Meera Nair', { exact: true }) },
  { id: 'therapist-profile', name: 'Therapist profile', path: `/service-page/${THERAPIST_SLUG}`, ready: (p) => p.getByRole('heading', { name: 'Meera Nair' }) },
  { id: 'booking', name: 'Booking', path: `/book/${THERAPIST_SLUG}`, client: true, ready: (p) => p.getByText('Meera Nair') },
  {
    id: 'login-sheet',
    name: 'Login sheet',
    path: '/?login=1',
    ready: (p) => p.getByRole('dialog'),
    capture: (p) => p.getByRole('dialog').locator('.lgn-wrap'),
  },
  { id: 'account', name: 'Account', path: '/profile', client: true, ready: (p) => p.getByRole('heading', { level: 1, name: 'Asha Menon' }) },
  { id: 'my-sessions', name: 'My sessions', path: '/profile/sessions', client: true, ready: (p) => p.getByText('Meera Nair') },
  { id: 'session-details', name: 'Session details', path: `/profile/sessions/${SESSION_ID}`, client: true, ready: (p) => p.getByText('Meera Nair') },
  { id: 'payments', name: 'Payments', path: '/profile/payments', client: true, ready: (p) => p.getByText('₹8,100') },
  { id: 'refunds', name: 'Refunds', path: '/profile/refunds', client: true, ready: (p) => p.getByText('₹1,200') },
  { id: 'refund-details', name: 'Refund details', path: `/profile/refunds/${REFUND_ID}`, client: true, ready: (p) => p.getByRole('heading', { name: 'Refund completed' }) },
  { id: 'ad-landing', name: 'Ad landing', path: '/lp/anxiety-treatment', ready: (p) => p.getByText('Meera Nair') },
  { id: 'concern-page', name: 'Concern page', path: '/conditions/anxiety', ready: (p) => p.getByRole('heading', { level: 1 }) },
];

for (const pg of PAGES) {
  test.describe(pg.name, () => {
    for (const width of WIDTHS) {
      test(`${pg.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: pg.path, width, client: pg.client, appOrigin: baseURL });
        const anchor = pg.ready(page);
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        const root = await contentArea(page, anchor);
        const target = pg.capture ? pg.capture(page) : root;
        // Every call the page made has a fixture answer: a 404 from the mock would
        // mean the page is drawing an error or empty state the baseline didn't see.
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        // The report-only CSP (story 10.2) would have blocked nothing on this page.
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        // Linux masks the cards' concern-chip marquee (see platformScreenshotOptions).
        await expect(target).toHaveScreenshot(`${pg.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}

/* Home states the 84 shots above don't take (story 3.1, requirement 1). Recorded
   from the code as it was before Home moved onto shared parts, so the move is
   checked in these states too. Each opens Home as above, does one thing, puts
   the page back at the top and lets the fake clock run, then captures.
     FAQ        the second question open (the first is open on load, so it is
                already in the Home shots): the toggle state
     tab        "Clinical Psychology" picked: the filtered list and the tab's bar
     follow-up  the signed-in client's follow-up sheet (FollowUpSheet), the sheet only
   FAQ and tab mask the cards' portrait ring (ringMaskedOptions: a known flake,
   fix held); the follow-up sheet has no ring in view, so it masks nothing more. */
const toTop = async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await advance(page);
};
const HOME_STATES = [
  {
    id: 'home-faq-second-open',
    name: 'Home · FAQ second question open',
    maskRing: true,
    act: async (p) => {
      await p.getByRole('button', { name: 'Can I reschedule or cancel?' }).click();
      await toTop(p);
    },
  },
  {
    id: 'home-tab-clinical',
    name: 'Home · Clinical Psychology tab',
    maskRing: true,
    act: async (p) => {
      await p.getByRole('button', { name: 'Clinical Psychology', exact: true }).click();
      await toTop(p);
    },
  },
  {
    id: 'home-follow-up-sheet',
    name: 'Home · follow-up sheet',
    client: true,
    overrides: { 'GET /clients/follow-up': followUpSuggestion },
    act: async (p) => {
      await p.getByRole('dialog').getByRole('button', { name: 'Book another therapist' }).waitFor({ state: 'visible' });
      await advance(p);
    },
    // The sheet itself (the one div in the dialog that takes focus), not the veil over the page.
    capture: (p) => p.getByRole('dialog').locator('div[tabindex="-1"]'),
  },
];

test.describe('Home states', () => {
  for (const st of HOME_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/', width, client: st.client, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByText('Meera Nair', { exact: true });
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, st.maskRing ? ringMaskedOptions(page) : platformScreenshotOptions(page));
      });
    }
  }
});

/* Ad landing states the 7 Ad landing shots don't take (story 3.10, requirement 1).
   Recorded from the code as it was before /lp moved onto shared parts (Landing2
   and its injected LANDING2_CSS), so the move is checked in these states too.
     second slug  /lp/marital-counseling: another condition's copy, three plans
                  (two "Also available" rows) and a higher starting price
     FAQ          the first question open (every question is closed on load)
     learn        "How therapy helps" open (the first item is open on load, so it
                  is already in the Ad landing shots): the accordion's toggle state
   Each masks the cards' portrait ring (ringMaskedOptions: a known flake, fix held). */
const AD_LANDING_STATES = [
  { id: 'ad-landing-second-slug', name: 'Ad landing · second condition', path: '/lp/marital-counseling' },
  {
    id: 'ad-landing-faq-open',
    name: 'Ad landing · first FAQ question open',
    act: async (p) => {
      await p.getByRole('button', { name: 'How do I know if I need professional help for my anxiety?' }).click();
      await toTop(p);
    },
  },
  {
    id: 'ad-landing-learn-second-open',
    name: 'Ad landing · How therapy helps open',
    act: async (p) => {
      await p.getByRole('button', { name: 'How therapy helps' }).click();
      await toTop(p);
    },
  },
];

test.describe('Ad landing states', () => {
  for (const st of AD_LANDING_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: st.path || '/lp/anxiety-treatment', width, appOrigin: baseURL });
        const anchor = page.getByText('Meera Nair');
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        if (st.act) await st.act(page);
        const root = await contentArea(page, anchor);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(root).toHaveScreenshot(`${st.id}-${width}.png`, ringMaskedOptions(page));
      });
    }
  }
});
