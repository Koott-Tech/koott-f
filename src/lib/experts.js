/**
 * The Experts pages' rules (D6.4a): which therapists a role page lists, its
 * listing link, the hub cards' "Starting from", and the section lists the
 * ServicePage template draws (data/experts holds the words).
 *
 * The matching rule (expertMatches), on a public therapist row
 * (GET /public/psychologists):
 *
 *   Five roles koott-b names (match.roles / match.categories):
 *     the row's qualifications.roles (D0.1, 0054) holds one of match.roles
 *     (letters and digits only, any case: "Couples Therapist" = "couples therapist"),
 *     OR its specialist_category is one of match.categories (0020's types:
 *     consultant-psychologist, clinical-psychologist, couples-therapist,
 *     psychiatrist, child-psychologist; and child_specialist).
 *
 *   Three topics koott-b has no role for (match.topic), the rule koott-b's
 *   service prices use (utils/serviceFromPrices TOPICS), so a page lists the
 *   same therapists its "Starting from" counts:
 *     sexual     a concern value sexual-dysfunction, or a concern naming sexual / intimacy
 *     parenting  specialist_category better_parent, a concern value parenting, or a concern naming parent…
 *     elderly    a concern value geriatric, or a concern naming geriatric / elder… / old age / ageing
 *   "A concern" is any of the row's area_of_expertise or expertise (Concerns, D5.1) values.
 *
 *   The free-assessment account never counts. No match → the page shows no grid,
 *   only a line and a link to the whole listing.
 */

import { listingHref, LISTING_PATH } from '@/lib/filters/listingUrl';
import { applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { withoutAssessmentSpecialist } from '@/lib/servicePage/cmsAdapter';
import { SITE_PAGES } from '@/components/site/sitePages';
import { whatsappUrl } from '@/lib/contact';
import { EXPERT_ROLES, EXPERTS_COPY as C, EXPERTS_FAQ } from '@/data/experts';
import { CONDITION_MENU } from '@/data/conditions/menu';

export const EXPERTS_PATH = '/experts';
/** How many cards a role page shows before "See all …" (the listing has the rest). */
export const EXPERT_THERAPIST_COUNT = 6;

/** koott-b's topic rule (utils/serviceFromPrices TOPICS), for the three roles it has no value for. */
export const TOPICS = Object.freeze({
  sexual: { conditions: ['sexual-dysfunction'], text: /\b(sexual\w*|intimacy)\b/i },
  parenting: { categories: ['better_parent'], conditions: ['parenting'], text: /\bparent\w*/i },
  elderly: { conditions: ['geriatric'], text: /\b(geriatric|elder\w*|old age|ageing|aging)\b/i },
});

const compact = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const list = (v) => (Array.isArray(v) ? v : []);

/** True when a public therapist row belongs on the role page `expert` (data/experts). */
export function expertMatches(row, expert) {
  if (!row || !expert?.match) return false;
  const m = expert.match;
  const category = String(row.specialist_category || '');
  if (m.topic) {
    const topic = TOPICS[m.topic];
    if (!topic) return false;
    if ((topic.categories || []).includes(category)) return true;
    const concerns = [...list(row.area_of_expertise), ...list(row.expertise)].filter((x) => typeof x === 'string');
    return concerns.some((c) => topic.conditions.includes(c.trim().toLowerCase()) || topic.text.test(c));
  }
  const wanted = new Set(list(m.roles).map(compact));
  if (list(row.qualifications?.roles).some((r) => wanted.has(compact(r)))) return true;
  return list(m.categories).includes(category);
}

/** The listing's rows that a role page lists, in booking order: [{ row, nextAt, slotsOnDay }] (all of them). */
export function expertRowsOf({ list: rows, order } = {}, expert) {
  if (!Array.isArray(rows)) return null;
  const kept = withoutAssessmentSpecialist(rows).filter((r) => expertMatches(r, expert));
  const ord = orderFromList(order);
  return applyTherapistOrder(kept, ord).map((row) => ({
    row,
    nextAt: ord?.nextAt?.get(String(row.id)) || null,
    slotsOnDay: ord?.slotsOnDay?.get(String(row.id)) ?? null,
  }));
}

/** The listing link for a role: its koott-b role as the Expertise filter (D5.1), else the search word. */
export function expertListingHref(expert) {
  if (expert?.listing?.qualification) return listingHref({ qualification: [expert.listing.qualification] });
  if (expert?.listing?.q) return listingHref({}, expert.listing.q);
  return LISTING_PATH;
}

export const expertPath = (expert) => SITE_PAGES[expert.id]?.href || `${EXPERTS_PATH}/${expert.slug}`;

const priceOfRow = (row) => {
  const n = Number(row?.individual_session_price || row?.price);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * A hub card's "Starting from": the services-prices key when the role has one
 * (H5, GET /public/services/prices), else the lowest price among the therapists
 * the role page lists. null hides the price.
 */
export function expertPrice(expert, { prices = null, rows = null } = {}) {
  if (expert.priceKey) {
    const n = prices?.[expert.priceKey];
    return typeof n === 'number' && n > 0 ? n : null;
  }
  const nums = (rows || []).map((e) => priceOfRow(e.row ?? e)).filter((n) => n !== null);
  return nums.length ? Math.min(...nums) : null;
}

/* ── Section lists (components/templates/ServicePage) ─────────────────── */

const sec = (kind, props, keep = true) => (keep ? { kind, props } : null);
const compactList = (xs) => xs.filter(Boolean);

const conditionLabels = (() => {
  const out = new Map();
  for (const g of CONDITION_MENU || []) {
    for (const i of [...(g.items || []), ...(g.groups || []).flatMap((s) => s.items || [])]) {
      out.set(i.slug, String(i.label || '').toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())
        .replace(/\b(Ocd|Adhd|Ptsd|Lgbtq)\b/g, (w) => w.toUpperCase()));
    }
  }
  return out;
})();

/** A role's "Concerns they can help with" chips: its condition pages that exist, with the menu's words. */
export function helpsOf(expert) {
  return list(expert.helps).filter((slug) => conditionLabels.has(slug)).map((slug) => ({ label: conditionLabels.get(slug), href: `/${slug}` }));
}

const breadcrumbBase = [{ label: C.home, href: '/' }];

/** The breadcrumb the hero draws: Home › Experts (› the role). */
export function expertBreadcrumb(expert = null) {
  return expert
    ? [...breadcrumbBase, { label: C.hubLabel, href: EXPERTS_PATH }, { label: expert.label }]
    : [...breadcrumbBase, { label: C.hubLabel }];
}

const steps = () => sec('steps', {
  title: C.stepsTitle, subtitle: C.stepsSubtitle, steps: C.steps, visuals: ['shapes', 'faces', 'days', 'still'], tone: 'warm',
});
const why = () => sec('whyPanel', { title: C.whyTitle, subtitle: C.whySubtitle, items: C.why });
const faq = (items) => sec('faq', { title: C.faqTitle, items, more: { label: C.faqMore, href: SITE_PAGES.faq.href } }, items.length > 0);
const cta = () => sec('band', {
  tone: 'dark', title: C.ctaTitle, text: C.ctaText,
  action: { label: C.ctaAction, href: whatsappUrl(), external: true }, actionTone: 'white', actionSize: 'lg',
});

/** The hub's cards, in Figma's order, each with its live "Starting from". */
export function expertCardsOf({ listing = null, prices = null } = {}) {
  return [...EXPERT_ROLES].sort((a, b) => a.hubOrder - b.hubOrder).map((e) => ({
    id: e.id,
    title: e.card.title,
    note: e.card.note,
    text: e.card.text,
    tile: e.card.tile,
    href: expertPath(e),
    action: C.learnMore,
    price: expertPrice(e, { prices, rows: listing ? expertRowsOf(listing, e) : null }),
  }));
}

/** /experts (Figma 10456:8052). `listing` is lib/listingTherapists' read; `prices` lib/homeSections pricesOf. */
export function expertsHubOf({ listing = null, prices = null } = {}) {
  return {
    sections: compactList([
      sec('hero', {
        variant: 'hub',
        breadcrumb: expertBreadcrumb(),
        title: C.hubTitle,
        subtitle: C.hubLead,
        actions: [
          { label: C.book, href: LISTING_PATH, tone: 'dark' },
          { label: C.explore, href: '#experts', tone: 'ghost' },
        ],
        promises: C.promises,
        media: { kind: 'team' },
      }),
      sec('expertCards', {
        title: C.cardsTitle, subtitle: C.cardsSubtitle, priceLabel: C.priceLabel, perSession: C.perSession,
        items: expertCardsOf({ listing, prices }),
      }),
      steps(),
      why(),
      faq(EXPERTS_FAQ),
      cta(),
    ]),
  };
}

/**
 * A role page (the Experts template): the hub's hero with the role's words,
 * what the role does, the concerns it helps with, its therapists (or, when
 * none match, a line and the whole listing), then the hub's steps, reasons,
 * FAQ and band. `listing` null (the read failed) drops the therapists section.
 */
export function expertPageOf(expert, { listing = null, count = EXPERT_THERAPIST_COUNT } = {}) {
  if (!expert) return { sections: [] };
  const rows = listing ? expertRowsOf(listing, expert) : null;
  const href = expertListingHref(expert);
  const helps = helpsOf(expert);
  let therapists = null;
  if (rows?.length) {
    therapists = sec('therapists', {
      title: C.therapistsTitle(expert.plural),
      subtitle: C.therapistsSubtitle,
      therapists: rows.slice(0, count),
      moreHref: href,
      moreLabel: C.therapistsMore(expert.plural),
    });
  } else if (rows) {
    therapists = sec('text', {
      title: C.therapistsTitle(expert.plural),
      blocks: [
        { kind: 'p', text: C.noMatchText(expert.plural) },
        { kind: 'link', label: C.noMatchAction, href: LISTING_PATH, tone: 'dark' },
      ],
    });
  }
  return {
    sections: compactList([
      sec('hero', {
        variant: 'hub',
        breadcrumb: expertBreadcrumb(expert),
        title: expert.h1,
        subtitle: expert.lead,
        actions: [
          { label: C.book, href, tone: 'dark' },
          { label: C.allExperts, href: EXPERTS_PATH, tone: 'ghost' },
        ],
        promises: C.promises,
        media: { kind: 'team' },
      }),
      sec('text', {
        title: C.aboutTitle(expert.singular),
        blocks: [...list(expert.about), C.aboutOnline].map((text) => ({ kind: 'p', text })),
      }),
      sec('conditionChips', {
        title: C.helpsTitle,
        subtitle: C.helpsSubtitle,
        items: helps,
        more: SITE_PAGES.conditions?.live ? { label: C.helpsMore, href: SITE_PAGES.conditions.href } : null,
      }, helps.length > 0),
      therapists,
      steps(),
      why(),
      faq([...list(expert.faq), ...EXPERTS_FAQ]),
      cta(),
    ]),
  };
}

/** BreadcrumbList JSON-LD for the breadcrumb the hero draws (absolute URLs; the last item is the page). */
export function breadcrumbJsonLd(items, pageUrl, site) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.label,
      item: i === items.length - 1 ? pageUrl : `${site}${it.href === '/' ? '' : it.href}`,
    })),
  };
}
