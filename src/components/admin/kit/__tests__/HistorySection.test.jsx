/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('../../../../lib/backendApi.js', () => ({ adminApi: { getRecordHistory: jest.fn() } }));

import { adminApi } from '@/lib/backendApi';
import { HistorySection, clearHistoryCache } from '@/components/admin/kit';

beforeEach(() => {
  clearHistoryCache();
  adminApi.getRecordHistory.mockReset();
});

const change = {
  id: 'e2', verb: 'changed', at: '2026-12-03T04:32:00Z',
  actor: { email: 'ops@koott.in' }, details: { field: 'status', from: 'booked', to: 'no_show' },
};
const view = { id: 'e1', verb: 'viewed', at: '2026-12-03T04:00:00Z', actor: { email: 'a@koott.in' }, details: null };

test('lists changes, collapses views, and reuses the cache on reopen', async () => {
  adminApi.getRecordHistory.mockResolvedValue([change, view]);
  const { unmount } = render(<HistorySection recordId="s1" />);
  expect(await screen.findByText('Status changed Upcoming → No-show')).toBeInTheDocument();
  expect(screen.getByText('Viewed once')).toBeInTheDocument();
  unmount();
  render(<HistorySection recordId="s1" />);
  expect(await screen.findByText('Status changed Upcoming → No-show')).toBeInTheDocument();
  expect(adminApi.getRecordHistory).toHaveBeenCalledTimes(1);
});

test('a 403 is a quiet note; other errors offer Retry', async () => {
  adminApi.getRecordHistory.mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status: 403 }));
  const first = render(<HistorySection recordId="s2" />);
  expect(await screen.findByText('History is visible to admins.')).toBeInTheDocument();
  first.unmount();

  adminApi.getRecordHistory.mockRejectedValueOnce(Object.assign(new Error('Server down'), { status: 500 }));
  render(<HistorySection recordId="s3" />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Server down');
  adminApi.getRecordHistory.mockResolvedValueOnce([]);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('No changes yet.')).toBeInTheDocument();
});

test('entries renders the given entries without fetching', () => {
  render(<HistorySection recordId="s9" entries={[change, view]} />);
  expect(screen.getByText('Status changed Upcoming → No-show')).toBeInTheDocument();
  expect(screen.getByText('Viewed once')).toBeInTheDocument();
  expect(adminApi.getRecordHistory).not.toHaveBeenCalled();
});
