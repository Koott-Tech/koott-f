/** @jest-environment jsdom */
// Story 6.1, requirement 3: the Meta pixel always sends the page's real address and
// referrer, so it runs on a few plain pages only. Never a Purchase: koott-b sends it.
import { BOTH, ON, storeConsent, setSwitches } from '../__fixtures__/switches';

jest.mock('../../lib/api/client', () => ({ analyticsApi: { consent: jest.fn() } }));

let meta;
const goTo = (url) => window.history.replaceState(null, '', url);
const referrer = (value) => Object.defineProperty(document, 'referrer', { value, configurable: true });
const pixelScript = () => document.querySelector('script[src*="connect.facebook.net"]');
const scriptRuns = () => pixelScript().onload();
const tracked = () => (window.fbq?.queue || []).map((a) => Array.from(a)).filter(([k]) => k === 'track').map(([, ...a]) => a);

beforeEach(() => {
  jest.resetModules();
  document.head.innerHTML = '<script></script>'; // the snippet puts itself before the page's first script
  delete window.fbq; delete window._fbq;
  localStorage.clear();
  setSwitches(ON);
  storeConsent(BOTH);
  referrer('');
  goTo('/');
  meta = require('../meta');
});
afterAll(() => { setSwitches({}); delete document.referrer; });

test('a plain page: set up with nothing automatic, then the event', () => {
  meta.forwardToMeta('page_view', undefined, true);
  scriptRuns();
  expect(window.fbq.disablePushState).toBe(true);
  expect(window.fbq.queue.map((a) => Array.from(a))).toEqual([
    ['set', 'autoConfig', false, '000000000000000'], ['init', '000000000000000'], ['track', 'PageView', {}],
  ]);
});

test.each([
  ['/', '', true],
  ['/plans-pricing?utm_source=meta&utm_medium=cpc&fbclid=x', '', true],
  ['/faq', 'https://www.google.com/', true],
  ['/faq', 'http://localhost/about-us', true],
  ['/anxiety-treatment', '', false],
  ['/post/abuse', '', false],
  ['/book/meera-nair', '', false],
  ['/payment/success?razorpay_order_id=order_1', '', false],
  ['/profile/sessions', '', false],
  ['/?utm_term=panic', '', false],
  ['/?utm_campaign=depression', '', false],
  ['/book-malayali-psychologists?concern=ocd', '', false],
  ['/#anxiety', '', false],
  ['/', 'http://localhost/anxiety-treatment', false],
  ['/', 'http://localhost/book-malayali-psychologists?concern=ocd', false],
  ['/', 'https://other.example/depression-help', false],
])('%s from "%s": pixel %s', (url, from, runs) => {
  goTo(url);
  referrer(from);
  meta.forwardToMeta('page_view', undefined, true);
  expect(Boolean(pixelScript())).toBe(runs);
});

test('an event still waiting for the script is dropped when the visitor has moved to a condition page, or said no', () => {
  meta.forwardToMeta('page_view', undefined, true);
  goTo('/anxiety-treatment');
  scriptRuns();
  expect(tracked()).toEqual([]);
  goTo('/faq');
  meta.forwardToMeta('contact_clicked', undefined, true);
  expect(tracked()).toEqual([['Contact', {}]]);
});

test('off without its switch, without the yes, and for anything not on the list; a Purchase is never sent', () => {
  meta.forwardToMeta('page_view', undefined, false);
  for (const name of ['payment_success', 'purchase', 'Purchase', 'payment_opened']) meta.forwardToMeta(name, 1500, true);
  setSwitches({ ...ON, NEXT_PUBLIC_META_PIXEL_ENABLED: 'false' });
  meta.forwardToMeta('page_view', undefined, true);
  expect(pixelScript()).toBeNull();
});
