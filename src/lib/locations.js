/**
 * The Locations hub's section list (D6.4a; Figma 10457:8038), for the
 * ServicePage template: the hub hero with the round art, "Our Locations" (every
 * live location page, by country), "Our Mental Health Services", How It Works,
 * the FAQ and the band. The words are data/locations.
 *
 * The frame's "What Our Clients Say" is left out: there are no approved
 * testimonials for this page yet (copy review).
 */

import { KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { LOCATION_GROUPS, LOCATION_SERVICES, LOCATIONS_COPY as C, LOCATIONS_FAQ } from '@/data/locations';
import { SITE_PAGES } from '@/components/site/sitePages';
import { LISTING_PATH } from '@/lib/filters/listingUrl';

export const LOCATIONS_PATH = '/locations';

/** The countries with their live pages ({ label, href }); a page that no longer exists is dropped. */
export function locationGroupsOf(groups = LOCATION_GROUPS, pages = KOOTT_STATIC_PAGES) {
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    flag: g.flag,
    tint: g.tint,
    languages: g.languages,
    pages: g.pages.filter((p) => pages[p.slug]).map((p) => ({ label: p.label, href: `/${p.slug}` })),
  })).filter((g) => g.pages.length);
}

/** The service tiles; a tile links to its page only while that page is live. */
export function locationServicesOf(services = LOCATION_SERVICES) {
  return services.map((s) => {
    const page = SITE_PAGES[s.id];
    return { label: s.label, tile: s.tile, href: page?.live ? page.href : undefined };
  });
}

/** Home › Locations. */
export const locationsBreadcrumb = () => [{ label: C.home, href: '/' }, { label: C.label }];

export function locationsHubOf() {
  return {
    sections: [
      {
        kind: 'hero',
        props: {
          variant: 'hub',
          breadcrumb: locationsBreadcrumb(),
          title: C.title,
          subtitle: C.lead,
          actions: [
            { label: C.book, href: LISTING_PATH, tone: 'dark' },
            { label: C.explore, href: '#countries', tone: 'ghost' },
          ],
          promises: C.promises,
          media: { kind: 'art', src: '/design/hubs/sofa-call.webp', alt: '' },
        },
      },
      { kind: 'countries', props: { title: C.countriesTitle, subtitle: C.countriesSubtitle, groups: locationGroupsOf() } },
      { kind: 'serviceTiles', props: { title: C.servicesTitle, subtitle: C.servicesSubtitle, items: locationServicesOf() } },
      {
        kind: 'steps',
        props: { title: C.stepsTitle, subtitle: C.stepsSubtitle, steps: C.steps, visuals: ['shapes', 'faces', 'days', 'still'], tone: 'hub' },
      },
      { kind: 'faq', props: { title: C.faqTitle, items: LOCATIONS_FAQ, more: { label: C.faqMore, href: SITE_PAGES.faq.href } } },
      {
        kind: 'band',
        props: {
          tone: 'dark', title: C.ctaTitle, text: C.ctaText,
          action: { label: C.ctaAction, href: LISTING_PATH }, actionTone: 'white', actionSize: 'lg',
        },
      },
    ],
  };
}
