/**
 * Which pages wear the legacy style layer (src/styles/legacy.css, story 1.1).
 *
 * The 11 reference pages (EXPERIENCE.md › Reference pages) are built from the
 * Design 2.0 Figma and never wear `.legacy`. Every other route is un-ported and
 * does: it keeps the old Poppins/Inter type and the purple/violet/indigo greens.
 *
 * How it is applied: the server renders <html class="legacy"> (so a page shown
 * without JavaScript looks as it always did), the inline script from
 * `legacyScopeScript()` runs in <head> before anything paints and takes the
 * class off on a reference page, and <LegacyScope /> keeps it right on
 * client-side moves.
 *
 * Porting a page: add its route here. Its look must already stand without the
 * legacy layer (check it with the EX-1 screenshot gate once it is a reference).
 */

export const LEGACY_CLASS = 'legacy';

/** The reference pages' routes. The login sheet opens over Home (`/?login=1`). */
export const REFERENCE_PATHS = [
  /^\/$/, // Home (and the login sheet over it)
  /^\/service-page\/[^/]+\/?$/, // Therapist profile
  /^\/book\/[^/]+\/?$/, // Booking
  /^\/profile\/?$/, // Account
  /^\/profile\/sessions(\/[^/]+)?\/?$/, // My sessions, Session details
  /^\/profile\/payments\/?$/, // Payments
  /^\/profile\/refunds(\/[^/]+)?\/?$/, // Refunds, refund details
  /^\/lp\/[^/]+\/?$/, // Ad landing
  /^\/conditions\/[^/]+\/?$/, // Concern pages
];

export const isReferencePath = (pathname) => REFERENCE_PATHS.some((re) => re.test(pathname || ''));

/** True for every page that still wears the legacy layer. */
export const isLegacyPath = (pathname) => !isReferencePath(pathname);

/**
 * The inline <head> script: takes `legacy` off <html> on a reference page
 * before the first paint. Built from REFERENCE_PATHS, so the two can't drift.
 */
export function legacyScopeScript() {
  const sources = JSON.stringify(REFERENCE_PATHS.map((re) => re.source));
  return `(function(){try{var p=location.pathname,r=${sources};for(var i=0;i<r.length;i++){if(new RegExp(r[i]).test(p)){document.documentElement.classList.remove(${JSON.stringify(LEGACY_CLASS)});return;}}}catch(e){}})();`;
}
