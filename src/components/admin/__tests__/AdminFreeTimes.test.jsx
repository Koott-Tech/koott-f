/** @jest-environment jsdom */
// The free times under a time field (finance's edit window): a refusal or a failed read says so and
// signs nobody out. Real request code; only fetch is made up, with koott-b's answers.
import { render, screen } from '@testing-library/react';
import AdminFreeTimes from '@/components/admin/AdminFreeTimes';
import { storeAuthData } from '@/lib/api/session';

const answer = (status, body) => ({ ok: status < 400, status, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) });
const show = (props) => render(<AdminFreeTimes suggestionsOnly psychologistId="p1" date="2026-12-24" onChange={() => {}} {...props} />);

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
  storeAuthData({ user: { id: 1, role: 'finance' }, remember: true });
});
afterEach(() => { jest.restoreAllMocks(); });

test('koott-b refuses the free times (role finance): still signed in, and no claim that the day is full', async () => {
  global.fetch = jest.fn().mockResolvedValue(answer(403, { success: false, code: 'FORBIDDEN', message: 'Insufficient permissions' }));
  show();
  expect(await screen.findByText('Could not load the free times.')).toBeTruthy();
  expect(screen.queryByText(/No free times/)).toBeNull();
  expect(localStorage.getItem('userData')).not.toBeNull();
  expect(localStorage.getItem('auth_error')).toBeNull();
});

test('a day without free times says that', async () => {
  global.fetch = jest.fn().mockResolvedValue(answer(200, { success: true, data: { availability: [{ date: '2026-12-24', available_slots: [] }] } }));
  show();
  expect(await screen.findByText('No free times that day in the therapist\'s hours.')).toBeTruthy();
});
