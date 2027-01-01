/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ALL_TYPES, TYPE_LOOK } from '@/lib/filters/filterLook';
import { FilterChipRow } from '..';

// 31 Dec design (Figma 11071:15669): Filters with its count and Clear, the therapist
// type, then a pill per filter that shows its choice.

beforeAll(() => { globalThis.CSS ||= { escape: (v) => v }; });

const CHIPS = [
  { id: 'expertise', label: 'Expertise', text: 'Expertise', on: false },
  { id: 'language', label: 'Language', text: 'Tamil', on: true },
];
const type = { id: 'type', option: ALL_TYPES, on: false };

test('nothing on: Filters, All and the names, in order; no Clear', async () => {
  const onFilters = jest.fn();
  const onOpen = jest.fn();
  render(<FilterChipRow type={type} chips={[CHIPS[0]]} onFilters={onFilters} onOpen={onOpen} />);
  const row = screen.getByRole('group', { name: 'Filters' });
  expect(within(row).getAllByRole('button').map((b) => b.textContent)).toEqual(['Filters', 'All', 'Expertise']);
  await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect(onFilters).toHaveBeenCalledTimes(1);
  const pill = screen.getByRole('button', { name: 'Expertise' });
  await userEvent.click(pill);
  expect(onOpen).toHaveBeenCalledWith('expertise', pill);
});

test('filters on: the count, Clear beside it (focus stays in the pill), each choice in place of its name', async () => {
  const onClear = jest.fn();
  render(<FilterChipRow type={{ id: 'type', option: TYPE_LOOK[0], on: true }} chips={CHIPS} count={2} openId="language" onClear={onClear} />);
  expect(screen.getByRole('button', { name: 'Therapist type: Consultant Psychologist' })).toHaveAttribute('data-active');
  const language = screen.getByRole('button', { name: 'Language: Tamil' });
  expect(language).toHaveTextContent(/^Tamil$/);
  expect(language).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: 'Expertise' })).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(onClear).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Filters (2)' })).toHaveFocus();
});

test('reveal scrolls a pill out of view into the row, sideways', () => {
  const { container, rerender } = render(<FilterChipRow type={type} chips={CHIPS} />);
  const scroller = container.querySelector('[data-filter-chip-row] > div');
  scroller.scrollTo = jest.fn();
  Object.defineProperty(scroller, 'clientWidth', { value: 300 });
  scroller.getBoundingClientRect = () => ({ left: 0, width: 300 });
  container.querySelector('[data-chip="language"]').getBoundingClientRect = () => ({ left: 320, width: 80 });
  rerender(<FilterChipRow type={type} chips={CHIPS} reveal={{ id: 'language' }} />);
  expect(scroller.scrollTo).toHaveBeenCalledWith({ left: 116 });
});
