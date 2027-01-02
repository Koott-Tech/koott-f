/**
 * The pages the site menu and the footer link to, each with its address and
 * whether it is live (D1.2, D1.3; decisions M2, FT1, FT2 of 18 Dec).
 *
 * One list, so the menu and the footer agree: a page that does not exist yet
 * has `live: false` and every link to it is left out (no link to a 404). When
 * a page is built (D6.4), set its `live` to true here and point `href` at its
 * address; the menu and the footer then show it.
 *
 *   SITE_PAGES.videos            { href: '/videos', live: true }   (D6.4b)
 *   page('about', 'About')       { label: 'About', href: '/about-us', live: true }
 *   liveOnly(links)              the links whose page is live
 *   isLiveHref('/videos?x=1')    false while SITE_PAGES.videos is not live
 */

/*
 * Every page is live since D6.4b, except the few a link promises that do not
 * exist yet (D11.16): those take live: false and a placeholder address, and
 * every link to them is drawn disabled (footer: muted text with a tag, no
 * href) or left out (menu), never sent to a different page.
 */
export const SITE_PAGES = Object.freeze({
  // Experts (SEO doc 2a): the role pages, live since D6.4a (app/experts/[role], data/experts).
  consultantPsychologist: { href: '/experts/consultant-psychologist', live: true },
  clinicalPsychologist: { href: '/experts/clinical-psychologist', live: true },
  coupleTherapist: { href: '/experts/couple-therapist', live: true },
  psychiatrists: { href: '/experts/psychiatrists', live: true },
  sexIntimacySpecialist: { href: '/experts/sex-and-intimacy-specialist', live: true },
  childPsychologists: { href: '/experts/child-psychologists', live: true },
  parentingSpecialists: { href: '/experts/parenting-specialists', live: true },
  geriatricSpecialist: { href: '/experts/geriatric-specialist', live: true },
  // Locations (2b): Calicut is the Kozhikode page (FT2 sizing).
  calicut: { href: '/best-online-psychologist-in-kozhikode', live: true },
  kochi: { href: '/best-psychologist-in-kochi', live: true },
  locations: { href: '/locations', live: true }, // the hub, live since D6.4a (app/locations)
  // D11.16: the footer's Offline cities. Both city pages above are about online
  // sessions, so an Offline link to them goes to the wrong page; no in-person page
  // exists yet, so these are placeholders and the links are disabled.
  calicutOffline: { href: '/locations/calicut-offline', live: false },
  kochiOffline: { href: '/locations/kochi-offline', live: false },
  // Services (2c): the six service pages, live since D6.4b (app/services/[service], data/services).
  individualTherapy: { href: '/services/individual-therapy', live: true },
  coupleTherapy: { href: '/online-couples-therapy', live: true },
  psychiatryCare: { href: '/services/psychiatry-care', live: true },
  childTeenCare: { href: '/services/child-and-teen-care', live: true },
  sexualCare: { href: '/services/sexual-care', live: true },
  parentingSupport: { href: '/services/parenting-support', live: true },
  elderlyCare: { href: '/services/elderly-care', live: true },
  assessments: { href: '/assessments', live: true },
  // D11.16: "Free Assessments". /assessments is the paid psychometric assessments
  // page (booked with a psychologist); no free self-test page exists yet.
  freeAssessments: { href: '/free-assessments', live: false },
  // Treatment approaches (2d): live since D6.4b (app/treatment-approaches/[approach], data/approaches).
  evidenceBased: { href: '/treatment-approaches/evidence-based-psychotherapy', live: true },
  traumaInformed: { href: '/treatment-approaches/trauma-informed-care', live: true },
  psychodynamic: { href: '/treatment-approaches/psychodynamic-and-integrative', live: true },
  mindfulness: { href: '/treatment-approaches/mindfulness-and-body-based', live: true },
  creative: { href: '/treatment-approaches/creative-and-expressive', live: true },
  // Conditions (2e): the condition pages that are live today.
  anxiety: { href: '/anxiety-treatment', live: true },
  depression: { href: '/depression-treatment', live: true },
  adultAdhd: { href: '/adhd-treatment', live: true },
  panicAttacks: { href: '/panic-attack-treatment', live: true },
  sleepIssues: { href: '/sleep-disorder-treatment', live: true },
  relationshipIssues: { href: '/online-couples-therapy', live: true }, // as the Concerns hub's relationships row
  ocd: { href: '/ocd-treatment', live: true },
  trauma: { href: '/counselling-for-trauma', live: true },
  addictions: { href: '/addiction-treatment', live: true },
  personalityDisorder: { href: '/personality-disorder-management', live: true },
  womensHealth: { href: '/womens-mental-health', live: true },
  conditions: { href: '/counselling', live: true },
  // About Koott (2f; the menu's group too)
  about: { href: '/about-us', live: true },
  pricing: { href: '/plans-pricing', live: true },
  events: { href: '/event-list', live: true }, // koott.in's own path (U1, D6.1)
  careers: { href: '/jobs', live: true },
  contact: { href: '/get-in-touch', live: true },
  faq: { href: '/faq', live: true },
  // Resources (2g; the menu's Blog group too): live since D6.4b (app/content-library, videos, support-kit).
  contentLibrary: { href: '/content-library', live: true },
  articles: { href: '/blog', live: true },
  videos: { href: '/videos', live: true },
  supportKit: { href: '/support-kit', live: true },
  // Links (2h), and the three extra policies kept in the bottom row (FT1)
  therapyAgreement: { href: '/agreement', live: true }, // koott.in's own path (U1, D6.1)
  refundPolicy: { href: '/refundpolicy', live: true }, // koott.in's own path (U1, D6.1)
  privacyPolicy: { href: '/privacy-policy', live: true },
  terms: { href: '/terms-and-conditions', live: true },
  // D11.16: the bottom row's three policies (FT1) have no pages of their own; they
  // linked to the Privacy Policy and the Therapy Agreement, so they are disabled.
  clinicalReportPolicy: { href: '/clinical-report-release-policy', live: false },
  minorReportingPolicy: { href: '/minor-reporting-policy', live: false },
  informationSecurityPolicy: { href: '/information-security-policy', live: false },
  // The HTML sitemap (D6.4b, app/site-map): not /sitemap, which Next reserves for the
  // metadata route app/sitemap.js (/sitemap.xml, still the search engines' sitemap).
  sitemap: { href: '/site-map', live: true },
});

const pathOf = (href) => String(href).split(/[?#]/)[0].replace(/(.)\/+$/, '$1');

/** Paths of the pages that are not live yet. */
const NOT_LIVE = new Set(Object.values(SITE_PAGES).filter((p) => !p.live).map((p) => p.href));

/**
 * False when `href` is the address of a page in SITE_PAGES that is not live yet
 * (whatever its query or hash); true for every other address. So a link someone
 * stored to a page that does not exist yet stays hidden until the page is live.
 */
export function isLiveHref(href) {
  return typeof href === 'string' && !NOT_LIVE.has(pathOf(href));
}

/** One link to a page in SITE_PAGES: its words, address and live flag. */
export function page(id, label) {
  const p = SITE_PAGES[id];
  if (!p) throw new Error(`sitePages: no page "${id}"`);
  return { label, href: p.href, live: p.live };
}

/** The links that may be shown: not `live: false`, and not an address of a page that is not live yet. */
export function liveOnly(links) {
  return (links || []).filter((l) => l && l.live !== false && (l.href === undefined || isLiveHref(l.href)));
}
