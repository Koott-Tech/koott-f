import { SITE_PAGES, isLiveHref, liveOnly, page } from '../sitePages';
import { ABOUT_LINKS, BLOG_LINKS, MENU_LINKS, menuItems } from '../links';

// D1.2 / D1.3: one list of pages with a live flag drives the menu and the footer.

test('page() gives the words, address and live flag; an unknown page throws', () => {
  expect(page('about', 'About')).toEqual({ label: 'About', href: '/about-us', live: true });
  expect(page('videos', 'Videos')).toEqual({ label: 'Videos', href: '/videos', live: true }); // live since D6.4b
  expect(() => page('nope', 'Nope')).toThrow(/no page "nope"/);
});

test('liveOnly keeps links with no flag or live: true, unless their address is a page not live yet', () => {
  expect(liveOnly([{ label: 'a' }, { label: 'b', live: true }, { label: 'c', live: false }, null]).map((l) => l.label))
    .toEqual(['a', 'b']);
  expect(liveOnly([{ label: 'v', href: '/videos?from=x', live: true }, { label: 'b', href: '/blog' }]).map((l) => l.label))
    .toEqual(['v', 'b']); // /videos is live since D6.4b
  expect(liveOnly(undefined)).toEqual([]);
});

test('isLiveHref: every built page is live; any query, hash or trailing slash', () => {
  // D11.16: only the links that promise a page that does not exist yet are not live.
  expect(Object.keys(SITE_PAGES).filter((k) => !SITE_PAGES[k].live)).toEqual([
    'calicutOffline', 'kochiOffline', 'freeAssessments', 'clinicalReportPolicy', 'minorReportingPolicy', 'informationSecurityPolicy',
  ]);
  expect(isLiveHref('/free-assessments')).toBe(false);
  expect(isLiveHref('/videos')).toBe(true);
  expect(isLiveHref('/videos/?a=1#b')).toBe(true);
  expect(isLiveHref('/experts/consultant-psychologist')).toBe(true); // live since D6.4a
  expect(isLiveHref('/support-kit')).toBe(true);
  expect(isLiveHref('/site-map')).toBe(true);
  expect(isLiveHref('/blog')).toBe(true);
  expect(isLiveHref('/some-other-page')).toBe(true);
  expect(isLiveHref(null)).toBe(false);
});

test('the pages that exist today are live: the menu and footer links the brief maps', () => {
  expect(SITE_PAGES.calicut).toEqual({ href: '/best-online-psychologist-in-kozhikode', live: true });
  expect(SITE_PAGES.kochi).toEqual({ href: '/best-psychologist-in-kochi', live: true });
  expect(SITE_PAGES.coupleTherapy).toEqual({ href: '/online-couples-therapy', live: true });
  expect(SITE_PAGES.assessments).toEqual({ href: '/assessments', live: true });
});

test('every live page is a site address', () => {
  Object.values(SITE_PAGES).forEach((p) => {
    expect(p.href).toMatch(/^\/[a-z0-9-/.]*$/);
    expect(typeof p.live).toBe('boolean');
  });
});

test('menuItems drops pages that are not live and groups left empty', () => {
  const items = menuItems();
  const blog = items.find((i) => i.label === 'Blog');
  expect(blog.children.map((c) => c.label)).toEqual(['Articles', 'Videos', 'Assessments']); // Videos live since D6.4b
  expect(BLOG_LINKS.map((c) => c.label)).toEqual(['Articles', 'Videos', 'Assessments']);
  expect(items.find((i) => i.label === 'About Koott').children).toEqual(ABOUT_LINKS);
  const custom = menuItems([{ label: 'Empty', children: [{ label: 'x', href: '/x', live: false }] }, MENU_LINKS[0]]);
  expect(custom.map((i) => i.label)).toEqual(['Find a therapist']);
});

test('a live page in a group shows in the menu; one flagged not live is left out', () => {
  const on = [{ label: 'Blog', children: [...BLOG_LINKS, { label: 'Podcasts', href: '/podcasts', live: true }, { label: 'Soon', href: '/soon', live: false }] }];
  expect(menuItems(on)[0].children.map((c) => c.label)).toEqual(['Articles', 'Videos', 'Assessments', 'Podcasts']);
});
