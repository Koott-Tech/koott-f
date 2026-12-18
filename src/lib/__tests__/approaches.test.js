import { SITE_PAGES } from '@/components/site/sitePages';
import { APPROACHES, findApproach } from '@/data/approaches';
import {
  approachBreadcrumb, approachListingHref, approachMatches, approachPageOf, approachPath,
} from '../approaches';

const a = (slug) => findApproach(slug);
const row = (id, methods) => ({ id, name: id, qualifications: { roles: [] }, therapy_methods: methods });

describe('approachMatches (D6.4b): the listing\'s Approaches values (therapy_methods)', () => {
  test('a vocabulary value, any case', () => {
    expect(approachMatches(row('x', ['CBT']), a('evidence-based-psychotherapy'))).toBe(true);
    expect(approachMatches(row('x', ['emdr']), a('trauma-informed-care'))).toBe(true);
    expect(approachMatches(row('x', ['person-centred']), a('psychodynamic-and-integrative'))).toBe(true);
    expect(approachMatches(row('x', ['mindfulness']), a('mindfulness-and-body-based'))).toBe(true);
    expect(approachMatches(row('x', ['play-therapy']), a('creative-and-expressive'))).toBe(true);
  });

  test('words outside the vocabulary that name it', () => {
    expect(approachMatches(row('x', ['Art therapy']), a('creative-and-expressive'))).toBe(true);
    expect(approachMatches(row('x', ['Somatic work']), a('mindfulness-and-body-based'))).toBe(true);
  });

  test('another approach, none, or no row', () => {
    expect(approachMatches(row('x', ['cbt']), a('trauma-informed-care'))).toBe(false);
    expect(approachMatches(row('x', []), a('trauma-informed-care'))).toBe(false);
    expect(approachMatches({ id: 'y' }, a('trauma-informed-care'))).toBe(false);
    expect(approachMatches(null, a('trauma-informed-care'))).toBe(false);
  });
});

describe('the five pages', () => {
  test('each is live at /treatment-approaches/<slug>', () => {
    expect(APPROACHES.map((x) => x.slug)).toEqual([
      'evidence-based-psychotherapy', 'trauma-informed-care', 'psychodynamic-and-integrative', 'mindfulness-and-body-based', 'creative-and-expressive',
    ]);
    APPROACHES.forEach((x) => {
      expect(SITE_PAGES[x.id]).toEqual({ href: `/treatment-approaches/${x.slug}`, live: true });
      expect(approachPath(x)).toBe(`/treatment-approaches/${x.slug}`);
      expect(x.tiles).toHaveLength(4);
      expect(x.who).toHaveLength(5);
      expect(x.seo.title).toMatch(/\| Koott$/);
      expect(x.seo.description.length).toBeLessThanOrEqual(160);
    });
  });

  test('"See all" ticks the approach\'s methods in the listing\'s Approaches pane', () => {
    expect(approachListingHref(a('trauma-informed-care'))).toBe('/book-malayali-psychologists?approach=emdr');
    expect(approachListingHref(a('creative-and-expressive'))).toBe('/book-malayali-psychologists?approach=play-therapy&approach=narrative');
  });

  test('a page lists the therapists who use it, and books through the filtered listing', () => {
    const p = approachPageOf(a('trauma-informed-care'), { listing: { list: [row('cbt', ['cbt']), row('emdr', ['emdr'])], order: null } });
    expect(p.sections.map((s) => s.kind)).toEqual(['hero', 'serviceTiles', 'checkCard', 'conditionChips', 'therapists', 'steps', 'whyPanel', 'faq', 'band']);
    const t = p.sections.find((s) => s.kind === 'therapists');
    expect(t.props.therapists.map((e) => e.row.id)).toEqual(['emdr']);
    expect(t.props.moreHref).toBe('/book-malayali-psychologists?approach=emdr');
    expect(p.sections[0].props.actions[0].href).toBe('/book-malayali-psychologists?approach=emdr');
    expect(p.sections[0].props.breadcrumb).toEqual(approachBreadcrumb(a('trauma-informed-care')));
  });

  test('nobody uses it (today\'s data): the whole listing, the plain listing link, never an empty grid', () => {
    const p = approachPageOf(a('trauma-informed-care'), { listing: { list: [row('one', []), row('two', null)], order: null } });
    const t = p.sections.find((s) => s.kind === 'therapists');
    expect(t.props.therapists.map((e) => e.row.id)).toEqual(['one', 'two']);
    expect(t.props.moreHref).toBe('/book-malayali-psychologists');
    expect(p.sections[0].props.actions[0].href).toBe('/book-malayali-psychologists');
  });
});
