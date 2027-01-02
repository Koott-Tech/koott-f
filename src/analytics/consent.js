/**
 * Cookie consent: necessary (always), analytics, advertising.
 *
 * Until the visitor chooses, nothing optional is sent or kept: events and the
 * visitor's ids wait in memory (index.js, identity.js), to be sent and kept if
 * analytics is accepted, dropped if not. Advertising (Meta Pixel, Google ads
 * signals) needs its own yes. Every choice is recorded server-side as proof of
 * consent.
 *
 * v2 (story 6.2): the visitor made this choice in the banner. A stored v1 may be the
 * default the site used to save by itself, so it counts as no choice.
 *
 * Taking a yes back also deletes what the vendors stored under it on our own
 * address (story 6.1): Google Ads' and Meta's cookies for advertising, Google
 * Analytics' for analytics. Cookies on Google's and Meta's own domains are out of
 * our reach.
 *
 * India (2 January 2027): a visitor there is not asked. Analytics and advertising are on
 * until they are turned off under "Cookie settings"; the privacy policy says so. That is no
 * choice and is not stored as one: `getConsent` answers INDIA while the country of this
 * page load is India, and koott-b gets its version, so a booking never claims a yes nobody
 * gave. From INDIA_ASKS_FROM, when the DPDP Act's consent rules start, India is asked like
 * everyone else. An unknown country is asked. Until the country is known nothing optional
 * runs and the banner waits.
 */

import { analyticsApi } from '@/lib/api/client';

const KEY = 'koott_consent';
export const CONSENT_VERSION = 'v2';

/** 13 May 2027, 00:00 in India. */
export const INDIA_ASKS_FROM = Date.parse('2027-05-13T00:00:00+05:30');
const INDIA = Object.freeze({ analytics: true, advertising: true, version: 'india-notice', assumed: true });
/** On the device while India's rule let something be stored there: what to clear when it ends. */
const MARK = 'koott_notice';

const listeners = new Set();
const placeListeners = new Set();
let place; // the country of this page load; undefined until it is known, null when nobody can tell
let unsaved = null; // the choice when storage is blocked: for this page load only

const AD_COOKIES = /^(_gcl_|_gac_|_fbp$|_fbc$)/;
const ANALYTICS_COOKIES = /^(_ga(_|$)|ph_)/;

/** Delete the cookies whose name matches, for this host and every parent domain. */
function dropCookies(pattern) {
  const labels = window.location.hostname.split('.');
  const domains = ['', ...labels.slice(0, -1).map((_, i) => `; Domain=.${labels.slice(i).join('.')}`)];
  document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((name) => pattern.test(name)).forEach((name) => {
    domains.forEach((domain) => { document.cookie = `${name}=; Max-Age=0; Path=/${domain}`; });
  });
}

/** What a withdrawn yes leaves behind. A no that never followed a yes deletes nothing. */
function cleanUp(before, now) {
  try {
    if (before?.advertising && !now.advertising) {
      dropCookies(AD_COOKIES);
      localStorage.removeItem('_gcl_ls');
    }
    if (before?.analytics && !now.analytics) {
      dropCookies(ANALYTICS_COOKIES);
      // PostHog's ids: its own opt-out leaves the tab's, and it is not even loaded for a v1 yes.
      [localStorage, sessionStorage].forEach((box) => Object.keys(box).filter((k) => k.startsWith('ph_')).forEach((k) => box.removeItem(k)));
    }
  } catch (_) { /* storage or cookies blocked */ }
}

/** The stored choice, whatever its version. */
function stored() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; }
}

const marked = () => { try { return localStorage.getItem(MARK) !== null; } catch (_) { return false; } };
const unmark = () => { try { localStorage.removeItem(MARK); } catch (_) { /* storage blocked */ } };
const indiaNow = () => place === 'IN' && Date.now() < INDIA_ASKS_FROM;

export function getConsent() {
  // null: not chosen yet, and to be asked (or the country is not known yet)
  return [stored(), unsaved].find((c) => c?.version === CONSENT_VERSION) || (indiaNow() ? INDIA : null);
}

export const isPlaceKnown = () => place !== undefined;
/** India's rule was on here before, and whether it still is waits for the country. */
export const isNoticePending = () => !isPlaceKnown() && marked();

export function onPlace(fn) {
  placeListeners.add(fn);
  return () => placeListeners.delete(fn);
}

/** Resolves once the country is known or given up on (identity.js asks for it). */
export const placeKnown = () => new Promise((resolve) => {
  if (isPlaceKnown()) { resolve(); return; }
  const off = onPlace(() => { off(); resolve(); });
});

/** The country of this page load, once: a later answer changes nothing on a page that has begun. */
export function settlePlace(country) {
  if (isPlaceKnown()) return;
  place = country || null;
  const c = getConsent();
  if (c?.assumed) {
    try { localStorage.setItem(MARK, place); } catch (_) { /* storage blocked */ }
    listeners.forEach((fn) => fn(c));
  } else if (!c && marked()) { // abroad now, or India is asked by now
    cleanUp(INDIA, { analytics: false, advertising: false });
    unmark();
  }
  placeListeners.forEach((fn) => fn());
}

export function setConsent({ analytics, advertising }, { anonymousId, report = false, source = 'banner' } = {}) {
  const before = marked() ? INDIA : stored(); // an old v1 yes too: what it let the vendors store goes with a no
  const c = { analytics: !!analytics, advertising: !!advertising, version: CONSENT_VERSION, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) { unsaved = c; }
  listeners.forEach((fn) => fn(c)); // the vendors stop first,
  cleanUp(before, c); // then what they stored goes
  unmark();
  // `report`: also record the choice with koott-b (the banner does, chooseCookies in index.js).
  if (anonymousId && report) {
    analyticsApi.consent({ anonymousId, ...c, source }).catch(() => {});
  }
  return c;
}

export function onConsent(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Chosen in another tab: it holds in this one too, without a reload.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    const wasIndia = indiaNow() && !JSON.parse(e.oldValue || 'null');
    const c = e.key === KEY && getConsent();
    if (!c) return;
    listeners.forEach((fn) => fn(c));
    cleanUp(wasIndia ? INDIA : JSON.parse(e.oldValue || 'null'), c); // what this tab's vendors kept in it
  });
  // The next page of a visit from India: known at once, without asking again.
  try {
    const { country } = JSON.parse(sessionStorage.getItem('koott_geo') || 'null') || {};
    if (marked() && country === 'IN' && Date.now() < INDIA_ASKS_FROM) place = country;
  } catch (_) { /* storage blocked */ }
}

export const SETTINGS_EVENT = 'koott:consent-settings';

/** Lets the footer's "Cookie settings" link reopen the banner. */
export function openConsentSettings() {
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}
