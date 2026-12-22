/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { findConditionPage } from '@/data/conditions';
import { KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { LOCATION_LAYOUTS } from '@/data/locationLayouts';
import { locationPageOf, servicePageOf, simplePageOf } from '@/lib/servicePage/adapters';
import { ServicePage, SECTION_KINDS } from '..';

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  Element.prototype.scrollTo = function scrollTo() {};
});

const THERAPISTS = [{ row: { id: 't1', first_name: 'Meera', last_name: 'Nair', name: 'Meera Nair', designation: 'Clinical Psychologist', price: 1499 }, nextAt: null, slotsOnDay: null }];

// Story 7.1: the one template for the condition, city and other ported pages.
describe('ServicePage', () => {
  test('the anxiety page: dec12 root, one h1, the sections in order, therapists with Book', () => {
    const row = findConditionPage('anxiety-treatment');
    const page = servicePageOf(row, { therapists: THERAPISTS, posts: [{ title: 'Post', href: '/blog/p', image: null }] });
    const { container } = render(<ServicePage sections={page.sections} />);
    expect(container.firstChild).toHaveAttribute('data-k-skin', 'dec12');
    expect(container.firstChild.tagName).toBe('DIV');
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([row.content.hero.title]);
    expect([...container.querySelectorAll('[data-section]')].map((n) => n.dataset.section)).toEqual(page.sections.map((s) => s.kind));
    expect(screen.getByText('Meera Nair')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book now' })).toHaveAttribute('href', expect.stringMatching(/^\/book\//));
    expect(screen.getByRole('link', { name: 'View Therapist' })).toHaveAttribute('href', '/book-malayali-psychologists?concern=anxiety');
    expect(screen.getAllByRole('checkbox').length).toBe(row.content.symptoms.items.length);
  });

  test('Kochi and Dubai: one h1 (the page title), the city photo, the WhatsApp band', () => {
    for (const slug of ['best-psychologist-in-kochi', 'malayalam-online-counselling-in-dubai']) {
      const stat = KOOTT_STATIC_PAGES[slug];
      const { unmount, container } = render(<ServicePage sections={locationPageOf(stat, LOCATION_LAYOUTS[slug], { therapists: THERAPISTS }).sections} />);
      expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([stat.title]);
      expect(container.querySelector(`img[src="/design/service/${slug.includes('kochi') ? 'kochi' : 'dubai'}.webp"]`)).not.toBeNull();
      expect(screen.getByRole('link', { name: 'Chat' })).toHaveAttribute('href', 'https://wa.me/918606040400');
      unmount();
    }
  });

  test('every other ported page renders with one h1', () => {
    for (const stat of Object.values(KOOTT_STATIC_PAGES)) {
      if (LOCATION_LAYOUTS[stat.slug]) continue;
      const { unmount } = render(<ServicePage sections={simplePageOf(stat).sections} />);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      unmount();
    }
  });

  test('a text section takes the id a button on the page scrolls to, and may hold a round picture (story 8.2)', () => {
    const { container } = render(<ServicePage sections={[{ kind: 'text', props: { id: 'pricing', title: 'Pricing', blocks: [{ kind: 'picture', src: '/made-up.webp', alt: 'Made up' }] } }]} />);
    expect(container.querySelector('section#pricing')).toHaveTextContent('Pricing');
    expect(screen.getByRole('img', { name: 'Made up' })).toHaveAttribute('src', '/made-up.webp');
  });

  test('an unknown kind is skipped', () => {
    const { container } = render(<ServicePage sections={[{ kind: 'nope', props: {} }]} />);
    expect(container.firstChild).toBeEmptyDOMElement();
    expect(SECTION_KINDS).toContain('hero');
  });
});
