/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { track } from '../../../../analytics';
import { readHomeFilters } from '@/lib/filters/homeFilters';
import { sheetManager } from '@/components/primitives/Sheet';
import Home from '@/components/features/home/Home';

// Story 3.15: Home's filters, in page state. A chip opens its pane, Apply
// narrows the cards in place, sends one filter_applied per changed category,
// and readHomeFilters() answers what is applied (for View all therapists, 4.1).

jest.mock('../../../../analytics', () => ({ track: jest.fn(), identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }) }));
jest.mock('../../../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, isAuthenticated: () => false, isLoading: false, login: jest.fn(), logout: jest.fn() }),
  useOptionalAuth: () => null,
}));

const person = (id, first, over = {}) => ({
  id, first_name: first, last_name: 'Nair', name: `${first} Nair`, designation: 'Psychologist',
  price: 1500, languages: ['Malayalam', 'English'], area_of_expertise: ['anxiety'], expertise: [], ...over,
});
const INITIAL = {
  list: [
    person('t1', 'Meera', { expertise: ['anxiety-disorders'], price: 1200 }),
    person('t2', 'Arun', { languages: ['Malayalam', 'Hindi'], price: 2200 }),
    person('t3', 'Devi', { expertise: ['depressive-disorders'] }),
  ],
  order: [
    { id: 't1', nextAvailableAt: null, slotsOnDay: null, availability: { today: true, tomorrow: true, thisWeek: true } },
    { id: 't2', nextAvailableAt: null, slotsOnDay: null, availability: { today: false, tomorrow: true, thisWeek: true } },
    { id: 't3', nextAvailableAt: null, slotsOnDay: null, availability: { today: false, tomorrow: false, thisWeek: true } },
  ],
  at: Date.now(),
  expertise: [
    { value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 10, isActive: true },
    { value: 'depressive-disorders', label: 'Depressive disorders', sortOrder: 20, isActive: true },
  ],
  reviews: [],
};

beforeAll(() => {
  window.scrollTo = jest.fn();
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  global.fetch = jest.fn(() => new Promise(() => {}));
});
afterEach(() => { sheetManager.closeAll(); track.mockClear(); });

const names = () => screen.queryAllByText(/ Nair$/).map((n) => n.textContent);
const chips = () => screen.getAllByRole('group', { name: 'Filters' })[0];

test('a chip opens its pane; Apply narrows the cards in place and sends one event per changed category', async () => {
  render(<Home initial={INITIAL} />);
  expect(names()).toEqual(['Meera Nair', 'Arun Nair', 'Devi Nair']);

  await userEvent.click(within(chips()).getByRole('button', { name: 'Language' }));
  let sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getByRole('tab', { name: 'Languages' })).toHaveAttribute('aria-selected', 'true');
  // Only the languages a listed therapist has.
  expect(within(sheet).getAllByRole('checkbox').map((c) => c.closest('label').textContent)).toEqual(['Malayalam', 'English', 'Hindi']);
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Hindi' }));
  expect(names()).toHaveLength(3); // the draft only
  await userEvent.click(within(sheet).getByRole('tab', { name: 'Price' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: '₹2,000 and above' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());

  expect(names()).toEqual(['Arun Nair']);
  expect(within(chips()).getByRole('button', { name: 'Language · 1' })).toHaveAttribute('data-active');
  expect(track.mock.calls.filter(([n]) => n === 'filter_applied')).toEqual([
    ['filter_applied', { filter: 'language', value: 'Hindi' }],
    ['filter_applied', { filter: 'price', value: '2000-plus' }],
  ]);
  expect(readHomeFilters()).toEqual({ language: ['Hindi'], price: ['2000-plus'] });

  // Changing one category sends one event.
  track.mockClear();
  await userEvent.click(within(chips()).getByRole('button', { name: 'Filters' }));
  sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getByRole('tab', { name: 'Languages' })).toHaveAttribute('aria-selected', 'true');
  await userEvent.click(within(sheet).getByRole('tab', { name: 'Price' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: '₹2,000 and above' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(track.mock.calls).toEqual([['filter_applied', { filter: 'price', value: '' }]]);
  expect(names()).toEqual(['Arun Nair']);
});

test('Expertise and Availability match the 3.13 data; nobody left: Show everyone clears', async () => {
  render(<Home initial={INITIAL} />);
  await userEvent.click(within(chips()).getByRole('button', { name: 'Expertise' }));
  let sheet = await screen.findByRole('dialog', { name: 'Filters' });
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Anxiety disorders' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Depressive disorders' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual(['Meera Nair', 'Devi Nair']);

  await userEvent.click(within(chips()).getByRole('button', { name: 'Availability' }));
  sheet = await screen.findByRole('dialog', { name: 'Filters' });
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Tomorrow' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual(['Meera Nair']);

  await userEvent.click(within(chips()).getByRole('button', { name: 'Availability · 1' }));
  sheet = await screen.findByRole('dialog', { name: 'Filters' });
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Tomorrow' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Today' }));
  await userEvent.click(within(sheet).getByRole('tab', { name: 'Expertise' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Anxiety disorders' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual([]);
  expect(screen.getByText(/No therapist matches these filters yet\./)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show everyone' }));
  expect(names()).toEqual(['Meera Nair', 'Arun Nair', 'Devi Nair']);
  expect(readHomeFilters()).toEqual({});
});

test('no curated reviews: the review row is not drawn', () => {
  const { container } = render(<Home initial={INITIAL} />);
  expect(container.querySelector('[data-home-reviews]')).toBeNull();
  expect(screen.getByText('Why people trust Koott')).toBeInTheDocument();
});
