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
 */

import { analyticsApi } from '@/lib/api/client';

const KEY = 'koott_consent';
export const CONSENT_VERSION = 'v2';

const listeners = new Set();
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

export function getConsent() {
  return [stored(), unsaved].find((c) => c?.version === CONSENT_VERSION) || null; // null: not chosen yet
}

export function setConsent({ analytics, advertising }, { anonymousId, report = false, source = 'banner' } = {}) {
  const before = stored(); // an old v1 yes too: what it let the vendors store goes with a no
  const c = { analytics: !!analytics, advertising: !!advertising, version: CONSENT_VERSION, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) { unsaved = c; }
  listeners.forEach((fn) => fn(c)); // the vendors stop first,
  cleanUp(before, c); // then what they stored goes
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
    const c = e.key === KEY && getConsent();
    if (!c) return;
    listeners.forEach((fn) => fn(c));
    cleanUp(JSON.parse(e.oldValue || 'null'), c); // what this tab's vendors kept in it
  });
}

export const SETTINGS_EVENT = 'koott:consent-settings';

/** Lets the footer's "Cookie settings" link reopen the banner. */
export function openConsentSettings() {
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}
