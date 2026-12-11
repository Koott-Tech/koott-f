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
import { REFUND_ID, SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { WIDTHS, contentArea, openForCapture, platformScreenshotOptions, settle } from './capture.mjs';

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
