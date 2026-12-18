import { SITE_PAGES } from '@/components/site/sitePages';
import { SERVICE_CARDS, SERVICE_PAGES, findServicePage } from '@/data/services';
import {
  orderedRowsOf, serviceBreadcrumb, serviceCardsOf, serviceListingHref, serviceMatches, servicePageOf,
  servicePath, servicePrice, servicesHubOf, SERVICE_THERAPIST_COUNT,
} from '../services';

const page = (slug) => findServicePage(slug);
const row = (over) => ({ id: over.id || 'x', name: over.name || 'T', qualifications: { roles: [], degrees: [] }, ...over });
const PSY = row({ id: 'psy', name: 'Psy', qualifications: { roles: ['Psychiatrist'] } });
const CHILD = row({ id: 'child', name: 'Child', specialist_category: 'child_specialist' });
const SEX = row({ id: 'sex', name: 'Sex', area_of_expertise: ['sexual-dysfunction'] });
const PARENT = row({ id: 'par', name: 'Parent', specialist_category: 'better_parent' });
const ELDER = row({ id: 'eld', name: 'Elder', expertise: ['Elderly care'] });
const PLAIN = row({ id: 'plain', name: 'Plain', qualifications: { roles: ['Consultant Psychologist'] } });
const ALL = [PSY, CHILD, SEX, PARENT, ELDER, PLAIN];

const sectionOf = (p, kind) => p.sections.find((s) => s.kind === kind);
const names = (sec) => sec.props.therapists.map((t) => t.row.name);

describe('serviceMatches (D6.4b): the expert rules, Individual Therapy = everyone but psychiatrists', () => {
  test.each([
    ['psychiatry-care', 'Psy'],
    ['child-and-teen-care', 'Child'],
    ['sexual-care', 'Sex'],
    ['parenting-support', 'Parent'],
    ['elderly-care', 'Elder'],
  ])('%s lists only its own', (slug, name) => {
    expect(ALL.filter((r) => serviceMatches(r, page(slug))).map((r) => r.name)).toEqual([name]);
  });

  test('individual therapy: every therapist who is not a psychiatrist', () => {
    expect(ALL.filter((r) => serviceMatches(r, page('individual-therapy'))).map((r) => r.name))
      .toEqual(['Child', 'Sex', 'Parent', 'Elder', 'Plain']);
  });

  test('no row or no service never matches', () => {
    expect(serviceMatches(null, page('psychiatry-care'))).toBe(false);
    expect(serviceMatches(PSY, null)).toBe(false);
  });
});

describe('orderedRowsOf: booking order, the free-assessment account left out', () => {
  test('rows follow the order list, with nextAt and slotsOnDay', () => {
    const out = orderedRowsOf({ list: [PLAIN, PSY], order: [{ id: 'psy', nextAvailableAt: 'a', slotsOnDay: 2 }, { id: 'plain' }] });
    expect(out.map((e) => e.row.id)).toEqual(['psy', 'plain']);
    expect(out[0]).toMatchObject({ nextAt: 'a', slotsOnDay: 2 });
  });
  test('null when the listing was not read', () => {
    expect(orderedRowsOf({ list: null })).toBeNull();
    expect(orderedRowsOf()).toBeNull();
  });
});

describe('the price wiring (H5): GET /public/services/prices only', () => {
  test('a positive number under the card\'s key, else null', () => {
    expect(servicePrice({ priceKey: 'couple' }, { couple: 1699 })).toBe(1699);
    expect(servicePrice({ priceKey: 'couple' }, { couple: null })).toBeNull();
    expect(servicePrice({ priceKey: 'couple' }, { couple: 0 })).toBeNull();
    expect(servicePrice({ priceKey: 'couple' }, null)).toBeNull();
  });

  test('every hub card reads its own key; null hides the price', () => {
    const prices = { individual: 1299, couple: 1699, psychiatry: 2699, child: null, sexual: 1699, parenting: 1299, elderly: 1299, assessment: null };
    const cards = serviceCardsOf({ prices });
    expect(cards.map((c) => c.price)).toEqual(SERVICE_CARDS.map((c) => prices[c.priceKey]));
    expect(cards.find((c) => c.id === 'childTeenCare').price).toBeNull();
  });
});

describe('the hub cards', () => {
  test('Figma\'s seven services then Assessments; each opens its live page, the button books it', () => {
    const cards = serviceCardsOf();
    expect(cards.map((c) => c.id)).toEqual([
      'individualTherapy', 'coupleTherapy', 'sexualCare', 'psychiatryCare', 'childTeenCare', 'parentingSupport', 'elderlyCare', 'assessments',
    ]);
    const by = Object.fromEntries(cards.map((c) => [c.id, c]));
    expect(by.coupleTherapy.href).toBe('/online-couples-therapy');
    expect(by.assessments.href).toBe('/assessments');
    expect(by.assessments.actionHref).toBe('/assessments');
    expect(by.individualTherapy.href).toBe('/services/individual-therapy');
    expect(by.individualTherapy.actionHref).toBe('/book-malayali-psychologists');
    expect(by.psychiatryCare.actionHref).toBe('/book-malayali-psychologists?qualification=role-psychiatrist');
    expect(by.coupleTherapy.session).toBe('1 hour 20 minutes');
    expect(by.individualTherapy.session).toBe('50 minutes');
    expect(by.assessments.session).toBeNull();
  });

  test('a page that is not live: the card\'s name opens the listing instead', () => {
    const pages = { ...SITE_PAGES, sexualCare: { ...SITE_PAGES.sexualCare, live: false } };
    const card = serviceCardsOf({ pages }).find((c) => c.id === 'sexualCare');
    expect(card.href).toBe(card.actionHref);
  });

  test('the hub: hero, cards, steps, countries, why, FAQ, band', () => {
    expect(servicesHubOf().sections.map((s) => s.kind)).toEqual(['hero', 'serviceCards', 'steps', 'countries', 'whyPanel', 'faq', 'band']);
  });
});

describe('the six service pages', () => {
  test('each is live at /services/<slug> in SITE_PAGES', () => {
    expect(SERVICE_PAGES.map((s) => s.slug)).toEqual([
      'individual-therapy', 'psychiatry-care', 'child-and-teen-care', 'sexual-care', 'parenting-support', 'elderly-care',
    ]);
    SERVICE_PAGES.forEach((s) => {
      expect(SITE_PAGES[s.id]).toEqual({ href: `/services/${s.slug}`, live: true });
      expect(servicePath(s)).toBe(`/services/${s.slug}`);
    });
  });

  test('every page has its words: h1, lead, four tiles, five checks, SEO, a FAQ', () => {
    SERVICE_PAGES.forEach((s) => {
      expect(s.h1 && s.lead && s.what && s.whoLead).toBeTruthy();
      expect(s.tiles).toHaveLength(4);
      expect(s.who).toHaveLength(5);
      expect(s.seo.title).toMatch(/\| Koott$/);
      expect(s.seo.description.length).toBeLessThanOrEqual(160);
      expect(s.faq.length).toBeGreaterThan(0);
      s.faq.forEach((f) => expect(f.a).toBeTruthy());
    });
  });

  test('the section list follows the template', () => {
    const p = servicePageOf(page('psychiatry-care'), { listing: { list: ALL, order: null } });
    expect(p.sections.map((s) => s.kind)).toEqual(['hero', 'serviceTiles', 'checkCard', 'conditionChips', 'therapists', 'steps', 'whyPanel', 'faq', 'band']);
    expect(sectionOf(p, 'hero').props.breadcrumb.map((b) => b.label)).toEqual(['Home', 'Services', 'Psychiatry Care']);
    expect(sectionOf(p, 'steps').props.steps[0].body).toBe('Select Psychiatry Care.');
  });

  test('matched therapists, at most three, "See all" to the filtered listing', () => {
    const many = Array.from({ length: 5 }, (_, i) => row({ id: `p${i}`, name: `P${i}`, qualifications: { roles: ['Psychiatrist'] } }));
    const t = sectionOf(servicePageOf(page('psychiatry-care'), { listing: { list: [PLAIN, ...many], order: null } }), 'therapists');
    expect(t.props.therapists).toHaveLength(SERVICE_THERAPIST_COUNT);
    expect(names(t)).toEqual(['P0', 'P1', 'P2']);
    expect(t.props.moreHref).toBe(serviceListingHref(page('psychiatry-care')));
  });

  test('nobody matches: the first of the whole listing, never an empty grid', () => {
    const t = sectionOf(servicePageOf(page('elderly-care'), { listing: { list: [PLAIN, PSY], order: null } }), 'therapists');
    expect(names(t)).toEqual(['Plain', 'Psy']);
    expect(t.props.moreHref).toBe('/book-malayali-psychologists');
    expect(t.props.subtitle).toMatch(/Every therapist on Koott/);
  });

  test('the listing not read: no therapists section', () => {
    expect(sectionOf(servicePageOf(page('elderly-care'), { listing: null }), 'therapists')).toBeUndefined();
  });

  test('breadcrumb of the hub', () => {
    expect(serviceBreadcrumb()).toEqual([{ label: 'Home', href: '/' }, { label: 'Services' }]);
  });
});
