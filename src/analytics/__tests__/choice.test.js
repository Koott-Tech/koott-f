/** @jest-environment jsdom */
// Story 6.2: nothing is sent or kept before the visitor's yes, a yes keeps what came
// before it, a no (or a yes taken back) leaves nothing on the device.
import { BOTH, DEFAULT, ON, storeConsent, setSwitches } from '../__fixtures__/switches';

const mockApi = { consent: jest.fn(), events: jest.fn(), beacon: jest.fn(), identify: jest.fn() };
jest.mock('../../lib/api/client', () => ({ analyticsApi: mockApi, checkoutApi: {} }));

const NONE = { analytics: false, advertising: false };
const OURS = ['koott_aid', 'koott_sid', 'koott_ft', 'koott_st', 'koott_geo'];
const cookies = () => document.cookie.split('; ').filter(Boolean).map((c) => c.split('=')[0]);
const cookie = (name) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];
/** Everything on the device, by name. */
const onDevice = () => [...cookies(), ...Object.keys(localStorage), ...Object.keys(sessionStorage)].sort();
const goTo = (url) => window.history.pushState(null, '', url);
const sent = () => mockApi.events.mock.calls.map(([body]) => JSON.parse(body));

/** A page load: fresh modules, the same browser; the page before is gone with its listeners. */
const listening = [];
const add = window.addEventListener.bind(window);
window.addEventListener = (...args) => { listening.push(args); add(...args); };
function pageLoad(url) {
  listening.splice(0).forEach((args) => window.removeEventListener(...args));
  jest.resetModules();
  if (url) window.history.replaceState(null, '', url);
  return require('../index');
}
/** What AnalyticsProvider does on every page. */
const view = (analytics, url) => { if (url) goTo(url); analytics.refreshIdentity(); analytics.track('page_view'); };
const settle = () => jest.advanceTimersByTimeAsync(3000);

beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse('2026-12-08T10:00:00+05:30') });
  Object.values(mockApi).forEach((fn) => fn.mockReset().mockResolvedValue({}));
  setSwitches(ON);
  localStorage.clear(); sessionStorage.clear();
  cookies().forEach((n) => { document.cookie = `${n}=; Max-Age=0; Path=/`; });
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ country: 'AE' }) }); // asked; India is in india.test.js
  document.head.innerHTML = '<script></script>'; // the pixel puts itself before the first script
  delete window.dataLayer;
});
afterEach(() => { jest.useRealTimers(); delete global.fetch; });
afterAll(() => setSwitches({}));

test('no choice: events and ids wait in memory; nothing is sent or stored', async () => {
  const a = pageLoad('/?gclid=Click-1&utm_source=google');
  view(a); await settle();
  view(a, '/faq'); await settle();
  expect(onDevice()).toEqual([]);
  expect(mockApi.events).not.toHaveBeenCalled();
  // What a booking or a login tells koott-b keeps its shape, from memory.
  const ctx = a.analyticsContext();
  expect(ctx).toMatchObject({
    touch: { gclid: 'Click-1', utm_source: 'google' }, first: { gclid: 'Click-1' }, landingPath: '/',
    geo: { country: 'AE' }, consent: { ...NONE, version: 'v2' }, ids: {},
  });
  expect(a.analyticsContext().anonymousId).toBe(ctx.anonymousId);
  window.dispatchEvent(new Event('pagehide'));
  expect(mockApi.beacon).not.toHaveBeenCalled();
});

test('a yes keeps the arrival: the waiting events go once, with the landing page, the click id and the same visitor', async () => {
  const a = pageLoad('/anxiety-treatment?gclid=Click-1');
  view(a); view(a, '/faq'); await settle();
  const before = a.analyticsContext();
  a.chooseCookies(BOTH, 'banner');
  expect(mockApi.consent).toHaveBeenCalledTimes(1);
  expect(mockApi.consent.mock.calls[0][0]).toMatchObject({ anonymousId: before.anonymousId, ...BOTH, version: 'v2', source: 'banner' });
  await settle();
  expect(sent()).toHaveLength(1);
  expect(sent()[0].events.map((e) => [e.name, e.path])).toEqual([['page_view', '/anxiety-treatment'], ['page_view', '/faq']]);
  expect(sent()[0].context).toMatchObject({ anonymousId: before.anonymousId, sessionId: before.sessionId, landingPath: '/anxiety-treatment', touch: { gclid: 'Click-1' } });
  expect(onDevice()).toEqual([...OURS, 'koott_consent'].sort());
  // Kept: the next page load is the same visitor and session, and 6.1's Ads tag finds the click.
  const next = pageLoad('/book-malayali-psychologists');
  view(next); await settle();
  expect(sent()).toHaveLength(2);
  expect(sent()[1].context).toMatchObject({ anonymousId: before.anonymousId, sessionId: before.sessionId, landingPath: '/anxiety-treatment' });
  expect(require('../identity').sessionClickIds()).toEqual({ gclid: 'Click-1' });
});

test('refused: the waiting events are dropped, nothing is stored, and the record has a visitor id of its own', async () => {
  const a = pageLoad('/?gclid=Click-1');
  view(a);
  const { anonymousId } = a.analyticsContext();
  a.chooseCookies(NONE, 'banner');
  view(a, '/faq'); await settle();
  const next = pageLoad('/faq'); view(next); await settle();
  expect(mockApi.events).not.toHaveBeenCalled();
  expect(onDevice()).toEqual(['koott_consent']);
  expect(mockApi.consent).toHaveBeenCalledTimes(1);
  const record = mockApi.consent.mock.calls[0][0];
  expect(record).toMatchObject({ ...NONE, source: 'banner' });
  expect(record.anonymousId).toMatch(/^[0-9a-f-]{36}$/);
  expect([anonymousId, a.analyticsContext().anonymousId, next.analyticsContext().anonymousId]).not.toContain(record.anonymousId);
});

test('advertising only: Koott\'s ids still wait, the click id is there for the Ads tag', () => {
  const a = pageLoad('/?gclid=Click-1');
  view(a);
  a.chooseCookies({ analytics: false, advertising: true }, 'banner');
  expect(onDevice()).toEqual(['koott_consent']);
  expect(require('../identity').sessionClickIds()).toEqual({ gclid: 'Click-1' });
});

test('a yes taken back: Koott\'s ids and the vendors\' cookies go, and an event already waiting is not sent', async () => {
  storeConsent(BOTH);
  const a = pageLoad('/');
  view(a); await settle();
  expect(sent()).toHaveLength(1);
  const old = cookie('koott_aid');
  expect(old).toBeTruthy();
  ['_ga', '_ga_TEST000000', '_gcl_au', '_fbp', 'ph_key_posthog'].forEach((n) => { document.cookie = `${n}=1; Path=/`; });
  localStorage.setItem('ph_key_posthog', '{}');
  sessionStorage.setItem('ph_key_window_id', '1');
  a.track('ui_click', { element: 'x' });
  a.chooseCookies(NONE, 'settings');
  view(a, '/faq'); await settle();
  expect(onDevice()).toEqual(['koott_consent']);
  expect(sent()).toHaveLength(1);
  expect(mockApi.consent.mock.calls[0][0]).toMatchObject({ ...NONE, source: 'settings' });
  expect(a.analyticsContext().anonymousId).not.toBe(old);
});

// koott-b asks for the visitor's last choice before it tells Meta of a payment, by the visitor id the
// payment came with. So the refusal has to carry that id, and nothing more than the choice.
test.each([
  ['both accepted', BOTH],
  ['advertising only', { analytics: false, advertising: true }],
])('paid, then all refused (%s): one record, under the visitor id the payment has', async (_, yes) => {
  const a = pageLoad('/?gclid=Click-1');
  view(a);
  a.chooseCookies(yes, 'banner');
  view(a, '/book-malayali-psychologists'); await settle();
  const paidWith = a.analyticsContext().anonymousId; // goes along with the order
  mockApi.consent.mockClear();
  const events = sent().length;
  a.chooseCookies(NONE, 'settings');
  await settle();
  expect(mockApi.consent).toHaveBeenCalledTimes(1);
  const [record] = mockApi.consent.mock.calls[0];
  expect(record).toEqual({ anonymousId: paidWith, ...NONE, version: 'v2', at: expect.any(Number), source: 'settings' });
  expect(sent()).toHaveLength(events);
  expect(onDevice()).toEqual(['koott_consent']);
  // Dropped with it: a later visit, and a no said again, have other ids.
  const later = pageLoad('/faq'); view(later);
  later.chooseCookies(NONE, 'settings');
  expect([later.analyticsContext().anonymousId, mockApi.consent.mock.calls[1][0].anonymousId]).not.toContain(paidWith);
});

test('the old silent v1 is no choice: its ids go, and a refusal also clears what its yes let vendors store', () => {
  localStorage.setItem('koott_consent', JSON.stringify({ ...DEFAULT, version: 'v1', at: 1 }));
  document.cookie = 'koott_aid=old; Path=/';
  document.cookie = '_ga=1; Path=/';
  localStorage.setItem('koott_ft', '{}');
  const a = pageLoad('/');
  expect(a.getConsent()).toBeNull();
  view(a);
  expect(onDevice()).toEqual(['_ga', 'koott_consent']);
  a.chooseCookies(NONE, 'banner');
  expect(onDevice()).toEqual(['koott_consent']);
  expect(JSON.parse(localStorage.getItem('koott_consent'))).toMatchObject({ ...NONE, version: 'v2' });
});

test('chosen in another tab: it holds here too, once', async () => {
  const a = pageLoad('/?gclid=Click-1');
  view(a);
  document.cookie = 'koott_aid=11111111-1111-4111-8111-111111111111; Path=/'; // the other tab's visitor
  storeConsent(DEFAULT);
  window.dispatchEvent(new StorageEvent('storage', { key: 'koott_consent' }));
  await settle();
  expect(sent()).toHaveLength(1);
  expect(sent()[0].context.anonymousId).toBe('11111111-1111-4111-8111-111111111111');
  // Taken back over there, with an event waiting here.
  a.track('ui_click', { element: 'y' });
  sessionStorage.setItem('ph_key_window_id', '1');
  const oldValue = localStorage.getItem('koott_consent');
  storeConsent(NONE);
  window.dispatchEvent(new StorageEvent('storage', { key: 'koott_consent', oldValue }));
  expect(onDevice()).toEqual(['koott_consent']);
  await settle();
  expect(sent()).toHaveLength(1);
});

test('storage blocked: the choice holds for this page load', () => {
  const blocked = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  const a = pageLoad('/');
  a.chooseCookies(NONE, 'banner');
  expect(a.getConsent()).toMatchObject(NONE);
  blocked.mockRestore();
});
