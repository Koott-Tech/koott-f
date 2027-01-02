/** @jest-environment jsdom */
// 2 January 2027: a visitor in India is not asked until 13 May 2027. Analytics and
// advertising are on there until turned off; everywhere else nothing runs before a yes.
import { BOTH, ON, setSwitches } from '../__fixtures__/switches';

const mockApi = { consent: jest.fn(), events: jest.fn(), beacon: jest.fn(), identify: jest.fn() };
const mockState = jest.fn();
jest.mock('../../lib/api/client', () => ({ analyticsApi: mockApi, checkoutApi: { paymentState: (...a) => mockState(...a) } }));

const NONE = { analytics: false, advertising: false };
const cookies = () => document.cookie.split('; ').filter(Boolean).map((c) => c.split('=')[0]);
const onDevice = () => [...cookies(), ...Object.keys(localStorage), ...Object.keys(sessionStorage)].sort();
const KEPT = ['koott_aid', 'koott_ft', 'koott_geo', 'koott_notice', 'koott_sid', 'koott_st'];
const sent = () => mockApi.events.mock.calls.map(([body]) => JSON.parse(body));
const from = (country) => { global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ country }) }); };
const settle = (ms = 3000) => jest.advanceTimersByTimeAsync(ms);

const listening = [];
const add = window.addEventListener.bind(window);
window.addEventListener = (...args) => { listening.push(args); add(...args); };
function pageLoad(url = '/') {
  listening.splice(0).forEach((args) => window.removeEventListener(...args));
  jest.resetModules();
  window.history.replaceState(null, '', url);
  delete window.dataLayer; delete window.fbq; delete window._fbq;
  const a = require('../index');
  a.refreshIdentity(); a.track('page_view');
  return a;
}

beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse('2027-01-20T10:00:00+05:30') });
  Object.values(mockApi).forEach((fn) => fn.mockReset().mockResolvedValue({}));
  setSwitches(ON);
  localStorage.clear(); sessionStorage.clear();
  cookies().forEach((n) => { document.cookie = `${n}=; Max-Age=0; Path=/`; });
  document.head.innerHTML = '<script></script>';
  from('IN');
});
afterEach(() => { jest.useRealTimers(); delete global.fetch; });
afterAll(() => setSwitches({}));

test('India: on once the country is known, and never recorded as a choice', async () => {
  const a = pageLoad('/?fbclid=Click-1');
  expect(a.getConsent()).toBeNull(); // not before
  expect(onDevice()).toEqual([]);
  await settle();
  expect(a.getConsent()).toMatchObject(BOTH);
  expect(sent()[0].events.map((e) => e.name)).toEqual(['page_view']);
  expect(sent()[0].context).toMatchObject({ touch: { fbclid: 'Click-1' }, consent: { ...BOTH, version: 'india-notice' } });
  document.querySelector('script[src*="fbevents"]').onload();
  expect(window.fbq.queue.map((args) => args[1])).toContain('PageView'); // the landing page too
  expect(onDevice()).toEqual(KEPT);
  expect(mockApi.consent).not.toHaveBeenCalled();
});

test('India: the next page load is the same visitor, at once; a new visit too, once the country is known', async () => {
  const first = pageLoad(); await settle();
  const { anonymousId } = first.analyticsContext();
  expect(pageLoad('/faq').getConsent()).toMatchObject(BOTH);
  sessionStorage.clear();
  const later = pageLoad();
  expect(later.getConsent()).toBeNull();
  await settle();
  expect(later.analyticsContext().anonymousId).toBe(anonymousId);
});

test('India: turned off in Cookie settings, it stays off and what was stored goes', async () => {
  const a = pageLoad(); await settle();
  const { anonymousId } = a.analyticsContext();
  document.cookie = '_ga=1; Path=/'; document.cookie = '_fbp=1; Path=/';
  a.chooseCookies(NONE, 'settings');
  expect(onDevice()).toEqual(['koott_consent']);
  expect(mockApi.consent.mock.calls[0][0]).toMatchObject({ anonymousId, ...NONE, version: 'v2', source: 'settings' });
  mockApi.events.mockClear();
  const next = pageLoad('/faq'); await settle();
  expect(next.getConsent()).toMatchObject(NONE);
  expect(mockApi.events).not.toHaveBeenCalled();
});

test('India: turned off in another tab, it goes here too', async () => {
  const a = pageLoad(); await settle();
  sessionStorage.setItem('ph_key_window_id', '1');
  localStorage.setItem('koott_consent', JSON.stringify({ ...NONE, version: 'v2', at: 1 }));
  localStorage.removeItem('koott_notice');
  window.dispatchEvent(new StorageEvent('storage', { key: 'koott_consent', oldValue: null }));
  expect(a.getConsent()).toMatchObject(NONE);
  expect(onDevice()).toEqual(['koott_consent']);
});

test.each([['abroad', 'GB', '2027-01-21'], ['unknown', null, '2027-01-21'], ['India on 13 May 2027', 'IN', '2027-05-13']])('%s: asked, and what India\'s rule stored is gone', async (_, country, day) => {
  pageLoad(); await settle();
  document.cookie = '_ga=1; Path=/';
  sessionStorage.clear(); mockApi.events.mockClear();
  jest.setSystemTime(Date.parse(`${day}T00:00:00+05:30`));
  from(country);
  const a = pageLoad(); await settle();
  expect(a.isPlaceKnown()).toBe(true);
  expect(a.getConsent()).toBeNull();
  expect(onDevice()).toEqual([]);
  expect(mockApi.events).not.toHaveBeenCalled();
});

test('no answer within 3 seconds: asked, and a late "India" changes nothing', async () => {
  let answer;
  global.fetch = jest.fn(() => new Promise((r) => { answer = r; }));
  const a = pageLoad();
  await settle(2999); expect(a.isPlaceKnown()).toBe(false);
  await settle(1); expect(a.isPlaceKnown()).toBe(true);
  answer({ ok: true, json: async () => ({ country: 'IN' }) }); await settle();
  expect(a.getConsent()).toBeNull();
});

test('India: a payment that ends before the country is known is counted, not declined', async () => {
  const ORDER = 'order_Test0001';
  mockState.mockResolvedValue({ success: true, data: { orderId: ORDER, status: 'COMPLETED', payment: { id: 'p1', status: 'success', amount: 1500 } } });
  pageLoad('/payment/success').reportPayment(ORDER);
  await settle(100);
  const names = (window.dataLayer || []).map((x) => Array.from(x)).filter(([k]) => k === 'event').map(([, n]) => n);
  expect(names).toEqual(expect.arrayContaining(['conversion', 'purchase']));
});
