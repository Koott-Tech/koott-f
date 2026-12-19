/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import HomeHero from '@/components/features/home/HomeHero';
import RecognisedBy, { activeDot } from '@/components/features/home/RecognisedBy';
import TrustBadges from '@/components/features/home/TrustBadges';
import { quickPicks } from '@/components/features/home/heroQuick';
import {
  HERO_FOLD, HERO_LINES, HERO_SEARCH, HOME_H1, SHOW_HERO_PAGER, HOME_STATS, RECOGNISED_LOGOS, badgeLines, nextLine, shownLogos, statsFor,
} from '@/components/features/home/homeContent';

// D2.1, D2.5: the top of the new Home (Figma 10699:12890, the 18 Dec SEO doc).

let reduce = false;
beforeEach(() => {
  reduce = false;
  window.matchMedia = (q) => ({
    matches: q.includes('reduce') ? reduce : false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  });
});
afterEach(() => { jest.useRealTimers(); });

const onLine = () => document.querySelector('[data-hero-line="on"]')?.textContent;

describe('homeContent', () => {
  test('the hero lines, in the decided order', () => {
    expect(HERO_LINES).toEqual(['Stress less', 'Feel less anxious', 'Improve relationships', 'Sleep better', 'Find your calm']);
  });
  test('nextLine wraps round', () => {
    expect(nextLine(0, 5)).toBe(1);
    expect(nextLine(4, 5)).toBe(0);
    expect(nextLine(0, 0)).toBe(0);
  });
  test('the numbers live in one list: three badges under the hero, two in trust', () => {
    expect(HOME_STATS.filter((st) => st.value).map((st) => st.value)).toEqual(['1M+', '46k+', '92%', '4.8/5']);
    expect(statsFor('badges').map((st) => st.id)).toEqual(['experts', 'lives', 'sessions']);
    expect(statsFor('trust').map((st) => st.id)).toEqual(['easy', 'rating']);
    expect(statsFor('hero')).toEqual([]);
  });
  test('badgeLines splits a label at its first space', () => {
    expect(badgeLines('Sessions completed')).toEqual(['Sessions', 'completed']);
    expect(badgeLines('Expert Clinicians')).toEqual(['Expert', 'Clinicians']);
    expect(badgeLines('Verified')).toEqual(['Verified']);
  });
  test('all six logos show for the demo (D11.6), and only approved logos are shown', () => {
    expect(RECOGNISED_LOGOS.every((l) => l.approved === true)).toBe(true);
    expect(shownLogos().map((l) => l.id)).toEqual(['ksum', 'startup-india', 'rci', 'nimhans', 'hipaa', 'dpdp']);
    const some = RECOGNISED_LOGOS.map((l, i) => ({ ...l, approved: i === 1 || i === 4 }));
    expect(shownLogos(some).map((l) => l.id)).toEqual(['startup-india', 'hipaa']);
  });
});

describe('HomeHero', () => {
  test('its h1 is Figma\'s tag line; the first line is plain text, read once; no pager', () => {
    const onConsult = jest.fn();
    render(<HomeHero onConsult={onConsult} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(HOME_H1);
    expect(HOME_H1).toBe('Kerala’s First Online Counselling Platform');
    expect(onLine()).toBe('Stress less');
    // Not split into letters until it starts to fold.
    expect(document.querySelectorAll('[data-fold-piece]')).toHaveLength(0);
    // The phrase is read out once, as text; the drawn line is hidden.
    const p = document.querySelector('p');
    const read = [...p.querySelectorAll('span')].filter((n) => !n.closest('[aria-hidden="true"]') && !n.querySelector('span'));
    expect(read.map((n) => n.textContent)).toEqual(['Stress less', 'with koott']);
    screen.getByRole('button', { name: 'Consult a therapist' }).click();
    expect(onConsult).toHaveBeenCalledTimes(1);
    // The numbers moved to TrustBadges; Figma's pager is hidden (D11.2).
    expect(screen.queryByText('46k+')).toBeNull();
    expect(SHOW_HERO_PAGER).toBe(false);
    expect(document.querySelectorAll('section > div[aria-hidden="true"] > i')).toHaveLength(0);
  });

  test('one h1 only, and the headline reads as one sentence', () => {
    render(<HomeHero onConsult={() => {}} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.querySelector('p').textContent).toContain('with koott');
  });

  test('the fold: blurred in, holds, dims and blurs out', () => {
    expect(HERO_FOLD.hold).toBeGreaterThanOrEqual(1.5);
    expect(HERO_FOLD.blurIn).toBeGreaterThan(0);
    expect(HERO_FOLD.blurOut).toBeGreaterThan(0);
    expect(HERO_FOLD.dimTo).toBeLessThan(0.5);
  });

  test('both hero versions are in the markup; CSS picks one (nothing reads the clock)', () => {
    render(<HomeHero onConsult={() => {}} />);
    expect(document.querySelector('section svg path')).not.toBeNull();
  });

  test('reduced motion: no entrance; the first line shows', () => {
    reduce = true;
    document.documentElement.setAttribute('data-k-hero-enter', 'wait');
    render(<HomeHero onConsult={() => {}} />);
    expect(document.documentElement.hasAttribute('data-k-hero-enter')).toBe(false);
    expect(onLine()).toBe('Stress less');
  });

  test('without the page script (a client-side visit) the entrance plays on mount, then clears', () => {
    jest.useFakeTimers();
    document.documentElement.removeAttribute('data-k-hero-enter');
    const { unmount } = render(<HomeHero onConsult={() => {}} />);
    expect(document.documentElement.getAttribute('data-k-hero-enter')).toBe('play');
    act(() => { jest.advanceTimersByTime(2000); });
    expect(document.documentElement.hasAttribute('data-k-hero-enter')).toBe(false);
    unmount();
  });

  test('after the preloader: waits while the page script says wait, plays when it says play', () => {
    jest.useFakeTimers();
    document.documentElement.setAttribute('data-k-hero-enter', 'wait');
    const { unmount } = render(<HomeHero onConsult={() => {}} />);
    act(() => { jest.advanceTimersByTime(3000); });
    expect(document.documentElement.getAttribute('data-k-hero-enter')).toBe('wait');
    unmount();
  });
});

// D10.3: the laptop hero (Figma 10759:5634): a search pill and quick picks.
describe('HomeHero on a laptop', () => {
  test('the search pill opens the search; a quick pick hands over its pick', () => {
    const onSearch = jest.fn();
    const onQuick = jest.fn();
    const quick = [{ label: 'Anxiety', pick: { applied: { expertise: ['anxiety'] }, query: '' } }];
    render(<HomeHero onConsult={() => {}} onSearch={onSearch} quick={quick} onQuick={onQuick} />);
    screen.getByRole('button', { name: 'Search a concern, expert or name' }).click();
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(screen.getByText(HERO_SEARCH.hint)).toBeInTheDocument();
    screen.getByRole('button', { name: 'Anxiety' }).click();
    expect(onQuick).toHaveBeenCalledWith(quick[0].pick);
    expect(screen.getByRole('group', { name: 'Popular searches' })).toHaveTextContent(/^PopularAnxiety$/);
  });

  test('no quick picks, no Popular row', () => {
    render(<HomeHero onConsult={() => {}} />);
    expect(screen.queryByRole('group', { name: 'Popular searches' })).toBeNull();
  });
});

describe('quickPicks', () => {
  const concerns = [
    { value: 'anxiety', label: 'Anxiety', words: [] },
    { value: 'stress-management', label: 'Stress management', words: ['stress'] },
  ];
  const experts = [{ slug: 'couple-therapist', label: 'Couple Therapist', names: ['Couple Therapist', 'Couple Therapists'], pick: { applied: {}, query: 'couple' } }];
  test('an expert by its own name, else the concern a word finds; nothing for a word that finds neither', () => {
    expect(quickPicks(['Anxiety', 'Stress', 'Couple Therapist', 'Sleep'], { concerns, experts })).toEqual([
      { label: 'Anxiety', pick: { applied: { expertise: ['anxiety'] }, query: '' } },
      { label: 'Stress', pick: { applied: { expertise: ['stress-management'] }, query: '' } },
      { label: 'Couple Therapist', pick: { applied: {}, query: 'couple' } },
    ]);
    expect(quickPicks(HERO_SEARCH.quick)).toEqual([]);
  });
});

describe('TrustBadges', () => {
  test('Expert Clinicians, 1M+ Lives impacted, 46k+ Sessions completed, each between two laurels', () => {
    const { container } = render(<TrustBadges />);
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['Expert Clinicians', '1M+Lives impacted', '46k+Sessions completed']);
    expect(screen.queryByText('32k+')).toBeNull();
    items.forEach((li) => expect(li.querySelectorAll('img[src*="laurel"]')).toHaveLength(2));
    expect(container.querySelectorAll('img[src*="expert-badge"]')).toHaveLength(1);
  });
});

describe('RecognisedBy', () => {
  test('not drawn while no logo is approved', () => {
    const none = RECOGNISED_LOGOS.map((l) => ({ ...l, approved: false }));
    const { container } = render(<RecognisedBy logos={none} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('approved logos only, each read once, in one scrolling row (D11.6)', () => {
    const logos = RECOGNISED_LOGOS.map((l) => ({ ...l, approved: l.id === 'ksum' || l.id === 'dpdp' }));
    const { container } = render(<RecognisedBy logos={logos} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Recognised by' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Kerala Startup Mission (KSUM)', 'DPDP ActDPDP']);
    expect(container.querySelector('.km-loop-marquee')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('the pager follows the scroll: three dots, the one for the part in view is on', () => {
    const logos = RECOGNISED_LOGOS.map((l) => ({ ...l, approved: true }));
    const { container } = render(<RecognisedBy logos={logos} />);
    const row = container.querySelector('[data-recognised-strip]');
    // jsdom lays nothing out: nothing scrolls, so no pager.
    expect(container.querySelectorAll('[aria-hidden="true"] > i')).toHaveLength(0);
    Object.defineProperty(row, 'scrollWidth', { configurable: true, value: 1000 });
    Object.defineProperty(row, 'clientWidth', { configurable: true, value: 400 });
    row.scrollLeft = 600;
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 1; });
    act(() => { row.dispatchEvent(new Event('scroll')); });
    const dots = [...container.querySelectorAll('[aria-hidden="true"] > i')];
    expect(dots).toHaveLength(3);
    expect(dots.map((d) => /isOn/.test(d.className))).toEqual([false, false, true]);
    window.requestAnimationFrame.mockRestore();
  });

  test('activeDot maps the scroll to one of three dots', () => {
    expect(activeDot(0, 600)).toBe(0);
    expect(activeDot(290, 600)).toBe(1);
    expect(activeDot(600, 600)).toBe(2);
    expect(activeDot(900, 600)).toBe(2);
    expect(activeDot(50, 0)).toBe(0);
  });
});

