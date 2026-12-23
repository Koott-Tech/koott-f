/** @jest-environment jsdom */
// Story 5.6: a therapist's pages read their sessions page by page until all are there, and a page
// that fails shows the failure, never a shorter list. Every person is made up.
import { render, screen, waitFor } from '@testing-library/react';

const mockUser = { id: 't1', first_name: 'Gauri', role: 'psychologist' };
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
const mockShow = { showError: jest.fn(), showSuccess: jest.fn(), showInfo: jest.fn() };
jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => mockShow }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => '/psychologist', useSearchParams: () => new URLSearchParams() }));
const mockSessions = jest.fn();
jest.mock('../../../lib/api/staff', () => ({ psychologistApi: { getSessions: (...a) => mockSessions(...a), getPrivateNotePasswordStatus: async () => ({ data: {} }) } }));

global.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const DAY = '2026-12-09'; // the day after the test's own today
const session = (id, first) => ({
  id, status: 'booked', session_type: 'individual', type: 'assessment', assessment_id: 'as1', client_id: `c-${id}`, package_id: `p-${id}`, psychologist_id: 't1',
  scheduled_date: DAY, scheduled_time: '10:00:00', booking_created_at: '2026-12-08T03:00:00Z', client: { id: `c-${id}`, first_name: first, last_name: 'Madeup' },
});
const PAGES = { 1: [session('s1', 'Aada')], 2: [session('s2', 'Bela')] };
const answer = ({ page }) => ({ success: true, data: { sessions: PAGES[page], pagination: { page, limit: 1, total: 2 } } });

beforeEach(() => { jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), advanceTimers: true }); jest.clearAllMocks(); jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

const PAGE_FILES = [['the dashboard', () => require('../page')], ['Sessions', () => require('../sessions/page')], ['Assessments', () => require('../assessments/page')]];

test.each(PAGE_FILES)('%s asks for every page', async (name, load) => {
  mockSessions.mockImplementation(async (q) => answer(q));
  const Page = load().default;
  render(<Page />);
  await waitFor(() => expect(mockSessions.mock.calls.map(([q]) => q.page)).toEqual([1, 2]));
  if (name !== 'the dashboard') expect((await screen.findAllByText(/Bela/)).length).toBeGreaterThan(0);
  expect(mockShow.showError).not.toHaveBeenCalled();
});

test.each(PAGE_FILES)('%s: a page that fails is said, and the first page alone is not shown', async (_, load) => {
  mockSessions.mockImplementation(async (q) => { if (q.page === 2) throw new Error('Made-up failure'); return answer(q); });
  const Page = load().default;
  render(<Page />);
  expect((await screen.findAllByText(/Made-up failure/)).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Aada/)).toBeNull();
});
