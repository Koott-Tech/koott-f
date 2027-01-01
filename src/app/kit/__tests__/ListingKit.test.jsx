/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KIT_PANES } from '../filterKitData';
import { ListingKit } from '../ListingKit';
import { FILTER_CHIPS, tabsOf } from '@/components/composites/TherapistFilters/filterConfig';

// The kit's listing parts show the listing's own tabs and pills (filterConfig).

test('the chips are the shared filter\'s, after Filters', () => {
  render(<ListingKit />);
  const row = within(screen.getByRole('group', { name: 'Filters, a price applied (example)' }));
  for (const c of FILTER_CHIPS) expect(row.getByRole('button', { name: new RegExp(`^${c.label}`) })).toBeInTheDocument();
});

test('the sheet\'s tabs are the shared filter\'s', async () => {
  render(<ListingKit />);
  await userEvent.click(screen.getByRole('button', { name: 'Open the listing sheet' }));
  const sheet = await screen.findByRole('dialog', { name: 'Filters' });
  expect(within(sheet).getAllByRole('tab').map((t) => t.textContent)).toEqual(tabsOf(KIT_PANES).map((p) => p.label));
});
