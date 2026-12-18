import { KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { LOCATION_GROUPS, LOCATIONS_FAQ, LOCATIONS_SEO } from '@/data/locations';
import { SITE_PAGES } from '@/components/site/sitePages';
import { locationGroupsOf, locationServicesOf, locationsHubOf } from '../locations';

const locationSlugs = Object.values(KOOTT_STATIC_PAGES).filter((p) => p.group === 'LOCATION').map((p) => p.slug);

describe('the Locations hub data (D6.4a)', () => {
  test('every live location page is listed exactly once, and nothing else', () => {
    const listed = LOCATION_GROUPS.flatMap((g) => g.pages.map((p) => p.slug));
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...locationSlugs].sort());
  });

  test('grouped by country in the frame\'s order; Australia has no page, so no row', () => {
    const groups = locationGroupsOf();
    expect(groups.map((g) => g.name)).toEqual(['India', 'UAE', 'Canada', 'UK', 'USA']);
    expect(groups[0].pages.slice(0, 3).map((p) => p.href)).toEqual([
      '/online-counseling-in-kerala', '/best-psychologist-in-kochi', '/best-online-psychologist-in-kozhikode',
    ]);
  });

  test('a page that no longer exists is dropped, and a country left with none', () => {
    const groups = locationGroupsOf([{ id: 'x', name: 'X', pages: [{ slug: 'gone', label: 'Gone' }] }, LOCATION_GROUPS[3]]);
    expect(groups.map((g) => g.name)).toEqual(['UK']);
  });

  test('service tiles link only to live pages', () => {
    const tiles = locationServicesOf();
    expect(tiles.find((t) => t.label === 'Couple Therapy').href).toBe(SITE_PAGES.coupleTherapy.href);
    for (const t of tiles) if (t.href) expect(SITE_PAGES[Object.keys(SITE_PAGES).find((k) => SITE_PAGES[k].href === t.href)].live).toBe(true);
    expect(tiles.find((t) => t.label === 'Individual Therapy').href).toBe(SITE_PAGES.individualTherapy.live ? SITE_PAGES.individualTherapy.href : undefined);
  });

  test('the page: one hero, its sections, its own title and description, every FAQ answered, and it is live', () => {
    expect(locationsHubOf().sections.map((s) => s.kind)).toEqual(['hero', 'countries', 'serviceTiles', 'steps', 'faq', 'band']);
    expect(LOCATIONS_SEO.title.length).toBeLessThanOrEqual(60);
    expect(LOCATIONS_SEO.description.length).toBeLessThanOrEqual(160);
    for (const f of LOCATIONS_FAQ) expect(f.a).toBeTruthy();
    expect(SITE_PAGES.locations).toEqual({ href: '/locations', live: true });
  });
});
