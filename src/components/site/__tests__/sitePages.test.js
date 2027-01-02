import { SITE_PAGES, isLiveHref, liveOnly, page } from '../sitePages';
import { CONDITION_MENU } from '@/data/conditions/menu';
import { NAV_GROUPS, menuItems } from '../links';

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

// The user's words, in the user's order (2 January 2027).
test('the navbar\'s groups and their items', () => {
  expect(NAV_GROUPS.map((g) => [g.label, g.children.map((c) => c.label)])).toEqual([
    ['Experts', ['Consultant Psychologist', 'Clinical Psychologist', 'Couple Therapist', 'Psychiatrists', 'Sex & Intimacy Specialist', 'Child Psychologists', 'Parenting Specialists', 'Geriatric (Elderly) Specialist']],
    ['Services', ['Individual Therapy', 'Couple Therapy', 'Psychiatry Care', 'Child & Teen Care', 'Sexual Care', 'Parenting Support', 'Elderly Care', 'Psychological Assessments']],
    ['Conditions', ['Anxiety', 'Panic Attacks', 'Sleep Issues', 'Relationship Issues', 'Depression', 'Trauma', 'OCD', 'ADHD', 'Personality Disorders', 'View more (36)']],
    ['About us', ['About Us', 'Careers', 'Contact us', 'FAQ’s']],
  ]);
  expect(menuItems()).toEqual(NAV_GROUPS); // every page is live
});

test('"View more (…)" counts the condition pages the list does not name', () => {
  const pages = CONDITION_MENU.flatMap((c) => [...c.items, ...c.groups.flatMap((g) => g.items)]).map((i) => `/${i.slug}`);
  const listed = NAV_GROUPS.find((g) => g.label === 'Conditions').children;
  const rest = pages.filter((href) => !listed.some((c) => c.href === href));
  expect(listed.at(-1).label).toBe(`View more (${rest.length})`);
});

test('menuItems drops pages that are not live and groups left empty', () => {
  const soon = { label: 'Soon', href: '/soon', live: false };
  const items = menuItems([{ label: 'Empty', children: [soon] }, { label: 'About us', children: [...NAV_GROUPS[3].children, soon] }]);
  expect(items).toEqual([NAV_GROUPS[3]]);
});
