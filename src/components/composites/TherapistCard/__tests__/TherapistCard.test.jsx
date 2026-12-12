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
