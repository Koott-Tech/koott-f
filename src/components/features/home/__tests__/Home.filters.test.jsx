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
    person('t2', 'Arun', { languages: ['Malayalam', 'Hindi'], price: 2200, qualifications: { roles: ['Psychiatrist'], degrees: ['MBBS', 'MD'] } }),
    person('t3', 'Devi', { expertise: ['depressive-disorders'], qualifications: { roles: ['Clinical Psychologist'], degrees: ['M.Phil'] } }),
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
    ['filter_applied', { filter: 'price', value: '₹2,000 and above' }],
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
  // D2.6: the listing's labels, "Any" when a pane is cleared.
  expect(track.mock.calls).toEqual([['filter_applied', { filter: 'price', value: 'Any' }]]);
  expect(names()).toEqual(['Arun Nair']);
});

test('Concerns and Availability match the 3.13 data; nobody left: Show everyone clears', async () => {
  render(<Home initial={INITIAL} />);
  // D5.1: Concerns opens the Concerns pane (today's Expertise list, F1).
  await userEvent.click(within(chips()).getByRole('button', { name: 'Concerns' }));
  let sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getByRole('tab', { name: 'Concerns' })).toHaveAttribute('aria-selected', 'true');
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Anxiety disorders' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Depressive disorders' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual(['Meera Nair', 'Devi Nair']);
  expect(within(chips()).getByRole('button', { name: 'Concerns · 2' })).toHaveAttribute('data-active');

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
  await userEvent.click(within(sheet).getByRole('tab', { name: 'Concerns' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Anxiety disorders' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual([]);
  expect(screen.getByText(/No therapist matches these filters yet\./)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show everyone' }));
  expect(names()).toEqual(['Meera Nair', 'Arun Nair', 'Devi Nair']);
  expect(readHomeFilters()).toEqual({});
});

test('D2.3: the chips in F3 order, the search hint; D5.1: Expertise opens its Role / Degree pane', async () => {
  render(<Home initial={INITIAL} />);
  expect(within(chips()).getAllByRole('button').map((b) => b.textContent))
    .toEqual(['Filters', 'Concerns', 'Expertise', 'Language', 'Availability']);
  // D11.5: "Search for" and a turning word (RotatingHint); it starts on "therapists".
  expect(screen.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' })).toHaveTextContent('Search for therapists');
  await userEvent.click(within(chips()).getByRole('button', { name: 'Expertise' }));
  let sheet = await screen.findByRole('dialog', { name: 'Filters' });
  // D2.6: the listing's seven panes.
  expect(within(sheet).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Concerns', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price', 'Mode']);
  expect(within(sheet).getByRole('tab', { name: 'Expertise' })).toHaveAttribute('aria-selected', 'true');
  // Only what the listed therapists have, Role first, in koott-b's order.
  const role = within(sheet).getByRole('group', { name: 'Role' });
  const degree = within(sheet).getByRole('group', { name: 'Degree' });
  expect(within(role).getAllByRole('checkbox').map((c) => c.closest('label').textContent)).toEqual(['Clinical Psychologist', 'Psychiatrist']);
  expect(within(degree).getAllByRole('checkbox').map((c) => c.closest('label').textContent)).toEqual(['M.Phil', 'MBBS', 'MD']);
  // OR within Role; AND with Degree.
  await userEvent.click(within(role).getByRole('checkbox', { name: 'Clinical Psychologist' }));
  await userEvent.click(within(role).getByRole('checkbox', { name: 'Psychiatrist' }));
  await userEvent.click(within(degree).getByRole('checkbox', { name: 'MD' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual(['Arun Nair']);
  expect(within(chips()).getByRole('button', { name: 'Expertise · 3' })).toHaveAttribute('data-active');
  expect(readHomeFilters()).toEqual({ qualification: ['role-clinical-psychologist', 'role-psychiatrist', 'degree-md'] });
  // Unticking the degree: either role.
  await userEvent.click(within(chips()).getByRole('button', { name: 'Expertise · 3' }));
  sheet = await screen.findByRole('dialog', { name: 'Filters' });
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'MD' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Apply Filter' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull());
  expect(names()).toEqual(['Arun Nair', 'Devi Nair']);
});

test('D2.3: Consult a therapist scrolls to the list in place; the URL keeps no hash', async () => {
  window.history.replaceState(null, '', '/');
  render(<Home initial={INITIAL} />);
  window.scrollTo.mockClear();
  await userEvent.click(screen.getByRole('button', { name: 'Consult a therapist' }));
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
  expect(window.location.hash).toBe('');
  expect(window.location.pathname).toBe('/');
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Find your Malayali Psychologist' }));
});

test('no curated reviews: the row still shows the written ones (D11.6)', () => {
  const { container } = render(<Home initial={INITIAL} />);
  expect(container.querySelector('[data-home-reviews]')).not.toBeNull();
  expect(screen.getByText('Why people trust Koott')).toBeInTheDocument();
});

test('D9.3: the search pill opens the overlay; a concern narrows the cards, Esc closes it', async () => {
  render(<Home initial={INITIAL} />);
  const pill = screen.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' });
  await userEvent.click(pill);
  let overlay = screen.getByRole('dialog', { name: 'Search therapists' });
  const field = within(overlay).getByRole('searchbox');
  expect(field).toHaveFocus();
  expect(document.body.style.overflow).toBe('hidden');

  // Esc closes; focus goes back to the pill and the page scrolls again.
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search therapists' })).toBeNull());
  expect(pill).toHaveFocus();
  expect(document.body.style.overflow).toBe('');

  // Typing finds the concern; picking it is the Concerns filter.
  await userEvent.click(pill);
  overlay = screen.getByRole('dialog', { name: 'Search therapists' });
  await userEvent.type(within(overlay).getByRole('searchbox'), 'anx');
  await userEvent.click(within(overlay).getByRole('button', { name: /Anx\s?iety disorders/ }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search therapists' })).toBeNull());
  expect(names()).toEqual(['Meera Nair']);
  expect(readHomeFilters()).toEqual({ expertise: ['anxiety-disorders'] });

  // Typed text with Enter is the search, the filters kept.
  await userEvent.click(pill);
  overlay = screen.getByRole('dialog', { name: 'Search therapists' });
  await userEvent.type(within(overlay).getByRole('searchbox'), 'zzz{Enter}');
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search therapists' })).toBeNull());
  expect(screen.getByRole('button', { name: 'Search: zzz' })).toBeInTheDocument();
  expect(names()).toEqual([]);
});
