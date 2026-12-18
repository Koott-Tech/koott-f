/**
 * The Services pages' rules (D6.4b): which therapists a service page lists,
 * its listing links, the hub cards' "Starting from" (H5), and the section lists
 * the ServicePage template draws (data/services holds the words).
 *
 * The service template (Figma 10455:8062, templateSectionsOf) is shared with
 * the Treatment Approaches pages (lib/approaches): the hub hero with the round
 * art, "What is …?" with four tiles, "Who should take …?", the concern chips,
 * "Meet Our Therapists", How It Works, Why Choose Koott, the FAQ and the band.
 *
 * Matching (serviceMatches), on a public therapist row:
 *   a service with `expert`   the data/experts role's rule (lib/experts expertMatches):
 *                             Psychiatry = Psychiatrist, Child & Teen = Child Psychologist,
 *                             Sexual / Parenting / Elderly = the topic rules koott-b's prices use
 *   Individual Therapy        every therapist who is not a psychiatrist
 * Never an empty grid: when nobody matches, the page shows the first therapists
 * of the whole listing in booking order, says so, and links to the listing; when
 * the listing could not be read, the section is left out.
 */

import { LISTING_PATH } from '@/lib/filters/listingUrl';
import { applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { withoutAssessmentSpecialist } from '@/lib/servicePage/cmsAdapter';
import { SITE_PAGES } from '@/components/site/sitePages';
import { whatsappUrl } from '@/lib/contact';
import { findExpertRole } from '@/data/experts';
import { expertListingHref, expertMatches, helpsOf } from '@/lib/experts';
import { locationGroupsOf } from '@/lib/locations';
import {
  FEATURE_TILES, SERVICE_CARDS, SERVICE_FAQ, SERVICES_COPY as C, SERVICES_FAQ,
} from '@/data/services';

export const SERVICES_PATH = '/services';
/** How many therapist cards a template page shows (Figma 10455:8222 draws three). */
export const SERVICE_THERAPIST_COUNT = 3;
/** The service template's round art (Figma 10455:8108) and the hub's (10454:8076, the Locations art). */
export const SERVICE_ART = '/design/hubs/calm-mind.webp';
export const SERVICES_HUB_ART = '/design/hubs/sofa-call.webp';

const list = (v) => (Array.isArray(v) ? v : []);
const sec = (kind, props, keep = true) => (keep ? { kind, props } : null);
const compactList = (xs) => xs.filter(Boolean);

/** True when a public therapist row belongs on the service page `service` (data/services). */
export function serviceMatches(row, service) {
  if (!row || !service) return false;
  if (service.expert) return expertMatches(row, findExpertRole(service.expert));
  return !expertMatches(row, findExpertRole('psychiatrists'));
}

/**
 * The listing's rows that `keep` accepts, in booking order: [{ row, nextAt, slotsOnDay }],
 * the free-assessment account left out. null when the listing was not read.
 */
export function orderedRowsOf({ list: rows, order } = {}, keep = () => true) {
  if (!Array.isArray(rows)) return null;
  const kept = withoutAssessmentSpecialist(rows).filter(keep);
  const ord = orderFromList(order);
  return applyTherapistOrder(kept, ord).map((row) => ({
    row,
    nextAt: ord?.nextAt?.get(String(row.id)) || null,
    slotsOnDay: ord?.slotsOnDay?.get(String(row.id)) ?? null,
  }));
}

/** The listing link for a service: its expert role's filter (lib/experts), else the whole listing. */
export function serviceListingHref(service) {
  return service?.expert ? expertListingHref(findExpertRole(service.expert)) : LISTING_PATH;
}

export const servicePath = (service) => SITE_PAGES[service.id]?.href || `${SERVICES_PATH}/${service.slug}`;

/** A hub card's "Starting from": GET /public/services/prices under its key (H5); null hides it. */
export function servicePrice(card, prices) {
  const n = prices?.[card?.priceKey];
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

/** Home › Services (› the service). */
export function serviceBreadcrumb(service = null) {
  const base = [{ label: C.home, href: '/' }];
  return service
    ? [...base, { label: C.hubLabel, href: SERVICES_PATH }, { label: service.label }]
    : [...base, { label: C.hubLabel }];
}

/* ── The service template (shared with lib/approaches) ─────────────────── */

/** How It Works with the template's first step line. `tone` 'hub' (white) or 'warm'. */
export const stepsSection = (firstStep, tone = 'hub') => sec('steps', {
  title: C.stepsTitle,
  subtitle: C.stepsSubtitle,
  steps: C.steps.map((s, i) => (i === 0 ? { ...s, body: firstStep } : s)),
  visuals: ['shapes', 'faces', 'days', 'still'],
  tone,
});
export const whySection = () => sec('whyPanel', { title: C.whyTitle, subtitle: C.whySubtitle, items: C.why });
export const faqSection = (items) => sec('faq', {
  title: C.faqTitle, items, more: { label: C.faqMore, href: SITE_PAGES.faq.href },
}, items.length > 0);
const bandSection = (title, text, href) => sec('band', {
  tone: 'dark', title, text, action: { label: C.book, href }, actionTone: 'white', actionSize: 'lg',
});

/**
 * "Meet Our Therapists": the matched rows, or (nobody matched) the first of the
 * whole listing with a line saying so and "See all therapists"; null when the
 * listing was not read (`all` null).
 */
export function therapistsSection({ rows, all, subtitle, moreHref, moreLabel = C.therapistsMore, count = SERVICE_THERAPIST_COUNT }) {
  if (rows?.length) {
    return sec('therapists', { title: C.therapistsTitle, subtitle, therapists: rows.slice(0, count), moreHref, moreLabel });
  }
  if (all?.length) {
    return sec('therapists', {
      title: C.therapistsTitle, subtitle: C.noMatchSubtitle, therapists: all.slice(0, count), moreHref: LISTING_PATH, moreLabel: C.therapistsMore,
    });
  }
  return null;
}

/**
 * The template's sections. `t`:
 *   breadcrumb, h1, lead, bookHref     the hero (Book a Session to bookHref; Talk to a Therapist opens WhatsApp)
 *   label                              the "What is …?" / "Who should take …?" / "Concerns we support in …" words
 *   what, tiles                        the line and the four tile labels
 *   whoLead, who                       the checklist
 *   helps                              [{ label, href }] concern chips (left out when empty)
 *   therapists                         a therapistsSection(…) or null
 *   firstStep, faq, ctaText            How It Works' first line, the FAQ items, the band's line
 */
export function templateSectionsOf(t) {
  return compactList([
    sec('hero', {
      variant: 'hub',
      breadcrumb: t.breadcrumb,
      title: t.h1,
      subtitle: t.lead,
      actions: [
        { label: C.book, href: t.bookHref, tone: 'dark' },
        { label: C.talk, href: whatsappUrl(), external: true, tone: 'ghost' },
      ],
      media: { kind: 'art', src: t.art || SERVICE_ART, alt: '' },
    }),
    sec('serviceTiles', {
      look: 'feature',
      title: C.whatTitle(t.label),
      subtitle: t.what,
      items: list(t.tiles).map((label, i) => ({ label, tile: FEATURE_TILES[i % FEATURE_TILES.length] })),
    }),
    sec('checkCard', { title: C.whoTitle(t.label), subtitle: t.whoLead, items: list(t.who) }),
    sec('conditionChips', {
      title: C.concernsTitle(t.label),
      subtitle: C.concernsSubtitle,
      items: list(t.helps),
      more: SITE_PAGES.conditions?.live ? { label: C.concernsMore, href: SITE_PAGES.conditions.href } : null,
      arrows: true,
    }, list(t.helps).length > 0),
    t.therapists || null,
    stepsSection(t.firstStep),
    whySection(),
    faqSection(list(t.faq)),
    bandSection(C.ctaTitle, t.ctaText, t.bookHref),
  ]);
}

/* ── /services and the six service pages ──────────────────────────────── */

/** The hub's cards (Figma's order, then Assessments), each with its live "Starting from". */
export function serviceCardsOf({ prices = null, pages = SITE_PAGES } = {}) {
  return SERVICE_CARDS.map((c) => {
    const page = pages[c.id];
    const expert = c.expert ? findExpertRole(c.expert) : null;
    const actionHref = c.id === 'assessments' ? page?.href : expert ? expertListingHref(expert) : LISTING_PATH;
    return {
      id: c.id,
      title: c.card.title,
      note: c.card.note,
      text: c.card.text,
      tile: c.card.tile,
      by: c.card.by,
      session: c.card.session === undefined ? C.session : c.card.session,
      price: servicePrice(c, prices),
      // The card's name opens its page while that page is live, else the listing.
      href: page?.live ? page.href : actionHref || LISTING_PATH,
      action: c.card.action,
      actionHref,
    };
  });
}

/** /services (Figma 10454:8075). `prices`: lib/homeSections pricesOf. */
export function servicesHubOf({ prices = null } = {}) {
  return {
    sections: compactList([
      sec('hero', {
        variant: 'hub',
        breadcrumb: serviceBreadcrumb(),
        title: C.hubTitle,
        subtitle: C.hubLead,
        actions: [
          { label: C.book, href: LISTING_PATH, tone: 'dark' },
          { label: C.howItWorks, href: '#steps-title', tone: 'ghost' },
        ],
        media: { kind: 'art', src: SERVICES_HUB_ART, alt: '' },
      }),
      sec('serviceCards', {
        title: C.cardsTitle, subtitle: C.cardsSubtitle, byLabel: C.byLabel, sessionLabel: C.sessionLabel,
        priceLabel: C.priceLabel, perSession: C.perSession, items: serviceCardsOf({ prices }),
      }),
      stepsSection(C.hubFirstStep, 'warm'),
      sec('countries', { title: C.countriesTitle, subtitle: C.countriesSubtitle, groups: locationGroupsOf() }),
      whySection(),
      faqSection(SERVICES_FAQ),
      bandSection(C.hubCtaTitle, C.hubCtaText, LISTING_PATH),
    ]),
  };
}

/** A service page (Figma 10455:8062). `listing` is lib/listingTherapists' read (null: the read failed). */
export function servicePageOf(service, { listing = null, count = SERVICE_THERAPIST_COUNT } = {}) {
  if (!service) return { sections: [] };
  const all = listing ? orderedRowsOf(listing) : null;
  const rows = listing ? orderedRowsOf(listing, (r) => serviceMatches(r, service)) : null;
  const bookHref = serviceListingHref(service);
  return {
    sections: templateSectionsOf({
      breadcrumb: serviceBreadcrumb(service),
      h1: service.h1,
      lead: service.lead,
      bookHref,
      label: service.name,
      what: service.what,
      tiles: service.tiles,
      whoLead: service.whoLead,
      who: service.who,
      helps: helpsOf(service),
      therapists: therapistsSection({
        rows, all, subtitle: C.therapistsSubtitle(service.name), moreHref: bookHref, count,
      }),
      firstStep: C.firstStep(service.name),
      faq: [...list(service.faq), ...SERVICE_FAQ],
      ctaText: C.ctaText(service.name),
    }),
  };
}

