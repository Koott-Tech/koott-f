/**
 * Google Analytics 4 and Google Ads, privacy-safe: the one place that loads,
 * configures and calls Google's tag (gtag.js). Both are OFF unless their switch and
 * ids are set (./platforms).
 *
 *   · Nothing loads before a yes: Analytics needs analytics cookies, Ads needs
 *     advertising cookies. Never loaded in a "denied" state either, because that is
 *     what makes the tag send cookieless pings.
 *   · Google sees redacted pages only (./redact.js) with a generic title and no
 *     referrer, set before anything is configured: document titles and addresses name
 *     conditions, and /payment/success carries the order id.
 *   · Every event names the one platform it is for (`send_to`), so a page view never
 *     reaches Google Ads.
 *   · Ads joins on the first page that is not a condition page or blog post. It gets
 *     conversions only: no page view, no remarketing, no enhanced conversions, no
 *     cross-domain linker (mental health is a restricted category for Google ads).
 *
 * Settings of the accounts, not of this code, that must be OFF as well (the switch-night
 * guide has the clicks):
 *   · GA4 Enhanced measurement, all of it: it would send addresses, searches, link clicks
 *     and form names, and count page views twice.
 *   · Enhanced conversions in Google Ads, and "Allow user-provided data capabilities" of the
 *     tag: with them the tag may look for email addresses on a page by itself. Google
 *     documents allow_enhanced_conversions only as true, so the false below is no proof.
 */

import { getConsent, onConsent } from './consent';
import { sessionClickIds } from './identity';
import { platforms } from './platforms';
import { redactPath, redactUrl } from './redact';

const TITLES = { '/': 'Home', '/topic': 'Topic page', '/blog': 'Blog', '/book': 'Booking', '/therapist-profile': 'Therapist profile' };
const titleFor = (path) => `${TITLES[path] || 'Page'} | Koott`;
/** Condition pages and blog posts redact to these: Google Ads never joins there. */
const SENSITIVE = ['/topic', '/blog'];

const configured = new Set();
let consentState = null; // the last consent told to the tag
let lastView = null;     // the page the last page_view was for

/** What may run now: the platform is on, and the visitor's yes is in storage at this moment. */
function allowed() {
  const { googleAds, googleAnalytics } = platforms();
  const c = getConsent();
  return {
    ads: c?.advertising ? googleAds : null,
    analytics: c?.analytics ? googleAnalytics : null,
  };
}

function gtag() {
  // Google's tag reads the arguments object itself, not an array.
  window.dataLayer.push(arguments);
}

/** The page as Google may know it. */
function pageFacts() {
  const path = redactPath(window.location.pathname);
  return { path, page_location: redactUrl(window.location.href), page_title: titleFor(path), page_referrer: '' };
}

/** The address with the click id this session landed with, for the tag to store it. */
function withClickIds(location) {
  const url = new URL(location);
  if (['gclid', 'gbraid', 'wbraid'].some((k) => url.searchParams.has(k))) return location;
  Object.entries(sessionClickIds()).forEach(([k, v]) => url.searchParams.set(k, v));
  return url.toString();
}

/** Tell the tag what was agreed to. Only ever towards more: a no stops the calls instead. */
function tellConsent({ ads, analytics }) {
  const next = {
    analytics_storage: analytics || consentState?.analytics_storage === 'granted' ? 'granted' : 'denied',
    ad_storage: ads || consentState?.ad_storage === 'granted' ? 'granted' : 'denied',
    ad_user_data: ads || consentState?.ad_user_data === 'granted' ? 'granted' : 'denied',
    ad_personalization: 'denied',
  };
  if (consentState && Object.keys(next).every((k) => next[k] === consentState[k])) return;
  gtag('consent', consentState ? 'update' : 'default', next);
  consentState = next;
}

function loadScript(id) {
  window.dataLayer = window.dataLayer || [];
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  gtag('js', new Date());
}

/**
 * Load and configure what is allowed on this page. `facts` is what Google is told
 * about the page from here on. Returns what may be sent to.
 */
function prepare(facts) {
  const may = allowed();
  // A platform already configured may be used anywhere (its page facts are redacted).
  if (SENSITIVE.includes(redactPath(window.location.pathname)) && !configured.has(may.ads?.id)) may.ads = null;
  if (!may.ads && !may.analytics) return may;

  if (!consentState) loadScript((may.analytics || may.ads).id);
  tellConsent(may);
  const { page_location, page_title, page_referrer } = facts;
  const joining = may.ads && !configured.has(may.ads.id);
  gtag('set', { page_location: joining ? withClickIds(page_location) : page_location, page_title, page_referrer });
  if (may.analytics && !configured.has(may.analytics.id)) {
    configured.add(may.analytics.id);
    gtag('config', may.analytics.id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }
  if (joining) {
    configured.add(may.ads.id);
    gtag('config', may.ads.id, {
      send_page_view: false,
      allow_ad_personalization_signals: false,
      allow_enhanced_conversions: false,
    });
  }
  return may;
}

/** Every route change and every consent change: load what is allowed, one page_view per route. */
export function googlePage() {
  try {
    const { path, ...facts } = pageFacts();
    const { analytics } = prepare(facts);
    if (!analytics || lastView === window.location.pathname) return;
    lastView = window.location.pathname;
    gtag('event', 'page_view', { send_to: analytics.id, page_path: path, ...facts });
  } catch (_) { /* never break the page */ }
}

/** The Google platforms a conversion could go to in this build, whatever the consent. */
export function googlePlatformsOn() {
  const { googleAds, googleAnalytics } = platforms();
  return [googleAds && 'ads', googleAnalytics && 'analytics'].filter(Boolean);
}

/**
 * One verified payment, sent to `platform` ('ads' | 'analytics'). `onDone` runs when
 * Google's tag has finished with it (event_callback). Returns whether it was handed
 * over. The page Google is told of is always /payment/success with no query. Analytics
 * needs both yeses: a conversion is advertising data wherever it goes.
 */
export function googleConversion(platform, { value, currency, transactionId }, onDone) {
  if (!getConsent()?.advertising) return false;
  const facts = { page_location: `${window.location.origin}/payment/success`, page_title: titleFor('/payment/success'), page_referrer: '' };
  const target = prepare(facts)[platform];
  if (!target) return false;
  const event = { value, currency, transaction_id: transactionId, ...facts, event_callback: onDone };
  if (platform === 'ads') gtag('event', 'conversion', { send_to: `${target.id}/${target.label}`, ...event });
  else gtag('event', 'purchase', { send_to: target.id, ...event });
  return true;
}

// Google's own off switch for an Analytics id: a tag already on the page stops at once
// when analytics is withdrawn, and runs again if it is accepted again.
onConsent((c) => {
  const { googleAnalytics } = platforms();
  if (!googleAnalytics || typeof window === 'undefined') return;
  window[`ga-disable-${googleAnalytics.id}`] = !c.analytics;
  if (!c.analytics) lastView = null;
});
