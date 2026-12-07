/** @jest-environment jsdom */
// Operations → Today (/operations) after its data loading moved into
// useTodayData (shared with admin Home, S3.3): same calls, same page.
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockStaff = { fetch: jest.fn(), leads: jest.fn(), tasks: jest.fn() };
jest.mock('../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockStaff.fetch(...a),
  leadsApi: { list: (...a) => mockStaff.leads(...a) },
  tasksApi: { list: (...a) => mockStaff.tasks(...a) },
}));
jest.mock('../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'me', role: 'operations' } }) }));

import OpsToday from '../OpsToday';
import { istToday } from '../useTodayData';

const today = istToday();

beforeEach(() => {
  mockStaff.fetch.mockReset().mockResolvedValue({
    sessions: [
      { id: 's2', scheduled_date: today, scheduled_time: '15:00:00', status: 'booked', client: { first_name: 'Kiran', last_name: 'Das' }, psychologist: { first_name: 'Ravi', last_name: 'Rao' } },
      { id: 's1', scheduled_date: today, scheduled_time: '09:30:00', status: 'booked', google_meet_link: 'https://meet.example/x', client: { first_name: 'Asha', last_name: 'Menon' }, psychologist: { first_name: 'Ravi', last_name: 'Rao' } },
      { id: 's3', scheduled_date: '2099-01-01', scheduled_time: '09:00:00', client: { first_name: 'Not', last_name: 'Today' } },
    ],
  });
  mockStaff.leads.mockReset().mockResolvedValue({
    leads: [
      ...Array.from({ length: 14 }, (_, i) => ({ id: `l${i}`, name: `Lead ${i}`, stage: 'new', source: 'instagram' })),
      { id: 'won', name: 'Done deal', stage: 'won' },
    ],
  });
  mockStaff.tasks.mockReset().mockResolvedValue({ tasks: [{ id: 't1', title: 'Call back', deadline: '2026-12-01T10:00:00Z', assignee: { name: 'Hari' } }] });
});

test('renders today’s sessions, up to 12 leads and overdue tasks with Operations links', async () => {
  render(<OpsToday base="/operations" />);
  expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
  await screen.findByText(/Asha Menon/);
  expect(mockStaff.fetch).toHaveBeenCalledWith('/admin/sessions/all', { query: { date: today, limit: 100, page: 1 } });
  expect(mockStaff.leads).toHaveBeenCalledWith({});
  expect(mockStaff.tasks).toHaveBeenCalledWith({ view: 'overdue' });

  // Sorted by time; only today's.
  const rows = screen
    .getAllByText((_, el) => el?.tagName === 'DIV' && el.className.includes('truncate') && / with /.test(el.textContent))
    .map((el) => el.textContent);
  expect(rows).toEqual(['Asha Menon with Ravi Rao', 'Kiran Das with Ravi Rao']);
  expect(screen.queryByText(/Not Today/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Meet' })).toHaveAttribute('href', 'https://meet.example/x');

  expect(await screen.findByRole('link', { name: /Lead 0/ })).toHaveAttribute('href', '/operations/leads?lead=l0');
  expect(screen.getAllByRole('link', { name: /^Lead \d+/ })).toHaveLength(12);
  expect(screen.queryByText('Done deal')).not.toBeInTheDocument();

  const task = await screen.findByRole('link', { name: /Call back/ });
  expect(task).toHaveAttribute('href', '/operations/tasks?task=t1');
  expect(within(task).getByText(/Due .* · Hari/)).toBeInTheDocument();
});
