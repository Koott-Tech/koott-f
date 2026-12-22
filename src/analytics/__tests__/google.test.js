/** @jest-environment jsdom */
// Story 6.1: what Google's tag is given (the real tag is never loaded: jsdom fetches no
// script). Nothing before a yes, redacted facts before any config, each event for one
// platform, Ads never on a condition page, and a withdrawn yes stops and cleans up.
import { BOTH, DEFAULT, ON, storeConsent, setSwitches } from '../__fixtures__/switches';

jest.mock('../../lib/api/client', () => ({ analyticsApi: { consent: jest.fn(() => Promise.resolve()) } }));

const ADS = 'AW-000000000';
const GA = 'G-TEST000000';
const goTo = (url) => window.history.replaceState(null, '', url);
const scripts = () => [...document.querySelectorAll('script')].map((s) => s.src);
/** The calls so far, as plain arrays. */
const calls = () => (window.dataLayer || []).map((a) => Array.from(a));
const only = (kind) => calls().filter(([k]) => k === kind);

let google; let consent;
beforeEach(() => {
  jest.resetModules();
  document.head.innerHTML = '';
  document.title = 'Depression treatment in Malayalam';
  delete window.dataLayer;
  delete window[`ga-disable-${GA}`];
  localStorage.clear();
  setSwitches(ON);
  goTo('/');
  consent = require('../consent');
  google = require('../google');
});
afterAll(() => setSwitches({}));

describe('nothing loads', () => {
  test.each([
    ['no choice yet', null, ON],
    ['everything declined', { analytics: false, advertising: false }, ON],
    ['everything accepted, nothing switched on', BOTH, {}],
    ['advertising not accepted, only Ads on', DEFAULT, { ...ON, NEXT_PUBLIC_GA_ENABLED: '' }],
  ])('%s', (_, choice, env) => {
    setSwitches(env);
    storeConsent(choice);
    google.googlePage();
    expect(google.googleConversion('ads', { value: 1, currency: 'INR', transactionId: 'p' }, jest.fn())).toBe(false);
    expect(scripts()).toEqual([]);
    expect(window.dataLayer).toBeUndefined();
  });
});

test('analytics only: Analytics alone, with ad storage denied and no advertising features', () => {
  storeConsent(DEFAULT);
  google.googlePage();
  expect(scripts()).toEqual([`https://www.googletagmanager.com/gtag/js?id=${GA}`]);
  expect(only('consent')).toEqual([['consent', 'default', {
    analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  }]]);
  expect(only('config')).toEqual([['config', GA, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false }]]);
  expect(only('event')).toHaveLength(1);
});

test('both accepted: one script, both configured, the redacted page told before either; the page view is for Analytics only', () => {
  storeConsent(BOTH);
  goTo('/book/meera-nair?utm_term=panic&utm_source=google');
  google.googlePage();
  expect(scripts()).toHaveLength(1);
  expect(calls().map(([k]) => k)).toEqual(['js', 'consent', 'set', 'config', 'config', 'event']);
  const facts = { page_location: 'http://localhost/book?utm_source=google', page_title: 'Booking | Koott', page_referrer: '' };
  expect(only('set')).toEqual([['set', facts]]);
  expect(only('config').map(([, id]) => id)).toEqual([GA, ADS]);
  expect(only('config')[1][2]).toEqual({ send_page_view: false, allow_ad_personalization_signals: false, allow_enhanced_conversions: false });
  expect(only('event')).toEqual([['event', 'page_view', { send_to: GA, page_path: '/book', ...facts }]]);
});

test('one page view per route, also when it is asked twice or the cookie choice changes; a return visit counts again', () => {
  storeConsent(DEFAULT);
  google.googlePage(); google.googlePage();
  storeConsent(BOTH); google.googlePage();
  expect(only('event')).toHaveLength(1);
  goTo('/faq'); google.googlePage();
  goTo('/'); google.googlePage();
  expect(only('event').map(([, , e]) => e.page_path)).toEqual(['/', '/faq', '/']);
});

test('landing on a condition page: Ads waits for the next page, and gets the click id the session arrived with', () => {
  storeConsent(BOTH);
  localStorage.setItem('koott_st', JSON.stringify({ sid: 's', touch: { gclid: 'Click-1', utm_term: 'panic' } }));
  goTo('/anxiety-treatment');
  google.googlePage();
  expect(only('config').map(([, id]) => id)).toEqual([GA]);
  goTo('/book-malayali-psychologists');
  google.googlePage();
  expect(only('config').map(([, id]) => id)).toEqual([GA, ADS]);
  expect(only('set').at(-1)[1].page_location).toBe('http://localhost/book-malayali-psychologists?gclid=Click-1');
  expect(JSON.stringify(calls())).not.toMatch(/anxiety|panic|depression/i);
});

test('a conversion: exactly the event, amount, currency and payment id, on a fixed page', () => {
  storeConsent(BOTH);
  goTo('/payment/success?razorpay_order_id=order_1&razorpay_signature=s');
  const done = jest.fn();
  const c = { value: 1500, currency: 'INR', transactionId: 'pay-id-1' };
  expect(google.googleConversion('ads', c, done)).toBe(true);
  expect(google.googleConversion('analytics', c, done)).toBe(true);
  const fields = {
    value: 1500, currency: 'INR', transaction_id: 'pay-id-1', event_callback: done,
    page_location: 'http://localhost/payment/success', page_title: 'Page | Koott', page_referrer: '',
  };
  expect(only('event')).toEqual([
    ['event', 'conversion', { send_to: `${ADS}/TestLabel`, ...fields }],
    ['event', 'purchase', { send_to: GA, ...fields }],
  ]);
  expect(JSON.stringify(calls())).not.toMatch(/order_1/);
});

test('Analytics\' purchase needs the advertising yes too; Ads\' conversion does not need the analytics one', () => {
  const c = { value: 1, currency: 'INR', transactionId: 'p' };
  storeConsent(DEFAULT);
  expect(google.googleConversion('analytics', c, jest.fn())).toBe(false);
  storeConsent({ analytics: false, advertising: true });
  expect(google.googleConversion('analytics', c, jest.fn())).toBe(false);
  expect(google.googleConversion('ads', c, jest.fn())).toBe(true);
});

describe('a yes taken back', () => {
  const cookies = () => document.cookie.split('; ').map((c) => c.split('=')[0]).sort();
  const setAll = () => {
    ['_gcl_au', '_gcl_aw', '_gac_G-1', '_fbp', '_fbc', '_ga', '_ga_TEST000000', 'koott_aid'].forEach((n) => { document.cookie = `${n}=1; Path=/`; });
    localStorage.setItem('_gcl_ls', '1');
  };
  afterEach(() => cookies().forEach((n) => { document.cookie = `${n}=; Max-Age=0; Path=/`; }));

  test('advertising: its cookies and Google\'s storage key go, Analytics stays, nothing more is told to Ads and no "denied" is sent', () => {
    consent.setConsent(BOTH);
    google.googlePage();
    setAll();
    const before = calls().length;
    consent.setConsent(DEFAULT);
    expect(cookies()).toEqual(['_ga', '_ga_TEST000000', 'koott_aid']);
    expect(localStorage.getItem('_gcl_ls')).toBeNull();
    expect(google.googleConversion('ads', { value: 1, currency: 'INR', transactionId: 'p' }, jest.fn())).toBe(false);
    expect(calls()).toHaveLength(before);
    expect(window[`ga-disable-${GA}`]).toBe(false);
  });

  test('analytics: its cookies go and Google\'s own off switch is set, until it is accepted again', () => {
    consent.setConsent(BOTH);
    google.googlePage();
    setAll();
    consent.setConsent({ analytics: false, advertising: true });
    expect(cookies()).toEqual(['_fbc', '_fbp', '_gac_G-1', '_gcl_au', '_gcl_aw', 'koott_aid']);
    expect(window[`ga-disable-${GA}`]).toBe(true);
    consent.setConsent(BOTH);
    expect(window[`ga-disable-${GA}`]).toBe(false);
  });

  test('a no that never followed a yes deletes nothing (the live site shares the domain)', () => {
    setAll();
    consent.setConsent(DEFAULT);
    expect(cookies()).toHaveLength(8);
  });
});
