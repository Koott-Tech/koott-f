/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

import BoardRoot from '@/components/admin/BoardRoot';
import { FilterPanel, FilterPanelButton } from '@/components/admin/kit';

const CONFIG = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: [
    { value: 'booked', label: 'Booked' },
    { value: 'completed', label: 'Completed' },
  ] },
  { key: 'session_type', label: 'Session type', type: 'select', options: [{ value: 'individual', label: 'Individual' }] },
  { key: 'date', label: 'Date', type: 'dateRange' },
];

function fake(filters, activeCount = 0) {
  return { filters, activeCount, setFilter: jest.fn(), reset: jest.fn(), params: {}, applyParams: jest.fn(), matches: () => false };
}

test('checkbox groups write the new list in option order; Clear all resets', () => {
  const f = fake({ status: ['completed'], session_type: '', date: { from: '', to: '' } }, 1);
  render(<BoardRoot><FilterPanel config={CONFIG} filters={f} /></BoardRoot>);
  const panel = screen.getByRole('complementary', { name: 'Filters' });
  const group = within(panel).getByRole('group', { name: 'Status' });
  expect(within(group).getByRole('checkbox', { name: 'Completed' })).toBeChecked();
  fireEvent.click(within(group).getByRole('checkbox', { name: 'Booked' }));
  expect(f.setFilter).toHaveBeenCalledWith('status', ['booked', 'completed']);
  fireEvent.click(within(panel).getByRole('button', { name: 'Clear all' }));
  expect(f.reset).toHaveBeenCalled();
});

test('collapses to a rail and opens again', () => {
  const f = fake({ status: [], session_type: '', date: { from: '', to: '' } });
  render(<BoardRoot><FilterPanel config={CONFIG} filters={f} /></BoardRoot>);
  fireEvent.click(screen.getByRole('button', { name: 'Hide filters' }));
  expect(screen.queryByRole('group', { name: 'Status' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show filters' }));
  expect(screen.getByRole('group', { name: 'Status' })).toBeInTheDocument();
});

test('FilterPanelButton shows the count and opens the filters in a drawer', () => {
  const f = fake({ status: ['booked'], session_type: 'individual', date: { from: '', to: '' } }, 2);
  render(<BoardRoot><FilterPanelButton config={CONFIG} filters={f} /></BoardRoot>);
  fireEvent.click(screen.getByRole('button', { name: 'Filters (2)' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('group', { name: 'Status' })).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Clear all' }));
  expect(f.reset).toHaveBeenCalled();
});
