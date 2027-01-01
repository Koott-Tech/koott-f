/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { track } from '../../../../analytics';
import { sheetManager } from '@/components/primitives/Sheet';
import { KIT_PANES, KIT_PEOPLE } from '@/app/kit/filterKitData';
import { withConditions } from '@/lib/filters/therapistFilters';
import { TherapistSearch } from '../TherapistSearch';
import { RECENT_KEY } from '../searchSuggest';

const mockPush = jest.fn();
jest.mock('../../../../analytics', () => ({ track: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));

const NAMES = ['Anu Nair', 'Binu Das', 'Chitra Menon'];
const people = withConditions(KIT_PEOPLE.map((p, i) => ({ ...p, name: NAMES[i], role: 'Psychologist', photo: null })), {});
const order = {
  availability: new Map([['1', { today: true, thisWeek: true }], ['2', { thisWeek: true }], ['3', { thisWeek: false }]]),
  nextAt: new Map([['3', '2031-02-12T05:00:00Z']]),
};
const onSubmit = jest.fn();
const open = async (props = {}) => {
  const user = userEvent.setup();
  render(<TherapistSearch cards={people} panes={KIT_PANES} order={order} hint="Search for therapists" onSubmit={onSubmit} {...props} />);
  await user.click(document.querySelector('[data-search-trigger]'));
  return { user, field: screen.getByRole('searchbox'), sheet: screen.getByRole('dialog', { name: 'Search therapists' }) };
};
const online = (on) => {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: on });
  act(() => { window.dispatchEvent(new Event(on ? 'online' : 'offline')); });
};

beforeAll(() => {
  window.scrollTo = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
beforeEach(() => { window.localStorage.clear(); jest.clearAllMocks(); });
afterEach(() => { act(() => sheetManager.closeAll()); online(true); });

test('C2: nothing typed: the ideas; one is a choice, kept in Recent', async () => {
  const { user, field, sheet } = await open();
  expect(field).toHaveFocus();
  expect(within(sheet).getByRole('heading', { name: 'Try searching for' })).toBeInTheDocument();
  expect(within(sheet).queryByRole('heading', { name: 'Recent' })).toBeNull();
  await user.type(field, '  ');
  expect(within(sheet).getByRole('heading', { name: 'Try searching for' })).toBeInTheDocument();
  await user.click(within(sheet).getByRole('button', { name: 'Free today' }));
  expect(onSubmit).toHaveBeenCalledWith({
    applied: { availability: ['today'] }, query: '',
    found: { text: 'Free today', title: 'Therapists free today', fits: true, applied: { availability: ['today'] } },
  });
  expect(track).toHaveBeenCalledWith('filter_applied', { filter: 'availability', value: 'Today' });
  expect(JSON.parse(window.localStorage.getItem(RECENT_KEY))[0]).toMatchObject({ kind: 'pick', label: 'Free today' });
});

test('C3, C4: Recent; Clear can be undone; Delete and a long press take one away', async () => {
  const entry = (n) => ({ kind: 'query', id: n, label: n });
  window.localStorage.setItem(RECENT_KEY, JSON.stringify([entry('one'), entry('two'), { kind: 'expert', id: 'psychiatrists', label: 'Psychiatrist' }, { kind: 'concern', id: 'suicide-self-harm', label: 'Suicide & self-harm prevention' }]));
  const { user, sheet } = await open();
  const recent = () => within(sheet).queryAllByRole('button', { name: /^(one|two)$/ }).map((b) => b.textContent);
  expect(recent()).toEqual(['one', 'two']);
  expect(within(sheet).queryByText(/Suicide/)).toBeNull();
  await user.click(within(sheet).getByRole('button', { name: 'Clear recent searches' }));
  expect(recent()).toEqual([]);
  expect(window.localStorage.getItem(RECENT_KEY)).toBeNull();
  expect(within(sheet).getByText('Recent searches cleared')).toBeInTheDocument();
  await user.click(within(sheet).getByRole('button', { name: 'Undo' }));
  expect(recent()).toEqual(['one', 'two']);
  act(() => within(sheet).getByRole('button', { name: 'one' }).focus());
  await user.keyboard('{Delete}');
  expect(recent()).toEqual(['two']);
  fireEvent.pointerDown(within(sheet).getByRole('button', { name: 'two' }));
  await waitFor(() => expect(recent()).toEqual([]));
  expect(onSubmit).not.toHaveBeenCalled();
});

test('C6: suggestions after a pause; an ending goes into the field; arrows walk the list', async () => {
  const { user, field, sheet } = await open();
  await user.type(field, 'anx');
  const row = await within(sheet).findByRole('button', { name: /^Anx\s?iety ?Worry/ });
  await user.keyboard('{ArrowDown}');
  expect(within(sheet).getByRole('button', { name: 'anxiety at night' })).toHaveFocus();
  await user.keyboard('{ArrowUp}');
  expect(field).toHaveFocus();
  await user.click(within(sheet).getByRole('button', { name: 'anxiety at night' }));
  expect(field).toHaveValue('anxiety at night');
  expect(row).toBeInTheDocument();
});

test('a therapist opens their profile; fully booked, with their next free day', async () => {
  const { user, field, sheet } = await open();
  await user.type(field, 'chitra');
  const link = await within(sheet).findByRole('link', { name: /Chitra\s?Menon/ });
  expect(link).toHaveTextContent('Psychologist · Next free 12 FEB');
});

test('C12: taking a filter away changes the words; Enter shows who fits', async () => {
  const { user, field, sheet } = await open();
  await user.type(field, 'free today, speaks tamil');
  await user.click(await within(sheet).findByRole('button', { name: 'Remove Free today' }));
  expect(field).toHaveValue('speaks tamil');
  await user.keyboard('{Enter}');
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ applied: { language: ['Tamil'] }, query: '' }));
});

test('C17: nothing found; Enter stays, and only the length is sent', async () => {
  const { user, field, sheet } = await open();
  await user.type(field, 'astrology{Enter}');
  expect(await within(sheet).findByRole('heading', { name: 'Nothing for “astrology”' })).toBeInTheDocument();
  expect(within(sheet).getByRole('button', { name: 'Anxiety' })).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(track.mock.calls).toEqual([['search_used', { length: 9 }]]);
});

test('C18: offline, then back', async () => {
  const { user, field, sheet } = await open();
  await user.type(field, 'anx');
  online(false);
  expect(await within(sheet).findByRole('heading', { name: 'You’re offline' })).toBeInTheDocument();
  online(true);
  expect(await within(sheet).findByRole('button', { name: /^Anx\s?iety ?Worry/ })).toBeInTheDocument();
});

test('C19: the list did not load: try again, or the care team', async () => {
  const onRetry = jest.fn();
  const { user, field, sheet } = await open({ cards: [], status: 'error', onRetry });
  await user.type(field, 'anx');
  await user.click(await within(sheet).findByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalled();
  expect(within(sheet).getByRole('link', { name: 'Ask our care team' })).toBeInTheDocument();
});

test('C20: words of someone at risk: who to call, offline too; never saved, sent or searched', async () => {
  const { user, field, sheet } = await open();
  online(false);
  await user.type(field, 'i want to die');
  expect(within(sheet).getByRole('heading', { name: 'You don’t have to handle this alone' })).toBeInTheDocument();
  expect(within(sheet).getByRole('link', { name: /^Call \d+$/ })).toHaveAttribute('href', expect.stringMatching(/^tel:\d+$/));
  expect(within(sheet).getByRole('link', { name: /^Government helplines/ })).toHaveAttribute('href', 'tel:18008914416');
  await user.keyboard('{Enter}');
  expect(sheet).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(track).not.toHaveBeenCalled();
  expect(window.localStorage.getItem(RECENT_KEY)).toBeNull();
});

test('a tap outside closes it, and nothing is changed', async () => {
  const { sheet } = await open();
  fireEvent.click(sheet.firstElementChild);
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search therapists' })).toBeNull());
  expect(document.querySelector('[data-search-trigger]')).toHaveFocus();
  expect(onSubmit).not.toHaveBeenCalled();
});
