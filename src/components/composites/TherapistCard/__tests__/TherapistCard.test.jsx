/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HINT_KEY, TherapistCard } from '..';

// Story 3.1: the therapist card as a shared part, with every behaviour it had on Home.
const MEERA = {
  id: 't1', name: 'Meera Nair', role: 'Clinical Psychologist', photo: '/avatars/maria-lubin.webp', voice: null,
  years: 9, price: 1500, languages: ['Malayalam', 'English'], tags: ['Anxiety', 'Sleep'],
};
const card = (over = {}) => (
  <TherapistCard therapist={MEERA} nextAt={null} slotsOnDay={null} profileHref="/service-page/meera-nair" bookHref="/book/meera-nair" {...over} />
);

beforeAll(() => {
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
});
beforeEach(() => {
  localStorage.clear();
  document.body.classList.add('loaded'); // the splash has lifted
});

test('name, role, the three stats, and its links keep their words', () => {
  render(card());
  expect(screen.getByText('Meera Nair')).toBeInTheDocument();
  expect(screen.getByText('Clinical Psychologist')).toBeInTheDocument();
  expect(screen.getByText('9+ yrs')).toBeInTheDocument();
  expect(screen.getByText('+1')).toBeInTheDocument();
  expect(screen.getByText('₹1,500')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View Profile' })).toHaveAttribute('href', '/service-page/meera-nair');
  expect(screen.getByRole('link', { name: 'Book now' })).toHaveAttribute('href', '/book/meera-nair');
  expect(screen.getByRole('list', { name: 'Concerns: Anxiety, Sleep' })).toBeInTheDocument();
  expect(screen.getByText('Ask for a time')).toBeInTheDocument();
});

test('a page adds its own class; the card carries the hook pages and tests find it by', () => {
  const { container } = render(card({ className: 'cell' }));
  const article = container.querySelector('article');
  expect(article).toHaveClass('card', 'cell');
  expect(article).toHaveAttribute('data-therapist-card');
  expect(container.querySelector('[data-marquee]')).not.toBeNull();
});

test('the play button toggles the voice note', async () => {
  render(card());
  const play = screen.getByRole('button', { name: "Play Meera Nair's introduction" });
  expect(play).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(play);
  expect(screen.getByRole('button', { name: "Pause Meera Nair's introduction" })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: "Pause Meera Nair's introduction" }));
  expect(screen.getByRole('button', { name: "Play Meera Nair's introduction" })).toHaveAttribute('aria-pressed', 'false');
});

test('"Tap to listen" shows on the hinted card, and closing it is remembered', async () => {
  const { unmount } = render(card({ hint: true }));
  expect(screen.getByText('Tap to listen')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss the listen hint' }));
  expect(localStorage.getItem(HINT_KEY)).toBe('1');
  expect(HINT_KEY).toBe('koott_listen_hint_dismissed');
  unmount();
  render(card({ hint: true }));
  expect(screen.queryByText('Tap to listen')).toBeNull();
});

test('playing the voice note also dismisses the hint', async () => {
  render(card({ hint: true }));
  await userEvent.click(screen.getByRole('button', { name: "Play Meera Nair's introduction" }));
  expect(localStorage.getItem(HINT_KEY)).toBe('1');
});

test('no hint on a card that is not the hinted one, or before the splash lifts', () => {
  render(card());
  expect(screen.queryByText('Tap to listen')).toBeNull();
  document.body.classList.remove('loaded');
  const { unmount } = render(card({ hint: true }));
  expect(screen.queryByText('Tap to listen')).toBeNull();
  act(() => { document.body.classList.add('loaded'); });
  unmount();
});

// Story 3.15: the Language tile's tooltip (Figma 10255:22017).
describe('language tooltip', () => {
  const FIVE = { ...MEERA, languages: ['Malayalam', 'Hindi', 'Tamil', 'Telugu', 'English'] };

  test('one language: a plain tile, no button', () => {
    render(card({ therapist: { ...MEERA, languages: ['Malayalam'] } }));
    expect(screen.queryByRole('button', { name: /^Language: / })).toBeNull();
    expect(screen.getByText('Malayalam')).toBeInTheDocument();
  });

  test('the tile opens the full list; the close button closes it and focus returns', async () => {
    render(card({ therapist: FIVE }));
    const tile = screen.getByRole('button', { name: 'Language: Malayalam +4, show all 5 languages' });
    expect(tile).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(tile);
    expect(tile).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Languages' })).toHaveTextContent('Malayalam, Hindi, Tamil, Telugu, English');
    await userEvent.click(screen.getByRole('button', { name: 'Close the language list' }));
    expect(screen.queryByRole('dialog', { name: 'Languages' })).toBeNull();
    expect(tile).toHaveFocus();
  });

  test('Esc closes it (keyboard), and so does a tap outside', async () => {
    render(<><button type="button">Elsewhere</button>{card({ therapist: FIVE })}</>);
    const tile = screen.getByRole('button', { name: /^Language: / });
    tile.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Languages' })).toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close the language list' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Languages' })).toBeNull();
    expect(tile).toHaveFocus();
    await userEvent.click(tile);
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('dialog', { name: 'Languages' })).toBeNull();
  });
});

// D2.2 (H4, Figma 10647:11429): the role line is a fade with a slanted edge, not a pill.
test('the role line opens with its decorative edge and keeps the designation as text', () => {
  const { container } = render(card());
  const role = container.querySelector('.role');
  expect(role).not.toBeNull();
  const edge = role.querySelector('img');
  expect(edge).toHaveAttribute('src', '/design/card2/role-edge.svg');
  expect(edge).toHaveAttribute('aria-hidden', 'true');
  expect(role.querySelector('.roleText')).toHaveTextContent('Clinical Psychologist');
});

test('no role, no role line', () => {
  const { container } = render(<TherapistCard therapist={{ ...MEERA, role: '' }} profileHref="/p" bookHref="/b" />);
  expect(container.querySelector('.role')).toBeNull();
});

test('the Language tile keeps the first language and "+N" apart, so only the language ellipses', () => {
  render(card());
  expect(screen.getByText('Malayalam')).toHaveClass('statFirst');
  expect(screen.getByText('+1').tagName).toBe('SMALL');
});

test('the play button draws Figma\'s play icon', () => {
  const { container } = render(card());
  expect(container.querySelector('img[src="/design/card2/play.svg"]')).not.toBeNull();
  expect(container.querySelector('img[src="/design/card2/play-voice.svg"]')).toBeNull();
});

describe('the tag line under the name (D11.5)', () => {
  afterEach(() => { jest.useRealTimers(); });

  test('one card tag: shown still, in place of the designation', () => {
    render(card({ therapist: { ...MEERA, cardTags: ['Couples Therapist'] } }));
    expect(screen.getByText('Couples Therapist')).toBeInTheDocument();
    expect(screen.queryByText('Clinical Psychologist')).toBeNull();
  });

  test('several: read once as a whole, and they take turns after the first wait', () => {
    jest.useFakeTimers();
    const { container } = render(card({ therapist: { ...MEERA, cardTags: ['Consultant Psychologist', 'Couples Therapist'] } }));
    expect(screen.getByText('Consultant Psychologist, Couples Therapist')).toBeInTheDocument();
    const drawn = () => [...container.querySelectorAll('[aria-hidden="true"] > span')].map((n) => n.textContent).filter((x) => /Psych|Therap/.test(x));
    expect(drawn()).toEqual(['Consultant Psychologist']);
    act(() => { jest.advanceTimersByTime(2400); });
    expect(drawn()).toEqual(['Consultant Psychologist', 'Couples Therapist']);
    act(() => { jest.advanceTimersByTime(3000); });
    expect(drawn()).toEqual(['Couples Therapist', 'Consultant Psychologist']);
  });

  test('a later card in the list waits its own offset', () => {
    jest.useFakeTimers();
    const { container } = render(card({ tagOffset: 1, therapist: { ...MEERA, cardTags: ['A tag', 'B tag'] } }));
    const count = () => container.querySelectorAll('[aria-hidden="true"] > span').length;
    const before = count();
    act(() => { jest.advanceTimersByTime(2400); });
    expect(count()).toBe(before);
    act(() => { jest.advanceTimersByTime(700); });
    expect(count()).toBeGreaterThan(before);
  });
});

test('shown but taking no bookings: the words, and no Book now, price or next time (story 2.4)', () => {
  const { container } = render(card({ therapist: { ...MEERA, bookable: false }, nextAt: '2026-12-09T05:00:00.000Z', slotsOnDay: 3 }));
  expect(screen.getByText('Not taking new bookings')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Book now/ })).toBeNull();
  expect(screen.getByRole('link', { name: 'View Profile' })).toHaveAttribute('href', '/service-page/meera-nair');
  expect(container.textContent).not.toMatch(/₹|Per session|Next available/);
});
