/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { track } from '@/analytics';
import { sheetManager } from '@/components/primitives/Sheet';
import { KIT_PANES, KIT_PEOPLE, KIT_VOCAB } from '@/app/kit/filterKitData';
import { withConditions } from '@/lib/filters/therapistFilters';
import { countMatches } from '@/lib/filters/selection';
import { TherapistFilters } from '..';
import { UNDO_MS } from '../UndoToast';

// 31 Dec design, section D: the row's menus and the sheet share one selection; a draft
// until Done / Show therapists; Clear with Undo.

jest.mock('../../../../analytics', () => ({ track: jest.fn() }));
const PEOPLE = withConditions(KIT_PEOPLE, KIT_VOCAB);
const applied = () => JSON.parse(screen.getByTestId('applied').textContent);
const events = () => track.mock.calls.filter(([n]) => n === 'filter_applied').map(([, p]) => [p.filter, p.value]);

function Harness({ initial = {} }) {
  const [sel, setSel] = useState(initial);
  return (
    <>
      <output data-testid="applied">{JSON.stringify(sel)}</output>
      <TherapistFilters panes={KIT_PANES} applied={sel} onApply={setSel} count={(s) => countMatches(PEOPLE, s)} />
    </>
  );
}
beforeAll(() => {
  globalThis.CSS ||= { escape: (v) => v };
  Element.prototype.scrollTo = jest.fn();
});
afterEach(() => { sheetManager.closeAll(); track.mockClear(); });
const tap = (name) => userEvent.click(screen.getByRole('button', { name }));
const gone = (name) => waitFor(() => expect(screen.queryByRole('dialog', { name })).toBeNull());

test('therapist type: one tap applies and closes; the pill and the sheet show the same choice (D1, D2, D8)', async () => {
  render(<Harness />);
  await tap('Therapist type: All');
  const menu = await screen.findByRole('dialog', { name: 'Therapist type' });
  expect(within(menu).getByRole('button', { name: 'All Therapists' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(within(menu).getByRole('button', { name: 'Clinical Psychologist' }));
  await gone('Therapist type');
  expect(applied()).toEqual({ type: ['clinical-psychologist'] });
  expect(events()).toEqual([['type', 'Clinical Psychologist']]);
  expect(screen.getByRole('button', { name: 'Therapist type: Clinical Psychologist' })).toBeInTheDocument();
  await tap('Filters (1)');
  const sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getByRole('radio', { name: 'Clinical Psychologist' })).toBeChecked();
});

test('a menu keeps a draft until Done; Esc keeps the old filters (D3, D4)', async () => {
  render(<Harness initial={{ language: ['Tamil'] }} />);
  await tap('Language: Tamil');
  let menu = await screen.findByRole('dialog', { name: 'Language' });
  await userEvent.click(within(menu).getByRole('checkbox', { name: 'Hindi' }));
  await userEvent.keyboard('{Escape}');
  await gone('Language');
  expect(applied()).toEqual({ language: ['Tamil'] });
  await tap('Language: Tamil');
  menu = await screen.findByRole('dialog', { name: 'Language' });
  expect(within(menu).getByRole('checkbox', { name: 'Hindi' })).not.toBeChecked();
  await userEvent.click(within(menu).getByRole('checkbox', { name: 'Hindi' }));
  await userEvent.click(within(menu).getByRole('button', { name: 'Done' }));
  await gone('Language');
  expect(applied()).toEqual({ language: ['Tamil', 'Hindi'] });
  expect(screen.getByRole('button', { name: 'Language: Tamil +1' })).toBeInTheDocument();
});

test('See all opens the sheet on Expertise with the menu\'s own ticks; the cross keeps the old filters', async () => {
  render(<Harness />);
  await tap('Expertise');
  const menu = await screen.findByRole('dialog', { name: 'Expertise' });
  await userEvent.click(within(menu).getByRole('checkbox', { name: 'Stress' }));
  await userEvent.click(within(menu).getByRole('button', { name: 'See all' }));
  const sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getByRole('tab', { name: 'Expertise, 1 chosen' })).toHaveAttribute('aria-selected', 'true');
  expect(within(sheet).getByRole('checkbox', { name: 'Stress' })).toBeChecked();
  await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
  await gone('Filters');
  expect(applied()).toEqual({});
  expect(events()).toEqual([]);
});

test('price: a quick limit, and the slider agrees (D6)', async () => {
  render(<Harness />);
  await tap('Price');
  const menu = await screen.findByRole('dialog', { name: 'Price' });
  await userEvent.click(within(menu).getByRole('radio', { name: 'Under ₹1,500' }));
  const high = within(menu).getByRole('slider', { name: 'Highest price' });
  expect(high).toHaveAttribute('aria-valuetext', '₹1,500');
  fireEvent.change(high, { target: { value: '5' } });
  expect(high).toHaveAttribute('aria-valuetext', '₹1,200');
  expect(within(menu).getByRole('radio', { name: 'Under ₹1,500' })).not.toBeChecked();
  await userEvent.click(within(menu).getByRole('button', { name: 'Done' }));
  await gone('Price');
  expect(applied()).toEqual({ price: ['749-1200'] });
});

test('Clear removes every filter with Undo for 5 seconds (D18)', () => {
  jest.useFakeTimers();
  try {
    const before = { type: ['psychiatrists'], language: ['Hindi'] };
    render(<Harness initial={before} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(applied()).toEqual({});
    expect(events()).toEqual([['type', 'Any'], ['language', 'Any']]);
    expect(screen.getByText('Filters cleared')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(applied()).toEqual(before);
    expect(screen.queryByText('Filters cleared')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    act(() => jest.advanceTimersByTime(UNDO_MS));
    expect(screen.queryByText('Filters cleared')).toBeNull();
    expect(applied()).toEqual({});
  } finally {
    jest.useRealTimers();
  }
});
