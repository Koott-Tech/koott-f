import { EXPERT_ROLES, EXPERTS_FAQ, findExpertRole } from '@/data/experts';
import { SITE_PAGES } from '@/components/site/sitePages';
import { SERVICE_PAGE_SLUGS } from '@/data/servicePageSlugs';
import {
  breadcrumbJsonLd, expertBreadcrumb, expertCardsOf, expertListingHref, expertMatches, expertPageOf,
  expertPrice, expertRowsOf, expertsHubOf, helpsOf, EXPERT_THERAPIST_COUNT,
} from '../experts';

const role = (slug) => findExpertRole(slug);
const row = (over) => ({ id: over.id || 'x', name: 'T', qualifications: { roles: [], degrees: [] }, ...over });

describe('expertMatches: the five roles koott-b names', () => {
  test('qualifications.roles, any case and spacing', () => {
    expect(expertMatches(row({ qualifications: { roles: ['Consultant Psychologist'] } }), role('consultant-psychologist'))).toBe(true);
    expect(expertMatches(row({ qualifications: { roles: ['couples  therapist'] } }), role('couple-therapist'))).toBe(true);
    expect(expertMatches(row({ qualifications: { roles: ['Psychiatrist'] } }), role('psychiatrists'))).toBe(true);
    expect(expertMatches(row({ qualifications: { roles: ['Child Psychologist'] } }), role('child-psychologists'))).toBe(true);
  });

  test('or specialist_category', () => {
    expect(expertMatches(row({ specialist_category: 'clinical-psychologist' }), role('clinical-psychologist'))).toBe(true);
    expect(expertMatches(row({ specialist_category: 'child_specialist' }), role('child-psychologists'))).toBe(true);
    expect(expertMatches(row({ specialist_category: 'psychiatrist' }), role('psychiatrists'))).toBe(true);
  });

  test('another role, no role, or no row does not match', () => {
    expect(expertMatches(row({ qualifications: { roles: ['Clinical Psychologist'] } }), role('consultant-psychologist'))).toBe(false);
    expect(expertMatches(row({ qualifications: null, specialist_category: null }), role('psychiatrists'))).toBe(false);
    expect(expertMatches(null, role('psychiatrists'))).toBe(false);
    // A designation alone is not a role (the listing's Expertise filter reads roles too).
    expect(expertMatches(row({ designation: 'Psychiatrist' }), role('psychiatrists'))).toBe(false);
  });
});

describe('expertMatches: the three topics (koott-b serviceFromPrices TOPICS)', () => {
  test('sexual: the condition value or a concern naming sexual / intimacy', () => {
    const e = role('sex-and-intimacy-specialist');
    expect(expertMatches(row({ area_of_expertise: ['sexual-dysfunction'] }), e)).toBe(true);
    expect(expertMatches(row({ area_of_expertise: ['Intimacy issues'] }), e)).toBe(true);
    expect(expertMatches(row({ expertise: ['female-sexual-concerns'] }), e)).toBe(true);
    expect(expertMatches(row({ area_of_expertise: ['anxiety'] }), e)).toBe(false);
  });

  test('parenting: better_parent, the condition value, or a concern naming parent…', () => {
    const e = role('parenting-specialists');
    expect(expertMatches(row({ specialist_category: 'better_parent' }), e)).toBe(true);
    expect(expertMatches(row({ area_of_expertise: ['parenting'] }), e)).toBe(true);
    expect(expertMatches(row({ area_of_expertise: ['Parental guidance'] }), e)).toBe(true);
    expect(expertMatches(row({ specialist_category: 'child_specialist' }), e)).toBe(false);
  });

  test('elderly: geriatric, elder…, old age, ageing', () => {
    const e = role('geriatric-specialist');
    expect(expertMatches(row({ area_of_expertise: ['geriatric'] }), e)).toBe(true);
    expect(expertMatches(row({ area_of_expertise: ['Elderly care'] }), e)).toBe(true);
    expect(expertMatches(row({ expertise: ['old age concerns'] }), e)).toBe(true);
    expect(expertMatches(row({ area_of_expertise: ['grief'] }), e)).toBe(false);
  });
});

describe('expertRowsOf', () => {
  test('booking order, the free-assessment account left out; null when the read failed', () => {
    const list = [
      row({ id: 'a', qualifications: { roles: ['Psychiatrist'] } }),
      row({ id: 'b', qualifications: { roles: ['Psychiatrist'] }, email: 'assessment.koott@gmail.com' }),
      row({ id: 'c', qualifications: { roles: ['Psychiatrist'] } }),
      row({ id: 'd' }),
    ];
    const order = [{ id: 'c', nextAvailableAt: '2026-12-19T10:00:00Z' }, { id: 'a' }];
    const out = expertRowsOf({ list, order }, role('psychiatrists'));
    expect(out.map((e) => e.row.id)).toEqual(['c', 'a']);
    expect(out[0].nextAt).toBe('2026-12-19T10:00:00Z');
    expect(expertRowsOf({ list: null }, role('psychiatrists'))).toBeNull();
  });
});

describe('the listing link', () => {
  test('a koott-b role is the Expertise filter (D5.1)', () => {
    expect(expertListingHref(role('consultant-psychologist'))).toBe('/book-malayali-psychologists?qualification=role-consultant-psychologist');
    expect(expertListingHref(role('couple-therapist'))).toBe('/book-malayali-psychologists?qualification=role-couples-therapist');
    expect(expertListingHref(role('psychiatrists'))).toBe('/book-malayali-psychologists?qualification=role-psychiatrist');
    expect(expertListingHref(role('child-psychologists'))).toBe('/book-malayali-psychologists?qualification=role-child-psychologist');
  });

  test('a topic is the search word', () => {
    expect(expertListingHref(role('sex-and-intimacy-specialist'))).toBe('/book-malayali-psychologists?q=sexual');
    expect(expertListingHref(role('parenting-specialists'))).toBe('/book-malayali-psychologists?q=parent');
    expect(expertListingHref(role('geriatric-specialist'))).toBe('/book-malayali-psychologists?q=geriatric');
  });
});

describe('expertPrice', () => {
  test('the services-prices key when the role has one, else the lowest listed price', () => {
    expect(expertPrice(role('psychiatrists'), { prices: { psychiatry: 999 } })).toBe(999);
    expect(expertPrice(role('psychiatrists'), { prices: { psychiatry: null } })).toBeNull();
    expect(expertPrice(role('psychiatrists'), { prices: null })).toBeNull();
    const rows = [{ row: { individual_session_price: 1499 } }, { row: { price: 1299 } }, { row: { price: 0 } }];
    expect(expertPrice(role('consultant-psychologist'), { rows })).toBe(1299);
    expect(expertPrice(role('consultant-psychologist'), { rows: [] })).toBeNull();
  });
});

describe('the page data', () => {
  test('eight roles, one per footer link, each at the address SITE_PAGES reserves and live', () => {
    expect(EXPERT_ROLES).toHaveLength(8);
    for (const e of EXPERT_ROLES) {
      expect(SITE_PAGES[e.id]).toEqual({ href: `/experts/${e.slug}`, live: true });
      expect(e.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(e.seo.title.length).toBeLessThanOrEqual(60);
      expect(e.seo.description.length).toBeLessThanOrEqual(160);
      expect(e.h1).toBeTruthy();
    }
    expect(new Set(EXPERT_ROLES.map((e) => e.hubOrder))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7]));
  });

  test('every "helps with" chip is a live condition page', () => {
    for (const e of EXPERT_ROLES) {
      const chips = helpsOf(e);
      expect(chips.length).toBe(e.helps.length);
      for (const c of chips) expect(SERVICE_PAGE_SLUGS).toContain(c.href.slice(1));
    }
  });

  test('every FAQ has an answer', () => {
    for (const f of [...EXPERTS_FAQ, ...EXPERT_ROLES.flatMap((e) => e.faq)]) {
      expect(f.q).toBeTruthy();
      expect(f.a).toBeTruthy();
    }
  });
});

describe('expertPageOf', () => {
  const kinds = (p) => p.sections.map((s) => s.kind);
  const psychiatrist = (id) => row({ id, qualifications: { roles: ['Psychiatrist'] } });

  test('the template: one h1 (the hero), the therapists with "See all" to the filtered listing', () => {
    const list = Array.from({ length: 9 }, (_, i) => psychiatrist(`p${i}`));
    const p = expertPageOf(role('psychiatrists'), { listing: { list, order: null } });
    expect(kinds(p)).toEqual(['hero', 'text', 'conditionChips', 'therapists', 'steps', 'whyPanel', 'faq', 'band']);
    expect(kinds(p).filter((k) => k === 'hero')).toHaveLength(1);
    const hero = p.sections[0].props;
    expect(hero.title).toBe('Online Psychiatrists in Malayalam');
    expect(hero.breadcrumb.map((b) => b.label)).toEqual(['Home', 'Experts', 'Psychiatrists']);
    const t = p.sections.find((s) => s.kind === 'therapists').props;
    expect(t.therapists).toHaveLength(EXPERT_THERAPIST_COUNT);
    expect(t.moreHref).toBe('/book-malayali-psychologists?qualification=role-psychiatrist');
  });

  test('no therapist matches: a line and the whole listing, never an empty grid', () => {
    const p = expertPageOf(role('geriatric-specialist'), { listing: { list: [row({ id: 'z', area_of_expertise: ['anxiety'] })] } });
    expect(kinds(p)).not.toContain('therapists');
    const text = p.sections.find((s) => s.kind === 'text' && s.props.title === 'Our Geriatric (Elderly) Specialists');
    expect(text.props.blocks.find((b) => b.kind === 'link')).toMatchObject({ href: '/book-malayali-psychologists' });
  });

  test('the listing read failed: the therapists section is left out', () => {
    const p = expertPageOf(role('psychiatrists'), { listing: null });
    expect(kinds(p)).not.toContain('therapists');
    expect(p.sections.some((s) => /^Our /.test(s.props.title || ''))).toBe(false);
  });
});

describe('the hub', () => {
  test('eight cards in Figma\'s order, each to its page, the price only when known', () => {
    const cards = expertCardsOf({ prices: { couple: 1699, psychiatry: null } });
    expect(cards.map((c) => c.title)).toEqual([
      'Consultant Psychologist', 'Clinical Psychologist', 'Psychiatrist', 'Couple Therapist',
      'Child Psychologist', 'Parenting Support', 'Elderly Care', 'Sexual & Intimacy Support',
    ]);
    expect(cards.find((c) => c.title === 'Couple Therapist')).toMatchObject({ href: '/experts/couple-therapist', price: 1699 });
    expect(cards.find((c) => c.title === 'Psychiatrist').price).toBeNull();
  });

  test('sections and breadcrumb JSON-LD', () => {
    expect(expertsHubOf().sections.map((s) => s.kind)).toEqual(['hero', 'expertCards', 'steps', 'whyPanel', 'faq', 'band']);
    const ld = breadcrumbJsonLd(expertBreadcrumb(role('psychiatrists')), 'https://www.koott.in/experts/psychiatrists', 'https://www.koott.in');
    expect(ld.itemListElement.map((i) => i.item)).toEqual([
      'https://www.koott.in', 'https://www.koott.in/experts', 'https://www.koott.in/experts/psychiatrists',
    ]);
  });
});
