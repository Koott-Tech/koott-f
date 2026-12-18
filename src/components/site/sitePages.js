/**
 * The pages the site menu and the footer link to, each with its address and
 * whether it is live (D1.2, D1.3; decisions M2, FT1, FT2 of 18 Dec).
 *
 * One list, so the menu and the footer agree: a page that does not exist yet
 * has `live: false` and every link to it is left out (no link to a 404). When
 * a page is built (D6.4), set its `live` to true here and point `href` at its
 * address; the menu and the footer then show it.
 *
 *   SITE_PAGES.videos            { href: '/videos', live: false }
 *   page('about', 'About')       { label: 'About', href: '/about-us', live: true }
 *   liveOnly(links)              the links whose page is live
 */

export const SITE_PAGES = Object.freeze({
  // About Koott
  about: { href: '/about-us', live: true },
  events: { href: '/events', live: true },
  careers: { href: '/jobs', live: true },
  contact: { href: '/get-in-touch', live: true },
  faq: { href: '/faq', live: true },
  // Blog / Resources
  articles: { href: '/blog', live: true },
  videos: { href: '/videos', live: false },
  assessments: { href: '/assessments', live: true },
});

/** One link to a page in SITE_PAGES: its words, address and live flag. */
export function page(id, label) {
  const p = SITE_PAGES[id];
  if (!p) throw new Error(`sitePages: no page "${id}"`);
  return { label, href: p.href, live: p.live };
}

/** The links that may be shown: no `live` flag (a page that always exists) or `live: true`. */
export function liveOnly(links) {
  return (links || []).filter((l) => l && l.live !== false);
}
