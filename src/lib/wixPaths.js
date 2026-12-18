/**
 * koott.in's own (Wix) addresses for the pages that moved here (decision U1,
 * story D6.1). Each page is served at its exact Wix path with a self canonical;
 * the koott-f paths it had before (/events, /events/<slug>, /therapy-agreement,
 * /refund-policy, /blog/<slug>) answer one 308 to it (next.config.mjs). Every
 * link, canonical, sitemap entry and JSON-LD URL takes the address from here
 * (posts from lib/blog/postHref).
 *
 *   eventHref('pre-marital-workshop-march')  '/event-details/pre-marital-workshop-march'
 *   eventsHref('past')                       '/event-list?tab=past'
 *   eventCanonicalPath({ slug: 'x', canonical_url: 'https://www.koott.in/events/x' })  '/event-details/x'
 */

/** The events list (koott.in's /event-list). */
export const EVENTS_PATH = '/event-list';
/** One event page lives under this base (koott.in's /event-details/<slug>). */
export const EVENT_BASE = '/event-details';
/** The therapy agreement (koott.in's /agreement). */
export const AGREEMENT_PATH = '/agreement';
/** The refund policy (koott.in's /refundpolicy). */
export const REFUND_PATH = '/refundpolicy';

/** An event page's address, or null without a slug. */
export function eventHref(slug) {
  const s = typeof slug === 'string' ? slug.trim() : '';
  return s ? `${EVENT_BASE}/${encodeURIComponent(s)}` : null;
}

/** The events list on its Upcoming (bare) or Past (`?tab=past`) tab. */
export function eventsHref(tab) {
  return tab === 'past' ? `${EVENTS_PATH}?tab=past` : EVENTS_PATH;
}

/**
 * An event page's canonical path: the row's own canonical_url when an editor set
 * one somewhere else, else /event-details/<slug>. A canonical_url that names the
 * old koott-f path (/events/<slug>, which now 308s) is read as the Wix path.
 */
export function eventCanonicalPath(row) {
  const own = typeof row?.canonical_url === 'string' ? row.canonical_url.trim() : '';
  if (own) {
    let url = null;
    try { url = new URL(own, 'https://www.koott.in'); } catch { /* not a URL: ignored */ }
    // Another site's address is the editor's choice; koott.in's own is kept as a path.
    if (url && !/(^|\.)koott\.in$/.test(url.hostname)) return url.href;
    const old = url?.pathname.match(/^\/events\/([^/]+)\/?$/);
    if (old) return `${EVENT_BASE}/${old[1]}`;
    if (url && url.pathname !== '/') return url.pathname;
  }
  return eventHref(row?.slug);
}
