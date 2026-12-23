/**
 * The Resources pages' section lists (D6.4b), for the ServicePage template:
 * /content-library, /videos, /support-kit and /sitemap. The words are
 * data/resources (copy review); there is no Figma frame for these, so they use
 * the marketing hubs' pieces (hub hero, tiles, band).
 *
 * Videos (videoGroupsOf): each therapist's own videos as their profile has
 * them, from GET /public/psychologists/:id/details: the intro video
 * (intro_video_url, "Meet <first name>", its still or the photo), then
 * profile_videos, then profile_media of type video. Nothing is invented: the
 * profile's demo clips (data/demoProfileMedia) are not used here. With no
 * video at all the page says so and links to YouTube and the therapists.
 */

import { LISTING_PATH } from '@/lib/filters/listingUrl';
import { liveOnly, SITE_PAGES } from '@/components/site/sitePages';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { CRISIS_LINES } from '@/data/screeners';
import { CONDITION_MENU } from '@/data/conditions/menu';
import { EXPERT_ROLES } from '@/data/experts';
import { APPROACHES } from '@/data/approaches';
import { bookHref, profileHref, toListCard } from '@/lib/therapistCards';
import { locationGroupsOf, LOCATIONS_PATH } from '@/lib/locations';
import { EXPERTS_PATH } from '@/lib/experts';
import { SERVICES_PATH } from '@/lib/services';
import { approachPath } from '@/lib/approaches';
import {
  LIBRARY, RESOURCES_COPY as C, SITEMAP, SUPPORT_KIT, VIDEOS,
} from '@/data/resources';

export const LIBRARY_PATH = SITE_PAGES.contentLibrary.href;
export const VIDEOS_PATH = SITE_PAGES.videos.href;
export const SUPPORT_KIT_PATH = SITE_PAGES.supportKit.href;
export const SITEMAP_PATH = SITE_PAGES.sitemap.href;

const list = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (typeof v === 'string' ? v.trim() : '');

/** Home › the page. */
export const resourceBreadcrumb = (label) => [{ label: C.home, href: '/' }, { label }];

const hero = (page, actions = [{ label: C.findTherapist, href: LISTING_PATH, tone: 'dark' }]) => ({
  kind: 'hero',
  props: { variant: 'hub', breadcrumb: resourceBreadcrumb(page.label), title: page.h1, subtitle: page.lead, actions },
});
const band = () => ({
  kind: 'band',
  props: { tone: 'dark', title: C.ctaTitle, text: C.ctaText, action: { label: C.book, href: LISTING_PATH }, actionTone: 'white', actionSize: 'lg' },
});

/** Tiles from `{ id | href, label, tile }`: a SITE_PAGES page is a link only while live (else a disabled tile); an href always. */
export function resourceTilesOf(items, pages = SITE_PAGES) {
  return list(items).map((t) => {
    const page = t.id ? pages[t.id] : null;
    if (page && !page.live) return { label: t.label, tile: t.tile, href: undefined, disabled: true }; // D11.16
    return { label: t.label, tile: t.tile, href: page ? page.href : t.href };
  });
}

/* ── /content-library ─────────────────────────────────────────────────── */

export function libraryPageOf({ pages = SITE_PAGES } = {}) {
  return {
    sections: [
      hero(LIBRARY),
      { kind: 'serviceTiles', props: { title: LIBRARY.tilesTitle, subtitle: LIBRARY.tilesSubtitle, items: resourceTilesOf(LIBRARY.tiles, pages) } },
      band(),
    ],
  };
}

/* ── /support-kit ─────────────────────────────────────────────────────── */

/** The crisis card's numbers: the site's existing helplines (data/screeners CRISIS_LINES). */
export const crisisLinesOf = (lines = CRISIS_LINES) => lines.map((l) => ({ label: `${l.name} (${l.note}):`, number: l.number }));

export function supportKitPageOf({ pages = SITE_PAGES } = {}) {
  const selfHelp = { kind: 'link', label: SUPPORT_KIT.selfHelpAction, href: '/selfhelp', tone: 'dark' };
  return {
    sections: [
      hero(SUPPORT_KIT),
      {
        kind: 'text',
        props: {
          title: SUPPORT_KIT.crisisTitle,
          blocks: [{
            kind: 'helpline',
            body: DEFAULT_FOOTER.crisis,
            lead: SUPPORT_KIT.crisisLead,
            lines: crisisLinesOf(),
          }],
        },
      },
      { kind: 'serviceTiles', props: { title: SUPPORT_KIT.toolsTitle, subtitle: SUPPORT_KIT.toolsSubtitle, items: resourceTilesOf(SUPPORT_KIT.tools, pages) } },
      { kind: 'text', props: { title: SUPPORT_KIT.selfHelpTitle, blocks: [{ kind: 'p', text: SUPPORT_KIT.selfHelpText }, selfHelp] } },
      band(),
    ],
  };
}

/* ── /videos ──────────────────────────────────────────────────────────── */

const firstName = (d) => str(d.first_name) || str(d.name).split(/\s+/)[0] || '';

/** One therapist's videos, as their profile shows them: [{ title, url, thumb, poster }] (url always set). */
export function videosOfDetails(d) {
  if (!d || typeof d !== 'object') return [];
  const photo = d.cover_image_url || d.profile_picture_url || '';
  const out = [];
  if (str(d.intro_video_url)) out.push({ title: VIDEOS.intro(firstName(d)), url: str(d.intro_video_url), thumb: d.intro_video_thumb || photo });
  for (const v of list(d.profile_videos)) if (str(v?.url)) out.push({ title: str(v.title) || VIDEOS.intro(firstName(d)), url: str(v.url), thumb: v.thumb || photo, poster: v.poster });
  for (const m of list(d.profile_media)) if (m?.type === 'video' && str(m.url)) out.push({ title: str(m.title), url: str(m.url), thumb: m.thumb || photo, poster: m.poster });
  const seen = new Set();
  return out.filter((v) => (seen.has(v.url) ? false : seen.add(v.url)));
}

/**
 * The /videos groups, one per therapist with at least one video, in the order
 * of `rows` (the listing, booking order): [{ id, name, photo, profileHref, bookHref, clips }].
 * `detailsById` maps a therapist id to their details record (or null).
 */
export function videoGroupsOf(rows, detailsById) {
  return list(rows).map((row) => {
    const d = detailsById?.get ? detailsById.get(String(row.id)) : null;
    const clips = videosOfDetails(d ? { ...row, ...d } : null);
    if (!clips.length) return null;
    const card = toListCard(row);
    return { id: String(row.id), name: card.name, photo: card.photo, profileHref: profileHref(card), bookHref: card.bookable ? bookHref(card) : null, clips };
  }).filter(Boolean);
}

export function videosPageOf({ groups = [] } = {}) {
  const youtube = DEFAULT_FOOTER.socials.find((s) => s.icon === 'youtube');
  const body = groups.length
    ? { kind: 'videoStories', props: { title: VIDEOS.gridTitle, subtitle: VIDEOS.gridSubtitle, groups } } // no watchLabel: a function cannot cross from a server page to a client component; VideoStories' default reads the same ("Watch <title>")
    : {
      kind: 'text',
      props: {
        title: VIDEOS.emptyTitle,
        blocks: [
          { kind: 'p', text: VIDEOS.emptyText },
          ...(youtube ? [{ kind: 'link', label: VIDEOS.youtube, href: youtube.href, external: true, tone: 'dark' }] : []),
          { kind: 'link', label: VIDEOS.therapists, href: LISTING_PATH, tone: 'ghost' },
        ],
      },
    };
  return { sections: [hero(VIDEOS), body, band()] };
}

/* ── /site-map ────────────────────────────────────────────────────────── */

const footerColumn = (heading) => DEFAULT_FOOTER.columns.find((c) => c.heading === heading)?.links || [];
const titleCase = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())
  .replace(/\b(Ocd|Adhd|Ptsd|Lgbtq)\b/g, (w) => w.toUpperCase());
const uniqueByHref = (links) => {
  const seen = new Set();
  return links.filter((l) => (seen.has(l.href) ? false : seen.add(l.href)));
};

/** Every condition page in the header's menu, in its order: [{ label, href }]. */
export function conditionLinks(menu = CONDITION_MENU) {
  return menu.flatMap((g) => [...list(g.items), ...list(g.groups).flatMap((s) => list(s.items))])
    .map((i) => ({ label: titleCase(i.label), href: `/${i.slug}` }));
}

/** The sitemap's groups: [{ title, links: [{ label, href }] }], live pages only, none empty. */
export function sitemapGroupsOf() {
  const G = SITEMAP.groups;
  const L = SITEMAP.links;
  const groups = [
    {
      title: G.main,
      links: [
        { label: L.home, href: '/' },
        { label: L.listing, href: LISTING_PATH },
        { label: L.pricing, href: '/plans-pricing' },
      ],
    },
    { title: G.experts, links: [{ label: L.experts, href: EXPERTS_PATH }, ...EXPERT_ROLES.map((r) => ({ label: r.label, href: SITE_PAGES[r.id].href }))] },
    { title: G.services, links: [{ label: L.services, href: SERVICES_PATH }, ...footerColumn('Services')] },
    { title: G.approaches, links: APPROACHES.map((a) => ({ label: a.label, href: approachPath(a) })) },
    { title: G.conditions, links: [{ label: L.conditions, href: SITE_PAGES.conditions.href }, ...conditionLinks()] },
    {
      title: G.locations,
      links: [{ label: L.locations, href: LOCATIONS_PATH }, ...locationGroupsOf().flatMap((g) => g.pages)],
    },
    { title: G.resources, links: [...footerColumn('Resources'), { label: L.events, href: SITE_PAGES.events.href }] },
    { title: G.about, links: DEFAULT_FOOTER.lowerColumns[0].links },
    { title: G.legal, links: uniqueByHref(DEFAULT_FOOTER.lowerColumns[1].links) },
  ];
  return groups
    .map((g) => ({ title: g.title, links: uniqueByHref(liveOnly(g.links)).map((l) => ({ label: l.label, href: l.href })) }))
    .filter((g) => g.links.length);
}

export function sitemapPageOf() {
  return {
    sections: [
      hero(SITEMAP, []),
      { kind: 'linkColumns', props: { groups: sitemapGroupsOf(), more: { label: SITEMAP.xml, href: '/sitemap.xml' } } },
    ],
  };
}

