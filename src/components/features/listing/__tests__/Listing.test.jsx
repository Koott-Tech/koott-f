/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { track } from '../../../../analytics';
import { sheetManager } from '@/components/primitives/Sheet';
import { readHomeFilters, setHomeFilters } from '@/lib/filters/homeFilters';
import { useApi } from '../../../../lib/api/useApi';
import { NO_FIT_TITLE } from '../NoOneFits';
import { forgetSearches } from '@/lib/filters/searchedFor';
import Listing, { END_TEXT, LISTING_H1 } from '../Listing';

// Story 4.1: the listing with the server's list passed in (the journey,
// e2e/journeys/listing.journey.mjs, walks it on the production build). Here:
// the URL's filters, Apply writing the URL and the events, 12 a batch with
// "Load more", the end line, the empty and the error states.

const replace = jest.fn();
jest.mock('../../../../analytics', () => ({ track: jest.fn(), identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn() }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace, prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('../../../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, isAuthenticated: () => false, isLoading: false, login: jest.fn(), logout: jest.fn() }),
  useOptionalAuth: () => null,
}));
jest.mock('../../../../lib/api/useApi', () => ({ useApi: jest.fn(() => ({ data: undefined, error: undefined, isLoading: false, mutate: jest.fn() })) }));

const person = (i, over = {}) => ({
  id: `t${i}`, first_name: `P${String(i).padStart(2, '0')}`, last_name: 'Nair', name: `P${String(i).padStart(2, '0')} Nair`,
  designation: 'Psychologist', price: 1500, languages: ['Malayalam', 'English'], area_of_expertise: ['anxiety'], expertise: [], ...over,
});
const initial = (list) => ({
  list,
  order: list.map((p) => ({ id: p.id, nextAvailableAt: null, slotsOnDay: null, availability: { today: true, tomorrow: true, thisWeek: true } })),
  at: Date.now(),
  vocab: { condition: [{ value: 'anxiety', label: 'Anxiety', sortOrder: 1, isActive: true }], expertise: [], method: [] },
});
const THREE = [person(1), person(2, { languages: ['Malayalam', 'Hindi'] }), person(3, { designation: 'Child Psychologist' })];

const names = () => screen.queryAllByText(/^P\d\d Nair$/).map((n) => n.textContent);
const chips = () => screen.getByRole('group', { name: 'Filters' });

beforeAll(() => {
  window.scrollTo = jest.fn();
  Element.prototype.scrollTo = jest.fn();
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  global.fetch = jest.fn(() => new Promise(() => {}));
});
afterEach(() => {
  sheetManager.closeAll();
  setHomeFilters({}); // the filters stay for the visit
  forgetSearches();
  window.localStorage.clear();
  track.mockClear();
  replace.mockClear();
  window.history.replaceState(null, '', '/');
});

test('the bare URL: every therapist, the hidden h1, the end line, one list view', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  render(<Listing initial={initial(THREE)} />);
  expect(screen.getByRole('heading', { level: 1, name: LISTING_H1 })).toBeInTheDocument();
  await waitFor(() => expect(names()).toEqual(['P01 Nair', 'P02 Nair', 'P03 Nair']));
  expect(screen.getByText(END_TEXT)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  expect(track.mock.calls.filter(([n]) => n === 'counsellor_list_view')).toEqual([['counsellor_list_view', { count: 3 }]]);
});

test('the URL\'s filters apply; unknown ones are ignored', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists?language=hindi&tab=all&preset=x');
  render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(names()).toEqual(['P02 Nair']));
  expect(within(chips()).getByRole('button', { name: 'Language: Hindi' })).toHaveAttribute('data-active');
});

test('a ?condition= link and a condition page\'s ?concern= open on that condition, or its expertise', async () => {
  const list = [person(1, { expertise: ['anxiety-disorders'], area_of_expertise: [] }), person(2, { expertise: ['addiction'], area_of_expertise: [] }), person(3, { area_of_expertise: [] })];
  const withVocab = {
    ...initial(list),
    vocab: {
      condition: [],
      expertise: [
        { value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 1, isActive: true, conditions: ['anxiety', 'panic-attacks'] },
        { value: 'addiction', label: 'Addiction', sortOrder: 2, isActive: true, conditions: ['addiction'] },
      ],
      method: [],
    },
  };
  window.history.replaceState(null, '', '/book-malayali-psychologists?condition=anxiety&condition=no-such-thing');
  const view = render(<Listing initial={withVocab} />);
  await waitFor(() => expect(names()).toEqual(['P01 Nair']));
  expect(within(chips()).getByRole('button', { name: 'Filters (1)' })).toBeInTheDocument();
  view.unmount();
  window.history.replaceState(null, '', '/book-malayali-psychologists?concern=panic-attacks');
  render(<Listing initial={withVocab} />);
  await waitFor(() => expect(names()).toEqual(['P01 Nair']));
});

test('D5.1: ?qualification= (Role OR Role, AND Degree)', async () => {
  const list = [
    person(1, { qualifications: { roles: ['Psychiatrist'], degrees: ['MBBS', 'MD'] } }),
    person(2, { qualifications: { roles: ['Clinical Psychologist'], degrees: ['M.Phil'] } }),
    person(3, { qualifications: { roles: [], degrees: [] } }),
  ];
  window.history.replaceState(null, '', '/book-malayali-psychologists?qualification=role-psychiatrist&qualification=role-clinical-psychologist&qualification=degree-mphil');
  render(<Listing initial={initial(list)} />);
  await waitFor(() => expect(names()).toEqual(['P02 Nair']));
});

test('expertise=child-teen: the child specialists', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists?expertise=child-teen');
  render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(names()).toEqual(['P03 Nair']));
});

test('expertise=suicide-self-harm: the Tele MANAS helpline above the therapists, never only a filter', async () => {
  const list = [person(1, { expertise: ['suicide-self-harm'] }), person(2)];
  const withVocab = {
    ...initial(list),
    vocab: {
      condition: [],
      expertise: [{ value: 'suicide-self-harm', label: 'Suicide & self-harm prevention', sortOrder: 1, isActive: true, conditions: ['suicide-self-harm', 'crisis'] }],
      method: [],
    },
  };
  window.history.replaceState(null, '', '/book-malayali-psychologists?expertise=suicide-self-harm');
  const view = render(<Listing initial={withVocab} />);
  await waitFor(() => expect(names()).toEqual(['P01 Nair']));
  const help = screen.getByRole('note');
  expect(within(help).getByRole('heading', { name: 'You don’t have to handle this alone' })).toBeInTheDocument();
  expect(within(help).getByRole('link', { name: /Call 1-800-891-4416/ })).toHaveAttribute('href', expect.stringMatching(/^tel:/));
  view.unmount();
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  render(<Listing initial={withVocab} />);
  await waitFor(() => expect(names()).toEqual(['P01 Nair', 'P02 Nair']));
  expect(screen.queryByRole('note')).toBeNull();
});

test('Apply writes the URL (replace, no scroll) and one filter_applied per changed pane', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  render(<Listing initial={initial(THREE)} />);
  await userEvent.click(within(chips()).getByRole('button', { name: 'Language' }));
  const menu = await screen.findByRole('dialog', { name: 'Language' });
  await userEvent.click(within(menu).getByRole('checkbox', { name: 'Hindi' }));
  await userEvent.click(within(menu).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Language' })).toBeNull());
  expect(names()).toEqual(['P02 Nair']);
  expect(replace).toHaveBeenLastCalledWith('/book-malayali-psychologists?language=Hindi', { scroll: false });
  expect(track.mock.calls.filter(([n]) => n === 'filter_applied')).toEqual([['filter_applied', { filter: 'language', value: 'Hindi' }]]);
});

test('the sheet counts who it will show, and the filters stay for the visit', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  const view = render(<Listing initial={initial(THREE)} />);
  await userEvent.click(within(chips()).getByRole('button', { name: 'Filters' }));
  const sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getByRole('button', { name: 'Show 3 therapists' })).toBeInTheDocument();
  await userEvent.click(within(sheet).getByRole('tab', { name: 'Languages' }));
  await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Hindi' }));
  await userEvent.click(within(sheet).getByRole('button', { name: 'Show 1 therapist' }));
  await waitFor(() => expect(names()).toEqual(['P02 Nair']));
  expect(readHomeFilters()).toEqual({ language: ['Hindi'] });
  view.unmount();
});

test('C16: nobody fits: each filter can be taken away, and near searches find someone', async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '/book-malayali-psychologists?language=Hindi&expertise=child-teen');
  render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(screen.getByRole('heading', { name: NO_FIT_TITLE })).toBeInTheDocument());
  expect(screen.getByRole('button', { name: /^Anyone who speaks Hindi/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Chat: Want us to look for you?' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Remove Speaks Hindi' }));
  expect(names()).toEqual(['P03 Nair']);
  expect(replace).toHaveBeenLastCalledWith('/book-malayali-psychologists?expertise=child-teen', { scroll: false });
  expect(track.mock.calls.filter(([n]) => n === 'filter_applied')).toEqual([['filter_applied', { filter: 'language', value: 'Any' }]]);
});

test('C14, C15: a search heads its results; a profile and Back keep it; × starts an empty search', async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  const view = render(<Listing initial={initial(THREE)} />);
  await user.click(document.querySelector('[data-search-trigger]'));
  await user.type(screen.getByRole('searchbox'), 'anxiety{Enter}');
  const href = '/book-malayali-psychologists?condition=anxiety';
  expect(replace).toHaveBeenLastCalledWith(href, { scroll: false });
  expect(screen.getByRole('heading', { name: 'Therapists for anxiety' })).toBeInTheDocument();
  expect(track.mock.calls.filter(([n]) => n === 'filter_applied')).toEqual([['filter_applied', { filter: 'condition', value: 'Anxiety' }]]);
  view.unmount();

  window.history.replaceState(null, '', href);
  render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Therapists for anxiety' })).toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(replace).toHaveBeenLastCalledWith('/book-malayali-psychologists', { scroll: false });
  expect(screen.getByRole('searchbox')).toHaveValue('');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search therapists' })).toBeNull());
  expect(screen.queryByRole('heading', { name: 'Therapists for anxiety' })).toBeNull();
});

test('C15: ← on the results goes back to the plain list; a link with only filters is a plain list', async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '/book-malayali-psychologists?q=p02');
  const view = render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Therapists for “p02”' })).toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(replace).toHaveBeenLastCalledWith('/book-malayali-psychologists', { scroll: false });
  expect(names()).toHaveLength(3);
  view.unmount();
  window.history.replaceState(null, '', '/book-malayali-psychologists?condition=anxiety');
  render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(names()).toHaveLength(3));
  expect(screen.queryByRole('heading', { name: /^Therapists for/ })).toBeNull();
});

test('12 a batch: "Load more" adds the next 12 and focuses the first new card; then the end line', async () => {
  const many = Array.from({ length: 30 }, (_, i) => person(i + 1));
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  render(<Listing initial={initial(many)} />);
  await waitFor(() => expect(names()).toHaveLength(12));
  expect(screen.queryByText(END_TEXT)).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(names()).toHaveLength(24);
  expect(document.activeElement).toHaveAttribute('data-grid-item', '12');
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(names()).toHaveLength(30);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  expect(screen.getByText(END_TEXT)).toBeInTheDocument();
});

test('D9.3: the search pill opens the overlay; Enter searches, into the URL (q) with search_used (length only)', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  render(<Listing initial={initial(THREE)} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Search for therapists, concerns, conditions, feelings or experts' }));
  const overlay = screen.getByRole('dialog', { name: 'Search therapists' });
  const field = within(overlay).getByRole('searchbox', { name: 'Search for a therapist or a concern' });
  expect(field).toHaveFocus();
  await user.type(field, 'p02');
  // The therapist it finds opens their profile.
  expect(await within(overlay).findByRole('link', { name: /P02\s?Nair/ })).toHaveAttribute('href', expect.stringMatching(/^\/service-page\//));
  await user.keyboard('{Enter}');
  expect(names()).toEqual(['P02 Nair']);
  expect(replace).toHaveBeenLastCalledWith('/book-malayali-psychologists?q=p02', { scroll: false });
  expect(track.mock.calls.filter(([n]) => n === 'search_used')).toEqual([['search_used', { length: 3 }]]);
  expect(screen.getByRole('button', { name: 'Search: p02' })).toBeInTheDocument();
});

test('the list could not be read: the error state; Try again reads it again', async () => {
  const mutate = jest.fn();
  useApi.mockImplementation((fn) => (fn ? { data: undefined, error: new Error('down'), isLoading: false, mutate } : { data: undefined, error: undefined, mutate: jest.fn() }));
  try {
    window.history.replaceState(null, '', '/book-malayali-psychologists');
    render(<Listing initial={null} />);
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mutate).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Chat with us/ })).toBeInTheDocument();
  } finally {
    useApi.mockImplementation(() => ({ data: undefined, error: undefined, isLoading: false, mutate: jest.fn() }));
  }
});

test('D7a: server-drawn cards never fade; cards that replace skeletons fade in', async () => {
  window.history.replaceState(null, '', '/book-malayali-psychologists');
  const { unmount } = render(<Listing initial={initial(THREE)} />);
  await waitFor(() => expect(names()).toHaveLength(3));
  expect(document.querySelector('[data-therapist-grid]')).not.toHaveClass('km-fade');
  unmount();

  let ready = false;
  useApi.mockImplementation((fn, opts) => {
    if (!fn || !ready) return { data: undefined, error: undefined, isLoading: Boolean(fn), mutate: jest.fn() };
    return opts?.list === 'booking'
      ? { data: { data: { order: initial(THREE).order } }, error: undefined, isLoading: false, mutate: jest.fn() }
      : { data: { data: { psychologists: THREE } }, error: undefined, isLoading: false, mutate: jest.fn() };
  });
  try {
    const { rerender } = render(<Listing initial={null} />);
    expect(document.querySelector('[data-state="loading"]')).toBeInTheDocument();
    ready = true;
    rerender(<Listing initial={null} />);
    await waitFor(() => expect(names()).toHaveLength(3));
    expect(document.querySelector('[data-therapist-grid]')).toHaveClass('km-fade');
  } finally {
    useApi.mockImplementation(() => ({ data: undefined, error: undefined, isLoading: false, mutate: jest.fn() }));
  }
});
