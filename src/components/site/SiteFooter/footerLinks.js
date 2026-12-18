/**
 * SiteFooter's links (D1.3; story 2.1, requirement 4): the SEO doc's footer
 * (18 Dec) as data/footerConfig.js DEFAULT_FOOTER holds it, in Figma's words
 * (10641:9783), each link `{ label, href, live }` from components/site/sitePages.
 * Links whose page is not live yet are kept here and hidden when drawn
 * (footerContent), so D6.4 only has to switch them on in sitePages.
 *
 * These are today's footer: what SiteFooter draws when the CMS has nothing, errs
 * or is slow, and the words a stored label equal to today's shows (story 2.2,
 * footerContent.js maps the editor's `site_footer` onto these places).
 */

import { BOTTOM_POLICY_LABELS, DEFAULT_FOOTER } from '@/data/footerConfig';

/** The link sections (the editor's top row): Experts, Services, Locations, Treatment Approaches, Conditions, Resources. */
export const FIND_HELP = DEFAULT_FOOTER.columns.map((c) => ({ title: c.heading, links: c.links }));

/** Second-row links that are Support's (by path): they follow Koott's under "About Koott". */
const SUPPORT_PAGE_PATHS = ['/get-in-touch', '/faq'];
const aboutLinks = DEFAULT_FOOTER.lowerColumns[0].links;

/** About Koott: About Us, Events, Careers. */
export const KOOTT_LINKS = aboutLinks.filter((l) => !SUPPORT_PAGE_PATHS.includes(l.href));

/**
 * Then Contact us and FAQ's, then the sitemap, drawn with the Links: the HTML
 * sitemap page since D6.4b (a page link; it was the /sitemap.xml file, a plain link).
 */
export const SUPPORT_LINKS = [
  ...aboutLinks.filter((l) => SUPPORT_PAGE_PATHS.includes(l.href)),
  { ...DEFAULT_FOOTER.sitemap, sitemap: true },
];

const isBottomPolicy = (l) => BOTTOM_POLICY_LABELS.some((b) => b.toLowerCase() === l.label.toLowerCase());

/** "Links": Therapy Agreement, Refund Policy, Privacy Policy, Terms & Conditions (then Sitemap). */
export const LEGAL_LINKS = DEFAULT_FOOTER.lowerColumns[1].links.filter((l) => !isBottomPolicy(l));

/** The bottom row's three policies (FT1): Clinical report release, Minor reporting, Information & security. */
export const POLICY_LINKS = DEFAULT_FOOTER.lowerColumns[1].links.filter(isBottomPolicy);

export { BOTTOM_POLICY_LABELS };

/** The one-line promise: live text (the site description in app/layout.js); on the copy-review list. */
export const FOOTER_PROMISE = 'Private online counselling in Malayalam.';

/** The live socials, company, address, crisis notice, Tele-MANAS line, copyright and marks. */
export const { socials: SOCIALS, copyright: COPYRIGHT, crisis: CRISIS, helpline: HELPLINE } = DEFAULT_FOOTER;
export const COMPANY = DEFAULT_FOOTER.brand.company;
export const ADDRESS = DEFAULT_FOOTER.brand.address;
/** The live HIPAA and certification marks, in sentence case. */
export const MARKS = [
  { icon: 'shield-tick', label: 'HIPAA' },
  { icon: 'certificate-01', label: 'Certified' },
];
