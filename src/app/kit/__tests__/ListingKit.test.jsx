/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListingKit } from '../ListingKit';
import { FILTER_CHIPS, FILTER_PANES } from '@/components/composites/TherapistFilters/filterConfig';

// D8: the kit's listing parts show the listing's own panes and chips (D2.6
// filterConfig), with no Conditions pane.

test('the chips are the shared filter\'s, after Filters', () => {
  render(<ListingKit />);
  const row = within(screen.getByRole('group', { name: 'Filters, a price applied (example)' }));
  for (const c of FILTER_CHIPS) expect(row.getByRole('button', { name: c.label })).toBeInTheDocument();
  expect(row.queryByRole('button', { name: /Price/ })).toBeNull();
});

test('the sheet\'s rail is FILTER_PANES, with no Conditions pane', async () => {
  render(<ListingKit />);
  await userEvent.click(screen.getByRole('button', { name: 'Open the listing sheet' }));
  const sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getAllByRole('tab').map((t) => t.textContent)).toEqual(FILTER_PANES.map((p) => p.label));
  expect(within(sheet).queryByRole('tab', { name: 'Conditions' })).toBeNull();
});
