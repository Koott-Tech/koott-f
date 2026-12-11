/**
 * The site frame's links and words (story 2.1). Wording is today's live header,
 * menu and footer (KoottHeader, Menu2, data/footerConfig) plus the EXPERIENCE
 * glossary words for the frame ("Log in", "My sessions", "Chat with us").
 */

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

/** SiteMenu, in order. The entry with `children` expands in place. */
export const MENU_LINKS = [
  { label: 'Find a therapist', href: '/book-malayali-psychologists' },
  { label: 'Therapy types', children: THERAPY_TYPES },
  { label: 'How it works', href: '/#how' },
  { label: 'Pricing', href: '/plans-pricing' },
  { label: 'Blog', href: '/blog' },
  { label: 'Events', href: '/events' },
  { label: 'About Koott', href: '/about-us' },
  { label: 'Contact', href: '/get-in-touch' },
];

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
