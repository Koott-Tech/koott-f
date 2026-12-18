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

import { SERVICE_PAGE_SLUGS } from '@/data/servicePageSlugs';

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
  /^\/ad-malayalipsychologist\/?$/, // Online therapy v2, the ad landing (story 3.10)
  /^\/conditions\/[^/]+\/?$/, // Concern pages
  /^\/login\/?$/, // The full-page login (story 3.4)
];

export const isReferencePath = (pathname) => REFERENCE_PATHS.some((re) => re.test(pathname || ''));

/**
 * Pages built on the design system that are not reference pages (not in the
 * EX-1 screenshot gate) and so also stand without the legacy layer. The kit
 * page (/kit, story 1.3) shows the parts exactly as they render on a ported page.
 */
export const DS_PATHS = [
  /^\/kit\/?$/, // The public kit (noindex, unlinked)
  /^\/book-malayali-psychologists\/?$/, // The therapist listing (story 4.1)
  /^\/payment\/(success|failure)\/?$/, // The payment result, on Booking's states (story 4.2)
  /^\/auth\/callback\/?$/, // Google sign-in's return page, on Spinner and StateBlock (story 4.2)
  /^\/profile\/(profile|packages|receipts|reports)\/?$/, // The four account sub-pages, on the account chassis (story 5.1)
  // The 66 condition, city and other ported pages, on ServicePage (story 7.1).
  new RegExp(`^\\/(${SERVICE_PAGE_SLUGS.join('|')})\\/?$`),
  /^\/counselling\/?$/, // The Concerns hub (story 7.2)
  /^\/(assessments|better-parenting)(\/[^/]+)?\/?$/, // The CMS indexes and pages, on ServicePage (story 7.2)
  /^\/(privacy-policy|terms-and-conditions|refund-policy|therapy-agreement)\/?$/, // The legal pages, on LegalLayout (story 6.1)
  /^\/faq\/?$/, // FAQ, on PageHead and FaqSection (story 6.1)
  /^\/get-in-touch\/?$/, // Contact, on ContactChannels and the form card (story 6.1)
  /^\/about-us\/?$/, // About v3, on ServicePage's base (story 6.1)
  /^\/blog(\/[^/]+|\/categories\/[^/]+)?\/?$/, // The Blog hub, its posts and categories, on ServicePage's base (story 6.2)
  /^\/members-area\/[^/]+\/profile\/?$/, // A blog author's page (story 6.2)
  /^\/jobs(\/[^/]+)?\/?$/, // Careers and a job's page, on ServicePage's base (story 6.3)
  /^\/events(\/[^/]+)?\/?$/, // Events and an event's page, on ServicePage's base (story 6.3)
  /^\/plans-pricing\/?$/, // Pricing, on PageHead, PlanGrid and PlanCard (story 8.2)
];

/** Every route that drops the legacy layer: the reference pages plus DS_PATHS. */
const NO_LEGACY_PATHS = [...REFERENCE_PATHS, ...DS_PATHS];

/** True for every page that still wears the legacy layer. */
export const isLegacyPath = (pathname) => !NO_LEGACY_PATHS.some((re) => re.test(pathname || ''));

/**
 * The inline <head> script: takes `legacy` off <html> on a reference page
 * (or a DS_PATHS page) before the first paint. Built from the same list as
 * isLegacyPath, so the two can't drift.
 */
export function legacyScopeScript() {
  const sources = JSON.stringify(NO_LEGACY_PATHS.map((re) => re.source));
  return `(function(){try{var p=location.pathname,r=${sources};for(var i=0;i<r.length;i++){if(new RegExp(r[i]).test(p)){document.documentElement.classList.remove(${JSON.stringify(LEGACY_CLASS)});return;}}}catch(e){}})();`;
}
