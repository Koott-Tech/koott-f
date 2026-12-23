/**
 * What PostHog may be told (PostHogProvider's before_send; every event passes here).
 *
 * Nothing that identifies a page's condition or a person leaves: URLs are redacted
 * (condition pages → /topic) wherever they stand in the event, page titles dropped. Element
 * text is masked in the provider. Requests that are no event do not pass here: the provider
 * switches off the two that carry the address (feature flags, logs), and src/proxy.js takes
 * the Referer and the cookies off everything on its way to PostHog.
 *
 * On the public assessments (story 5.1) that is not enough: a click's place in the page, or
 * on the screen, tells which answer was chosen. No click event leaves those pages, and no
 * heatmap points taken on them, even when they are sent later from another page. The same
 * holds for the staff pages where a session is completed (story 5.2): the form there asks
 * about a client's health, with choices to tap.
 */
import { isPublicAssessment } from '@/lib/publicAssessments';
import { redactPath, redactUrl } from './redact';

const CLICKS = ['$autocapture', '$rageclick', '$dead_click', '$copy_autocapture'];

/** The pages with a form for completing a session: the therapist's Sessions, and each portal's Bookings. */
const COMPLETION_PAGE = /^\/(?:psychologist\/sessions|(?:admin|operations|marketing)\/bookings)\/?$/i;

/** A URL or path of one of the three assessments with answers on it, or of a completion form's page. */
export function isAnswerPage(address) {
  try {
    const { pathname } = new URL(address, 'http://x');
    if (COMPLETION_PAGE.test(pathname)) return true;
    const [, section, slug, ...rest] = pathname.split('/');
    return section.toLowerCase() === 'assessments' && isPublicAssessment(slug) && !rest.join('');
  } catch { return false; }
}

/** Search words and what an ad said, a page's title, and the element a web vital was measured on. */
const NEVER = /(^|_)(utm_term|utm_content|ph_keyword)$|^\$?title$|^attribution$/i;
const WEB_ADDRESS = /https?:\/\/[^\s"'<>\\]+/gi;
/** A link inside an element chain, and an assessment named without its host. */
const LINK_IN_TEXT = /(href=")(\/[^"]*)/gi;
const ASSESSMENT_IN_TEXT = /\/assessments\/[^\s"'?#]+/gi;

function redactText(text) {
  return text.replace(WEB_ADDRESS, redactUrl)
    .replace(LINK_IN_TEXT, (_, before, path) => before + redactPath(path))
    .replace(ASSESSMENT_IN_TEXT, '/assessments');
}

/** One value under its key; undefined: leave it out. */
function redactValue(value, key) {
  if (typeof value === 'string') {
    if (/pathname$/i.test(key)) return redactPath(value);
    if (/referrer$/i.test(key) && value !== '$direct') { try { return new URL(value).origin; } catch { return undefined; } }
    if (/(url|href)$/i.test(key) && value.startsWith('/')) return redactPath(value);
    return redactText(value);
  }
  if (Array.isArray(value)) return value.map((item) => redactValue(item, key));
  // Plain objects only: an event's timestamp is a Date.
  if (!value || Object.prototype.toString.call(value) !== '[object Object]') return value;
  const out = {};
  Object.entries(value).forEach(([k, v]) => {
    if (NEVER.test(k) || (/^\$set(_once)?$/.test(key) && /^(email|name)$/.test(k))) return;
    const name = redactText(k);
    const clean = redactValue(v, k);
    if (clean === undefined) return;
    // Two pages that become one address keep the points of both.
    out[name] = Array.isArray(out[name]) && Array.isArray(clean) ? out[name].concat(clean) : clean;
  });
  return out;
}

export function redactPostHogEvent(event) {
  if (!event?.properties) return event;
  const p = event.properties;
  if (CLICKS.includes(event.event) && isAnswerPage(p.$current_url || p.$pathname || window.location.href)) return null;
  if (p.$heatmap_data) {
    // Keyed by page address.
    const points = Object.entries(p.$heatmap_data).filter(([url]) => !isAnswerPage(url));
    if (!points.length) return null;
    p.$heatmap_data = Object.fromEntries(points);
  }
  // By key and by value at any depth, not by a list of events: posthog-js puts addresses
  // into nested objects (web vitals, exceptions) and under new names between versions.
  return redactValue(event, '');
}
