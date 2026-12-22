/**
 * Meta Pixel — built, and OFF until NEXT_PUBLIC_META_PIXEL_ENABLED=true.
 *
 * Loads only when: the switch is on, NEXT_PUBLIC_META_PIXEL_ID is set, the
 * visitor accepted advertising cookies, and the page is not a condition page
 * or blog post (those never get the Pixel — Meta would see the URL).
 * The Pixel always sends the page's real address and referrer, and Meta offers no
 * way to replace them. So a second check (story 6.1) holds it to a few plain pages:
 * the address, its query and the referrer must all be ones that say nothing about
 * the visitor. A therapist's booking page and /payment/success are not among them.
 * Automatic events and automatic advanced matching are off (autoConfig false):
 * Meta sees only what is mapped below, never button text or page metadata.
 *
 * Internal event → Meta standard event (only these, only these fields):
 *   page_view               → PageView
 *   counsellor_profile_view → ViewContent       (content_type only — no therapist)
 *   phone_verified          → Lead
 *   details_completed       → CompleteRegistration
 *   checkout_started        → InitiateCheckout  (value, currency)
 *   contact_clicked         → Contact
 * Purchase is sent from the server (Conversions API, providers/meta.js on the
 * backend) after Razorpay verification, never from the browser: a browser copy would
 * carry the page's address with the order id.
 */

import { getConsent } from './consent';
import { platforms } from './platforms';
import { redactPath } from './redact';

const MAP = {
  page_view: () => ['PageView', {}],
  counsellor_profile_view: () => ['ViewContent', { content_type: 'product' }],
  phone_verified: () => ['Lead', {}],
  details_completed: () => ['CompleteRegistration', {}],
  checkout_started: (_, value) => ['InitiateCheckout', Number.isFinite(value) ? { value, currency: 'INR' } : { currency: 'INR' }],
  contact_clicked: () => ['Contact', {}],
};

/** The only pages the Pixel may be on, and the only query names they may carry. */
const PLAIN_PAGES = new Set(['/', '/about-us', '/plans-pricing', '/book-malayali-psychologists', '/get-in-touch', '/faq']);
const PLAIN_PARAMS = new Set(['fbclid', 'gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium']);

let loaded = false;
let ready = false;  // the Pixel's script has run
let waiting = [];   // events sent to it before that

// Condition pages and blog posts redact to these — no Pixel there at all.
const sensitivePage = () => ['/topic', '/blog'].includes(redactPath(window.location.pathname));

const plainUrl = (url) => PLAIN_PAGES.has(url.pathname) && !url.hash && [...url.searchParams.keys()].every((k) => PLAIN_PARAMS.has(k));

/** A referrer that says nothing: none, another site's bare origin, or a plain Koott page. */
function plainReferrer() {
  if (!document.referrer) return true;
  const url = new URL(document.referrer);
  if (url.origin === window.location.origin) return plainUrl(url);
  return url.pathname === '/' && !url.search;
}

function mayPixelRun() {
  try {
    return !sensitivePage() && plainUrl(new URL(window.location.href)) && plainReferrer();
  } catch (_) {
    return false;
  }
}

/** Events held while the script was on its way: the visitor may have moved on, or said no. */
function flush() {
  ready = true;
  const held = waiting;
  waiting = [];
  if (mayPixelRun() && getConsent()?.advertising) held.forEach((args) => window.fbq('track', ...args));
}

function load(id) {
  if (loaded) return;
  loaded = true;
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;t.onload=flush;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  // Off: a PageView of its own on every address change, on any page.
  window.fbq.disablePushState = true;
  window.fbq('set', 'autoConfig', false, id);
  window.fbq('init', id); // no contact fields, so no advanced matching
}

/** Called by track() for every event; does nothing unless everything above allows it. */
export function forwardToMeta(name, value, advertisingConsent) {
  if (!advertisingConsent || typeof window === 'undefined') return;
  const pixel = platforms().metaPixel;
  const map = MAP[name];
  if (!pixel || !map || !mayPixelRun()) return;
  load(pixel.id);
  const args = map(name, value);
  if (ready) window.fbq('track', ...args); else waiting.push(args);
}
