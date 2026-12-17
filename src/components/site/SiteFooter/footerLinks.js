/**
 * SiteFooter's links (story 2.1, requirement 4). Every link in today's live
 * footer (data/footerConfig.js DEFAULT_FOOTER: experts, conditions, services,
 * about, terms, join, sitemap, socials) keeps a place, with its live href and
 * its live words in sentence case (EX-9), grouped under EXPERIENCE's four
 * headings. A unit test checks each DEFAULT_FOOTER link is here.
 *
 * These are today's footer: what SiteFooter draws when the CMS has nothing, errs
 * or is slow, and the words a stored label equal to today's shows (story 2.2,
 * footerContent.js maps the editor's `site_footer` onto these places).
 */

import { DEFAULT_FOOTER } from '@/data/footerConfig';

/** "Find help" holds three groups, under the live column names. */
export const FIND_HELP = [
  {
    title: 'Experts',
    links: [
      { label: 'Therapists', href: '/book-malayali-psychologists' },
      { label: 'Clinical psychologists', href: '/book-malayali-psychologists' },
      { label: 'Psychiatrists', href: '/book-malayali-psychologists' },
      { label: 'Senior psychologists', href: '/book-malayali-psychologists' },
      { label: 'Couples therapists', href: '/online-couples-therapy' },
      { label: 'Child and youth experts', href: '/book-malayali-psychologists?expertise=child-teen' },
    ],
  },
  {
    title: 'Conditions',
    links: [
      { label: 'All conditions', href: '/counselling' },
      { label: 'Anxiety', href: '/anxiety-treatment' },
      { label: 'Adult ADHD', href: '/adhd-treatment' },
      { label: 'Depression', href: '/depression-treatment' },
      { label: 'Panic attacks', href: '/panic-attack-treatment' },
      { label: "Women's health", href: '/womens-mental-health' },
      { label: 'Bipolar disorder', href: '/mood-disorder-treatment' },
      { label: 'Social anxiety', href: '/phobias-counselling' },
      { label: 'Personality disorders', href: '/personality-disorder-management' },
      { label: 'Obsessive compulsive disorder (OCD)', href: '/ocd-treatment' },
      { label: '+35 more conditions', href: '/counselling' },
    ],
  },
  {
    title: 'Services',
    links: [
      { label: 'Adult therapy', href: '/book-malayali-psychologists' },
      { label: 'Adult psychiatry', href: '/book-malayali-psychologists' },
      { label: 'Couples therapy', href: '/online-couples-therapy' },
      { label: 'Sex therapy', href: '/sexual-intimacy-issues' },
      { label: 'Child & teen counselling', href: '/book-malayali-psychologists?expertise=child-teen' },
      { label: 'Better parenting', href: '/better-parenting' },
      { label: 'Psychometric assessments', href: '/assessments' },
    ],
  },
];

export const KOOTT_LINKS = [
  { label: 'About us', href: '/about-us' },
  { label: 'Careers', href: '/jobs' },
  { label: 'Blogs', href: '/blog' },
  { label: 'For therapists', href: '/jobs' },
  { label: 'Join us', href: DEFAULT_FOOTER.join.href },
];

/** Support: the pages, then the sitemap (a file, not a page: a plain link). Phone and email come from lib/contact. */
export const SUPPORT_LINKS = [
  { label: 'Contact us', href: '/get-in-touch' },
  { label: "Help – FAQ's", href: '/faq' },
  { label: 'Sitemap', href: DEFAULT_FOOTER.sitemap.href, plain: true },
];

export const LEGAL_LINKS = [
  { label: 'Terms & conditions', href: '/terms-and-conditions' },
  { label: 'Clinical report release policy', href: '/privacy-policy' },
  { label: 'Privacy policy', href: '/privacy-policy' },
  { label: 'Therapy agreement', href: '/therapy-agreement' },
  { label: 'Refund policy', href: '/refund-policy' },
  { label: 'Minor reporting policy', href: '/therapy-agreement' },
  { label: 'Information & security policy', href: '/privacy-policy' },
];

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
