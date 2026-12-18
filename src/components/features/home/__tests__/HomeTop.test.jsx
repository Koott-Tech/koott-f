/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import HomeHero from '@/components/features/home/HomeHero';
import RecognisedBy from '@/components/features/home/RecognisedBy';
import {
  HERO_LINES, HERO_LINE_MS, HOME_H1, HOME_STATS, RECOGNISED_LOGOS, nextLine, shownLogos, statsFor,
} from '@/components/features/home/homeContent';

// D2.1: the top of the new Home (Figma 10639:9591, the 18 Dec SEO doc).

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
  test('the four numbers live in one list, two in the hero and two in trust', () => {
    expect(HOME_STATS.map((st) => st.value)).toEqual(['1 Million+', '46k+', '92%', '4.8/5']);
    expect(statsFor('hero').map((st) => st.id)).toEqual(['lives', 'sessions']);
    expect(statsFor('trust').map((st) => st.id)).toEqual(['easy', 'rating']);
  });
  test('no logo is approved yet, and only approved logos are shown', () => {
    expect(RECOGNISED_LOGOS.every((l) => l.approved === false)).toBe(true);
    expect(shownLogos()).toEqual([]);
    const some = RECOGNISED_LOGOS.map((l, i) => ({ ...l, approved: i === 1 || i === 4 }));
    expect(shownLogos(some).map((l) => l.id)).toEqual(['startup-india', 'hipaa']);
  });
});

describe('HomeHero', () => {
  test('its h1 is the SEO doc line; the first line shows and turns every 3 s', () => {
    jest.useFakeTimers();
    const onConsult = jest.fn();
    render(<HomeHero onConsult={onConsult} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(HOME_H1);
    expect(HOME_H1).toBe('Kerala’s First Online Counselling Platform in Malayalam');
    expect(onLine()).toBe('Stress less');
    act(() => { jest.advanceTimersByTime(HERO_LINE_MS); });
    expect(onLine()).toBe('Feel less anxious');
    act(() => { jest.advanceTimersByTime(HERO_LINE_MS * 4); });
    expect(onLine()).toBe('Stress less');
    // Only the line on show is read out.
    expect(document.querySelectorAll('[aria-hidden="true"][style]')).toHaveLength(HERO_LINES.length - 1);
    screen.getByRole('button', { name: 'Consult a therapist' }).click();
    expect(onConsult).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1 Million+')).toBeInTheDocument();
    expect(screen.getByText('46k+')).toBeInTheDocument();
  });

  test('reduced motion: the first line stays', () => {
    jest.useFakeTimers();
    reduce = true;
    render(<HomeHero onConsult={() => {}} />);
    act(() => { jest.advanceTimersByTime(HERO_LINE_MS * 3); });
    expect(onLine()).toBe('Stress less');
  });
});

describe('RecognisedBy', () => {
  test('not drawn while no logo is approved', () => {
    const { container } = render(<RecognisedBy />);
    expect(container).toBeEmptyDOMElement();
  });

  test('approved logos only, each read once, with a Pause button', () => {
    const logos = RECOGNISED_LOGOS.map((l) => ({ ...l, approved: l.id === 'ksum' || l.id === 'dpdp' }));
    render(<RecognisedBy logos={logos} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Recognised by' })).toBeInTheDocument();
    const read = screen.getAllByRole('listitem').filter((li) => li.getAttribute('aria-hidden') !== 'true');
    expect(read.map((li) => li.textContent)).toEqual(['Kerala Startup Mission (KSUM)', 'DPDP ActDPDP']);
    const pause = screen.getByRole('button', { name: /Pause/ });
    expect(pause).toHaveAttribute('aria-pressed', 'false');
    act(() => pause.click());
    expect(screen.getByRole('button', { name: /Play/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
