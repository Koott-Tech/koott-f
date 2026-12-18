/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OnlineTherapy from '../OnlineTherapy';
import { FAQ_TABS, HERO, TOPICS } from '../content';

// Story 3.10, requirements 2, 4 and 5: Online therapy v2 at /ad-malayalipsychologist.

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

let session = { kind: 'signed-out' };
jest.mock('../../../site/useFrameSession', () => ({ useFrameSession: () => session }));
jest.mock('../../../site/SiteMenu', () => ({
  SiteMenu: ({ isOpen }) => (isOpen ? <div role="dialog" aria-label="Site menu" /> : null),
}));
jest.mock('../../login/AuthModal', () => ({ __esModule: true, default: ({ open }) => (open ? <div role="dialog" aria-label="Log in" /> : null) }));
jest.mock('../../../composites/TherapistCard', () => ({
  TherapistCard: ({ therapist, bookHref }) => <div data-therapist-card><a href={bookHref}>{`Book ${therapist.name}`}</a></div>,
}));
// The sheet itself is FilterSheet's own (its tests); here only what Apply does.
jest.mock('../../../composites/FilterSheet', () => ({
  FilterSheet: ({ isOpen, openOn, onApply }) => (isOpen ? (
    <div role="dialog" aria-label="Filters" data-open-on={openOn || ''}>
      <button type="button" onClick={() => onApply({ expertise: ['anxiety'], price: ['under-1000'] }, ['expertise', 'price'])}>Apply Filter</button>
    </div>
  ) : null),
}));
jest.mock('../../../../lib/therapistSlug', () => ({ ...jest.requireActual('../../../../lib/therapistSlug'), therapistSlug: (p) => p.slug }));
jest.mock('../../../../analytics', () => ({ track: jest.fn() }));

const initial = {
  list: [
    { id: 't1', slug: 'meera-nair', name: 'Meera Nair', profile_picture_url: '/m.webp' },
    { id: 't2', slug: 'arjun-varma', name: 'Arjun Varma' },
    { id: 't3', slug: 'lakshmi-pillai', name: 'Lakshmi Pillai' },
    { id: 't4', slug: 'fourth', name: 'Fourth Person' },
  ],
  order: [{ id: 't2' }, { id: 't1' }, { id: 't3' }, { id: 't4' }],
  expertise: [],
  reviews: [{ id: 'r1', quote: 'Saying it in Malayalam helped.', initials: 'A.', rating: 5 }],
};

beforeEach(() => {
  push.mockClear();
  session = { kind: 'signed-out' };
});

test('one h1, the hero words, and "Find my therapist" opens the listing', () => {
  const { container } = render(<OnlineTherapy initial={initial} />);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(HERO.title);
  expect(screen.getByRole('link', { name: HERO.cta })).toHaveAttribute('href', '/book-malayali-psychologists');
  expect(container.querySelector('[data-k-skin="dec12"]')).not.toBeNull();
  expect(container.querySelector('style')).toBeNull();
});

test('three cards in the card order, each booking as Home does, and "See all therapists"', () => {
  render(<OnlineTherapy initial={initial} />);
  const books = screen.getAllByRole('link', { name: /^Book / });
  expect(books.map((a) => a.textContent)).toEqual(['Book Arjun Varma', 'Book Meera Nair', 'Book Lakshmi Pillai']);
  expect(books[0]).toHaveAttribute('href', '/book/arjun-varma');
  expect(screen.getByRole('link', { name: 'See all therapists' })).toHaveAttribute('href', '/book-malayali-psychologists');
});

test('the sections, in the Figma order', () => {
  render(<OnlineTherapy initial={initial} />);
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(titles).toEqual([
    'Why people trust Koott', 'Therapists who get it', 'Therapy can help with', 'What people tell us',
    'How it works', 'In their words', 'Questions, answered',
  ]);
});

test('the shared filter (D2.6, D8): Concerns · Expertise · Language · Availability; a chip opens its pane; Apply opens the listing with the choice in the URL (Q4)', async () => {
  const user = userEvent.setup();
  render(<OnlineTherapy initial={initial} />);
  const row = within(screen.getByRole('group', { name: 'Filters' }));
  for (const name of ['Concerns', 'Expertise', 'Language', 'Availability']) expect(row.getByRole('button', { name })).toBeInTheDocument();
  expect(row.queryByRole('button', { name: 'Price' })).toBeNull();
  await user.click(row.getByRole('button', { name: 'Concerns' }));
  expect(screen.getByRole('dialog', { name: 'Filters' })).toHaveAttribute('data-open-on', 'expertise');
  await user.click(screen.getByRole('button', { name: 'Apply Filter' }));
  expect(push).toHaveBeenCalledWith('/book-malayali-psychologists?expertise=anxiety&price=under-1000');
});

test('each topic card links to its condition page; a chip picks its card', async () => {
  const user = userEvent.setup();
  render(<OnlineTherapy initial={initial} />);
  for (const t of TOPICS) expect(screen.getByRole('link', { name: t.cta })).toHaveAttribute('href', t.href);
  const chips = within(screen.getByRole('group', { name: 'Topics' }));
  expect(chips.getByRole('button', { name: 'Anxiety' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(chips.getByRole('button', { name: 'Low mood' }));
  expect(chips.getByRole('button', { name: 'Low mood' })).toHaveAttribute('aria-pressed', 'true');
  expect(chips.getByRole('button', { name: 'Anxiety' })).toHaveAttribute('aria-pressed', 'false');
});

// An answer sits in a .km-collapse (D8): open, or closed (inert and hidden from assistive tech).
const isShown = (text) => {
  const box = screen.getByText(text).closest('.km-collapse');
  return box.getAttribute('data-open') === 'true' && box.getAttribute('aria-hidden') === 'false' && !box.hasAttribute('inert');
};

test('FAQ: each tab shows its own questions, the first open; a question opens and closes', async () => {
  const user = userEvent.setup();
  render(<OnlineTherapy initial={initial} />);
  const panel = () => screen.getByRole('tabpanel');
  const first = FAQ_TABS[0].items;
  expect(within(panel()).getByRole('button', { name: first[0].q })).toHaveAttribute('aria-expanded', 'true');
  expect(isShown(first[0].a)).toBe(true);
  await user.click(within(panel()).getByRole('button', { name: first[1].q }));
  expect(isShown(first[1].a)).toBe(true);
  expect(isShown(first[0].a)).toBe(false);
  await user.click(within(panel()).getByRole('button', { name: first[1].q }));
  expect(isShown(first[1].a)).toBe(false);

  await user.click(screen.getByRole('tab', { name: 'Cost' }));
  expect(screen.getByRole('tab', { name: 'Cost' })).toHaveAttribute('aria-selected', 'true');
  const cost = FAQ_TABS[2].items;
  expect(within(panel()).getAllByRole('button').map((b) => b.textContent.replace(/[+−]$/, ''))).toEqual(cost.map((f) => f.q));
  expect(isShown(cost[0].a)).toBe(true);

  // Arrow keys move between the tabs.
  await user.keyboard('{ArrowLeft}');
  expect(screen.getByRole('tab', { name: 'Your therapist' })).toHaveFocus();
  expect(screen.getByRole('tab', { name: 'Your therapist' })).toHaveAttribute('aria-selected', 'true');
});

test('the burger opens SiteMenu; Log In opens the login popup, or takes a signed-in visitor to their page', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<OnlineTherapy initial={initial} />);
  await user.click(screen.getByRole('button', { name: 'Menu' }));
  expect(screen.getByRole('dialog', { name: 'Site menu' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  expect(screen.getByRole('dialog', { name: 'Log in' })).toBeInTheDocument();
  unmount();
  session = { kind: 'client', name: 'Asha' };
  render(<OnlineTherapy initial={initial} />);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  expect(push).toHaveBeenCalledWith('/profile');
});

test('no list from the server: a note and the link to everyone, no crash', () => {
  render(<OnlineTherapy initial={{ list: null, order: null, reviews: [] }} />);
  expect(screen.getByText(/couldn’t load the therapists/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'See all therapists' })).toBeInTheDocument();
});

test('the route: a server page on PageShell header="none", metadata as koott.in serves it, public reads only', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src/app/ad-malayalipsychologist/page.js'), 'utf8');
  expect(source).not.toMatch(/'use client'/);
  expect(source).toMatch(/<PageShell header="none">\s*<OnlineTherapy initial=\{initial\} \/>/);
  expect(source).not.toMatch(/cookies\(|headers\(|clientApi|staffApi/);
  const { metadata } = require(path.join(process.cwd(), 'src/app/ad-malayalipsychologist/page.js'));
  expect(metadata.title).toEqual({ absolute: 'AD - Landing Page | Koott' });
  expect(metadata.description).toBeUndefined();
  expect(metadata.alternates.canonical).toBe('/ad-malayalipsychologist');
  expect(metadata.robots).toEqual({ index: false, follow: true });
});
