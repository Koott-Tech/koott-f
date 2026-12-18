/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AdvisorCarousel } from '../AdvisorCarousel';
import { BigStat, splitStat } from '../BigStat';
import { CompanyCard } from '../CompanyCard';
import { FloatAccent } from '../FloatAccent';
import { FounderNote } from '../FounderNote';
import { JoinCard } from '../JoinCard';
import { MarqueeGallery } from '../MarqueeGallery';
import { NameBand } from '../NameBand';
import { PaperCard } from '../PaperCard';
import { ShapeCardGrid } from '../ShapeCardGrid';
import { StoryCarousel } from '../StoryCarousel';
import { TeamList } from '../TeamList';
import { AboutPage } from '@/components/features/about';
import { ABOUT_H1, ABOUT_V3 } from '@/data/aboutV3';

// Story 6.1: About v3's parts, props only.
describe('About v3 page', () => {
  test('one h1 (live’s mission title), the sections in Figma’s order, no invented reviews', () => {
    const { container } = render(<AboutPage />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent(ABOUT_H1);
    // Text content plus the wordmarks' alt (the accessible names).
    const h2s = screen.getAllByRole('heading', { level: 2 })
      .map((h) => [...h.childNodes].map((n) => (n.nodeName === 'IMG' ? `${n.alt} ` : n.textContent)).join('').replace(/\s+/g, ' ').trim());
    expect(h2s).toEqual([
      'Life at Koott', 'koott means company', 'Expert advisory board', 'The people behind Koott', 'Backed by research',
      'In 2019, a few Malayali psychologists asked one question. What if help spoke your language?', 'Note from founder',
      'What you can count on', 'Work with us',
    ]);
    expect(container.querySelector('[data-k-skin="dec12"]')).not.toBeNull();
    expect(container.textContent).not.toMatch(/testimonial|★/i);
  });

  test('the company card: Koott Care Pvt Ltd, the support email and number, directions in a new tab', () => {
    render(<CompanyCard {...ABOUT_V3.company} />);
    const card = screen.getByRole('region', { name: 'Koott Care Pvt Ltd' });
    expect(within(card).getByRole('link', { name: 'care@koott.in' })).toHaveAttribute('href', 'mailto:care@koott.in');
    expect(within(card).getByRole('link', { name: '+91 86060 40400' })).toHaveAttribute('href', 'tel:+918606040400');
    const map = within(card).getByRole('link', { name: 'Get Directions' });
    expect(map).toHaveAttribute('target', '_blank');
    expect(map).toHaveAttribute('rel', 'noopener noreferrer');
    expect(map.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\//);
  });
});

describe('MarqueeGallery', () => {
  test('a named, focusable region; copies after the first hidden; pictures are decoration', () => {
    const { container } = render(<MarqueeGallery {...ABOUT_V3.gallery} />);
    const region = screen.getByRole('region', { name: 'Photos from Koott' });
    expect(region).toHaveAttribute('tabindex', '0');
    const tracks = container.querySelectorAll('.km-loop-marquee');
    expect(tracks).toHaveLength(2);
    for (const t of tracks) {
      const sets = [...t.children];
      expect(sets[0]).not.toHaveAttribute('aria-hidden');
      expect(sets.slice(1).every((s) => s.getAttribute('aria-hidden') === 'true')).toBe(true);
    }
    expect([...container.querySelectorAll('img')].every((i) => i.getAttribute('alt') === '')).toBe(true);
  });

  test('draws nothing without rows', () => {
    const { container } = render(<MarqueeGallery label="x" rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('BigStat', () => {
  test('the final value in the first render, read once with its label', () => {
    const { container } = render(<BigStat value="32K" label="Session hours completed with care" />);
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent('32K');
    expect(screen.getByText('Session hours completed with care').closest('p')).toHaveTextContent('32K Session hours completed with care');
  });

  test('splitStat keeps the words around the number', () => {
    expect(splitStat('45+')).toEqual({ lead: '', n: 45, tail: '+', comma: false });
    expect(splitStat('32,000+')).toEqual({ lead: '', n: 32000, tail: '+', comma: true });
    expect(splitStat('many')).toBeNull();
  });
});

describe('AdvisorCarousel', () => {
  test('cards with name, role and chips; Show more opens the bio; arrows named', () => {
    render(<AdvisorCarousel title={ABOUT_V3.advisors.title} people={ABOUT_V3.advisors.people} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Expert advisory board' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(ABOUT_V3.advisors.people.length);
    const more = screen.getAllByRole('button', { name: 'Show more' })[0];
    const bio = document.getElementById(more.getAttribute('aria-controls'));
    expect(bio).not.toBeVisible();
    fireEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(bio).toBeVisible();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });
});

describe('StoryCarousel', () => {
  test('the headline, the slides as a named list, the pager count', () => {
    render(<StoryCarousel {...ABOUT_V3.story} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('What if help spoke your language?');
    expect(within(screen.getByRole('list', { name: 'Our story' })).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });
});

describe('PaperCard', () => {
  test('with no paper address the actions are inactive buttons, not links', () => {
    render(<PaperCard {...ABOUT_V3.research} />);
    expect(screen.getByRole('button', { name: 'Read the paper' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Download the paper' })).toBeDisabled();
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('with an address both open it in a new tab', () => {
    render(<PaperCard {...ABOUT_V3.research} url="https://example.org/paper" />);
    for (const name of ['Read the paper', 'Download the paper']) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', 'https://example.org/paper');
    }
  });
});

describe('the smaller About parts', () => {
  test('NameBand: the wordmarks are named pictures inside the heading', () => {
    render(<NameBand {...ABOUT_V3.name} />);
    const h2 = screen.getByRole('heading', { level: 2 });
    expect(within(h2).getByRole('img', { name: 'koott' })).toBeInTheDocument();
  });

  test('FounderNote: the letter’s alt is its full text', () => {
    render(<FounderNote {...ABOUT_V3.founder} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Note from founder' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Dear friend, Koott didn’t begin/ })).toBeInTheDocument();
  });

  test('TeamList, JoinCard and the floating ShapeCardGrid', () => {
    const { container } = render(
      <>
        <TeamList {...ABOUT_V3.leadership} />
        <JoinCard {...ABOUT_V3.join} />
        <ShapeCardGrid title="What you can count on" items={ABOUT_V3.countOn.items} float />
      </>,
    );
    expect(screen.getByText('Faisal Vysam Purath')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('link', { name: 'See open roles' })).toHaveAttribute('href', '/jobs');
    expect(container.querySelectorAll('[class*="turn"]').length).toBe(1);
  });

  test('FloatAccent staggers neighbours and adds no role', () => {
    const { container } = render(<><FloatAccent index={0}>a</FloatAccent><FloatAccent index={1}>b</FloatAccent></>);
    const [a, b] = container.children;
    expect(a.style.animationDelay).not.toBe(b.style.animationDelay);
    expect(a).not.toHaveAttribute('role');
  });
});
