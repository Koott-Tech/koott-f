/**
 * Cookie consent: necessary (always), analytics, advertising.
 *
 * Until a choice is made, nothing optional is sent: events wait in memory and
 * are sent if analytics is accepted, dropped if not. Advertising (Meta Pixel,
 * Google ads signals) needs its own yes. Every choice is recorded server-side
 * as proof of consent.
 *
 * Taking a yes back also deletes what the vendors stored under it on our own
 * address (story 6.1): Google Ads' and Meta's cookies for advertising, Google
 * Analytics' for analytics. Cookies on Google's and Meta's own domains are out of
 * our reach.
 */

import { analyticsApi } from '@/lib/api/client';

const KEY = 'koott_consent';
export const CONSENT_VERSION = 'v1';

const listeners = new Set();

const AD_COOKIES = /^(_gcl_|_gac_|_fbp$|_fbc$)/;
const GA_COOKIES = /^_ga(_|$)/;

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
    if (before?.analytics && !now.analytics) dropCookies(GA_COOKIES);
  } catch (_) { /* storage or cookies blocked */ }
}

export function getConsent() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (c && c.version === CONSENT_VERSION) return c;
  } catch (_) { /* private mode */ }
  return null; // not chosen yet
}

export function setConsent({ analytics, advertising }, { anonymousId, report = false, source = 'banner' } = {}) {
  const before = getConsent();
  const c = { analytics: !!analytics, advertising: !!advertising, version: CONSENT_VERSION, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) { /* private mode */ }
  listeners.forEach((fn) => fn(c)); // the vendors stop first,
  cleanUp(before, c); // then what they stored goes
  // `report`: also record the choice with koott-b (the banner does; a page-load default too).
  if (anonymousId && report) {
    analyticsApi.consent({ anonymousId, ...c, source }).catch(() => {});
  }
  return c;
}

export function onConsent(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Lets the footer's "Cookie settings" link reopen the banner. */
export function openConsentSettings() {
  window.dispatchEvent(new Event('koott:consent-settings'));
}
