/**
 * The site frame's links and words (story 2.1). Wording is today's live header,
 * menu and footer (KoottHeader, Menu2, data/footerConfig) plus the EXPERIENCE
 * glossary words for the frame ("Log in", "My sessions", "Chat with us").
 */

import { liveOnly, page } from './sitePages';

/** The header's links from 1024 (EXPERIENCE › Site chrome). */
export const HEADER_LINKS = [
  { label: 'Find a therapist', href: '/book-malayali-psychologists' },
  { label: 'How it works', href: '/#how' },
  { label: 'Blog', href: '/blog' },
  { label: 'About Koott', href: '/about-us' },
];

/** Therapy types, with Menu2's links (the /counselling/<slug> pages they once named do not exist). */
export const THERAPY_TYPES = [
  { label: 'Individual', href: '/book-malayali-psychologists' },
  { label: 'Couples', href: '/online-couples-therapy' },
  { label: 'Psychiatry', href: '/book-malayali-psychologists' },
  { label: 'Sexual wellness', href: '/sexual-intimacy-issues' },
];

/** About Koott's group in SiteMenu (M2, 18 Dec). */
export const ABOUT_LINKS = [
  page('about', 'About'),
  page('events', 'Events'),
  page('careers', 'Careers'),
  page('contact', 'Contact'),
];

/** Blog's group in SiteMenu (M2, 18 Dec). Videos shows once its page is live (sitePages). */
export const BLOG_LINKS = [
  page('articles', 'Articles'),
  page('videos', 'Videos'),
  page('assessments', 'Assessments'),
];

/**
 * SiteMenu, in order (M1, M2, 18 Dec). An entry with `children` is a group that
 * expands in place; the others are page links. Children whose page is not live
 * yet are left out (sitePages.js), and a group left empty is not drawn.
 */
export const MENU_LINKS = [
  { label: 'Find a therapist', href: '/book-malayali-psychologists' },
  { label: 'Therapy types', children: THERAPY_TYPES },
  { label: 'How it works', href: '/#how' },
  { label: 'Pricing', href: '/plans-pricing' },
  { label: 'Blog', children: BLOG_LINKS },
  { label: 'About Koott', children: ABOUT_LINKS },
];

/** MENU_LINKS as the menu draws them: each group with only its live children; empty groups dropped. */
export function menuItems(items = MENU_LINKS) {
  return items
    .map((item) => (item.children ? { ...item, children: liveOnly(item.children) } : item))
    .filter((item) => !item.children || item.children.length > 0);
}

/** A signed-in client's account links (header avatar menu, SiteMenu). */
export const CLIENT_LINKS = [
  { label: 'My sessions', href: '/profile/sessions' },
  { label: 'Account', href: '/profile' },
];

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
