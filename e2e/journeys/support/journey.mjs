// Setting a journey up: the fixtures' clock, a returning visitor's storage (no
// splash, no cookie banner), the mock backend in the browser (its `state` changes
// as the journey goes), Razorpay's checkout stubbed, and — for journeys that start
// signed in — the fixture client signed in the one way tests sign in (signIn).
//
//   const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
//   await startJourney(page, { baseURL, signedIn: true, pack: false });   // she holds no pack: Book now, and a plan to choose
//   await startJourney(page, { baseURL, newVisitor: true });   // no cookie choice yet: the banner opens
//
// The clock starts at FIXED_NOW (Tue 8 Dec 2026, 10:00 IST) and then runs, so
// the 24-hour rules, "Immediate availability" and the fixture dates line up, and
// the page's own timers still fire.

import { FIXED_NOW_MS } from '../../support/mock/clock.mjs';
import { installMockBackend } from '../../support/mock/browser.mjs';
import { signIn } from '../../support/mockBackend.mjs';
import { skipSplashAndConsent } from '../../gate/capture.mjs';
import { stubRazorpay } from './razorpay-stub.mjs';

export async function startJourney(page, { baseURL, signedIn = false, newVisitor = false, pack = true, overrides = {}, payment = 'success' } = {}) {
  // The fixture client holds a 6-session pack with Meera, whose profile then says "Book session 4".
  const answers = pack ? overrides : { 'GET /clients/packages': () => ({ clientPackages: [] }), ...overrides };
  await page.clock.install({ time: FIXED_NOW_MS });
  if (newVisitor) await page.addInitScript(() => sessionStorage.setItem('koott_splash_seen', '1'));
  else await skipSplashAndConsent(page);
  const api = await installMockBackend(page, { appOrigin: baseURL, overrides: answers });
  const checkout = await stubRazorpay(page, { outcome: payment });
  if (signedIn) await signIn(page, 'client');
  return { api, checkout };
}

/** The calls the mock had no answer for, minus ones a journey expects to be missing. */
export const unexpectedMisses = (api, allowed = []) => api.unmatched.filter((u) => !allowed.some((a) => u.startsWith(a)));
