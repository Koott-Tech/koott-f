/**
 * The site frame's links and words (story 2.1). Wording is today's live header,
 * menu and footer (KoottHeader, Menu2, data/footerConfig) plus the EXPERIENCE
 * glossary words for the frame ("Log in", "My sessions", "Chat with us").
 */

import { liveOnly, page } from './sitePages';

/**
 * The navbar's four drop-downs, in order, with the user's words (2 January 2027).
 * The laptop bar (composites/TopBar) and the phone menu (SiteMenu) both draw this
 * list, so they never differ. Each item opens its own page (sitePages.js). "(36)"
 * counts the condition pages not named above it (sitePages.test.js keeps it true).
 */
export const NAV_GROUPS = [
  {
    label: 'Experts',
    children: [
      page('consultantPsychologist', 'Consultant Psychologist'),
      page('clinicalPsychologist', 'Clinical Psychologist'),
      page('coupleTherapist', 'Couple Therapist'),
      page('psychiatrists', 'Psychiatrists'),
      page('sexIntimacySpecialist', 'Sex & Intimacy Specialist'),
      page('childPsychologists', 'Child Psychologists'),
      page('parentingSpecialists', 'Parenting Specialists'),
      page('geriatricSpecialist', 'Geriatric (Elderly) Specialist'),
    ],
  },
  {
    label: 'Services',
    children: [
      page('individualTherapy', 'Individual Therapy'),
      page('coupleTherapy', 'Couple Therapy'),
      page('psychiatryCare', 'Psychiatry Care'),
      page('childTeenCare', 'Child & Teen Care'),
      page('sexualCare', 'Sexual Care'),
      page('parentingSupport', 'Parenting Support'),
      page('elderlyCare', 'Elderly Care'),
      page('assessments', 'Psychological Assessments'),
    ],
  },
  {
    label: 'Conditions',
    children: [
      page('anxiety', 'Anxiety'),
      page('panicAttacks', 'Panic Attacks'),
      page('sleepIssues', 'Sleep Issues'),
      page('relationshipIssues', 'Relationship Issues'),
      page('depression', 'Depression'),
      page('trauma', 'Trauma'),
      page('ocd', 'OCD'),
      page('adultAdhd', 'ADHD'),
      page('personalityDisorder', 'Personality Disorders'),
      page('conditions', 'View more (36)'),
    ],
  },
  {
    label: 'About us',
    children: [
      page('about', 'About Us'),
      page('careers', 'Careers'),
      page('contact', 'Contact us'),
      page('faq', 'FAQ’s'),
    ],
  },
];

/** NAV_GROUPS as drawn: each group with only its live children; empty groups dropped. */
export function menuItems(items = NAV_GROUPS) {
  return items
    .map((item) => (item.children ? { ...item, children: liveOnly(item.children) } : item))
    .filter((item) => !item.children || item.children.length > 0);
}

/** A signed-in client's account links (header avatar menu, SiteMenu). */
export const CLIENT_LINKS = [
  { label: 'My sessions', href: '/profile/sessions' },
  { label: 'Account', href: '/profile' },
];

export const LISTING = '/book-malayali-psychologists';
export const BOOK_A_SESSION = 'Book a session';
export const LOG_IN = 'Log in';
export const LOG_OUT = 'Log out';
/** A signed-in staff member's portal link (live wording). */
export const DASHBOARD = 'Dashboard';
export const CHAT_WITH_US = 'Chat with us';

/** True when `href` is the page at `pathname` (or a page under it, for sections like the blog). */
export function isCurrent(href, pathname) {
  if (!pathname || href.includes('#')) return false;
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}
