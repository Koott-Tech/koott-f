/**
 * URL redaction for anything that leaves Koott (GA4, Google Ads, PostHog, Meta).
 *
 * Condition pages (/depression-treatment, /counselling/…), blog posts and any
 * unknown top-level page are collapsed so a third party never learns which
 * condition page someone read. A known page keeps only its first part, so no
 * therapist, assessment, event, job or session is named (story 6.1); the payment
 * pages keep which of them it was. Query strings are dropped except the ad click
 * ids and the campaign's source, medium and name: utm_term and utm_content can
 * hold what a person searched for. Koott's own analytics keeps the real path
 * (internal only).
 */

// Top-level routes that are safe to name (src/app). Anything else at the top
// level is a CMS page — most of them condition pages — and is redacted.
const KNOWN = new Set([
  '', 'about', 'about-us', 'assessments', 'better-parenting', 'book', 'book-malayali-psychologists',
  'agreement', 'career', 'contact-us', 'event-details', 'event-list', 'events', 'faq', 'get-in-touch', 'jobs', 'payment',
  'plans-pricing', 'privacy-policy', 'profile', 'refund-policy', 'refundpolicy', 'terms-and-conditions',
  'therapist-profile', 'therapy-agreement', 'online-child-psychologist', 'guide', 'ads', 'auth', 'messages',
]);
const KEEP_PARAMS = /^(utm_(source|medium|campaign)|gclid|gbraid|wbraid)$/;
/** The payment pages by name; the rest of a payment address is never passed on. */
const PAYMENT_PAGES = new Set(['success', 'failure', 'complete']);

export function redactPath(pathname = '/') {
  const clean = String(pathname).split(/[?#]/)[0];
  const [, first = '', second] = clean.split('/');
  // A post is at koott.in's /post/<slug> (decision U1); /blog/<slug> was its old path.
  if (first === 'blog' || first === 'blogs' || first === 'post') return '/blog';
  if (!KNOWN.has(first)) return '/topic';
  if (first === 'payment' && PAYMENT_PAGES.has(second)) return `/payment/${second}`;
  return `/${first}`;
}

/** Full URL → the same origin with a redacted path and only the campaign params above. */
export function redactUrl(href) {
  try {
    const u = new URL(href, typeof window !== 'undefined' ? window.location.origin : 'https://koott.in');
    const kept = new URLSearchParams();
    u.searchParams.forEach((v, k) => { if (KEEP_PARAMS.test(k)) kept.set(k, v); });
    const q = kept.toString();
    return `${u.origin}${redactPath(u.pathname)}${q ? `?${q}` : ''}`;
  } catch (_) {
    return '/';
  }
}
