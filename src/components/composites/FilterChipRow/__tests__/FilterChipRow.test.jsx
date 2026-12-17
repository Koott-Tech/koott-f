/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterChipRow, chipText } from '..';

// Story 3.15: the shared chip row. Chips come as props; a chip with a count is
// active and says it; "Filters" is active when any chip is.

const CHIPS = [
  { id: 'expertise', label: 'Expertise' },
  { id: 'language', label: 'Language' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
];

describe('FilterChipRow', () => {
  test('draws Filters, then one chip per prop, in order', () => {
    render(<FilterChipRow chips={CHIPS} onOpen={() => {}} />);
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['Filters', 'Expertise', 'Language', 'Availability', 'Price']);
    expect(screen.getByRole('group', { name: 'Filters' })).toBeInTheDocument();
    screen.getAllByRole('button').forEach((b) => expect(b).toHaveAttribute('aria-haspopup', 'dialog'));
  });

  test('a chip with applied values is active and shows its count; Filters turns active', () => {
    render(<FilterChipRow chips={CHIPS.map((c) => (c.id === 'expertise' ? { ...c, count: 2 } : c))} onOpen={() => {}} />);
    const chip = screen.getByRole('button', { name: 'Expertise · 2' });
    expect(chip).toHaveAttribute('data-active');
    expect(screen.getByRole('button', { name: 'Filters' })).toHaveAttribute('data-active');
    expect(screen.getByRole('button', { name: 'Language' })).not.toHaveAttribute('data-active');
  });

  test('nothing applied: no chip is active', () => {
    render(<FilterChipRow chips={CHIPS} onOpen={() => {}} />);
    expect(screen.getByRole('button', { name: 'Filters' })).not.toHaveAttribute('data-active');
  });

  test('onOpen gets the chip id, or null for Filters', async () => {
    const onOpen = jest.fn();
    render(<FilterChipRow chips={CHIPS} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: 'Price' }));
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(onOpen.mock.calls).toEqual([['price'], [null]]);
  });

  test('chipText', () => {
    expect(chipText('Expertise', 0)).toBe('Expertise');
    expect(chipText('Expertise', undefined)).toBe('Expertise');
    expect(chipText('Language', 3)).toBe('Language · 3');
  });

  // Story 4.1: an active chip off-screen is brought into view on Apply (`reveal`).
  test('reveal scrolls the row sideways to the chip, once per object; none by default', () => {
    const { container, rerender } = render(<FilterChipRow chips={CHIPS} onOpen={() => {}} />);
    const row = container.querySelector('[data-filter-chip-row] > div');
    row.scrollTo = jest.fn();
    Object.defineProperty(row, 'clientWidth', { value: 200, configurable: true });
    row.getBoundingClientRect = () => ({ left: 0, width: 200 });
    const price = container.querySelector('[data-chip="price"]');
    price.getBoundingClientRect = () => ({ left: 400, width: 80 });
    rerender(<FilterChipRow chips={CHIPS} onOpen={() => {}} />);
    expect(row.scrollTo).not.toHaveBeenCalled();
    rerender(<FilterChipRow chips={CHIPS} onOpen={() => {}} reveal={{ id: 'price' }} />);
    expect(row.scrollTo).toHaveBeenCalledWith({ left: 296 });
  });

  test('filtersActive turns Filters green with no chip active (a pane with no chip of its own)', () => {
    render(<FilterChipRow chips={CHIPS} onOpen={() => {}} filtersActive />);
    expect(screen.getByRole('button', { name: 'Filters' })).toHaveAttribute('data-active');
    expect(screen.getByRole('button', { name: 'Expertise' })).not.toHaveAttribute('data-active');
  });
});

