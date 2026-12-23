/** @jest-environment jsdom */
// Story 5.6: koott-b shows a therapist's hours without the booked and blocked ones. Whatever is
// saved from that list must say only what was changed, or those hours are lost for good.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { hourChanges, hoursOf } from '@/lib/workingHours';

const mockUser = { id: 't1', first_name: 'Gauri', role: 'psychologist' };
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
const mockShow = { showError: jest.fn(), showSuccess: jest.fn() };
jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => mockShow }));
jest.mock('../../../lib/api/session', () => ({ ...jest.requireActual('../../../lib/api/session'), hasSession: () => true }));
const mockApi = {};
const mockDay = jest.fn();
jest.mock('../../../lib/api/staff', () => ({
  psychologistApi: new Proxy({}, { get: (_, name) => (mockApi[name] ||= jest.fn(async () => ({ success: true, data: [] }))) }),
  availabilityEditorApi: { day: (...a) => mockDay(...a) },
}));

const Page = require('../availability/page').default;
// 10:00 is booked and 15:00 blocked: koott-b leaves both out and says so nowhere.
const DAY = { id: 'd1', date: '2026-12-09', time_slots: ['9:00 AM', '11:00', '11:00'] };
const answer = { success: true, data: { availability: [DAY], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } } };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), advanceTimers: true });
  Object.keys(mockApi).forEach((k) => delete mockApi[k]);
  mockApi.getAvailability = jest.fn(async () => answer);
  mockApi.changeAvailability = jest.fn(async () => ({ success: true, data: { ...DAY, blocked_count: 0, blocked_slots: [] } }));
  mockDay.mockReset().mockImplementation(async () => ({ ok: true, status: 200, json: async () => answer }));
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test('one hour is one hour, however it was stored', () => {
  expect(hoursOf(['9:00 AM', '09:00', '09:00:00', '2:30PM', null, 'x'])).toEqual(['09:00', '14:30']);
  expect(hourChanges(['9:00 AM', '11:00'], ['11:00', '16:00'])).toEqual({ add: ['16:00'], remove: ['09:00'] });
  expect(hourChanges(['9:00 AM'], ['09:00'])).toEqual({ add: [], remove: [] });
});

test('the pencil sends what was changed, never the list', async () => {
  render(<Page />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit availability' }));
  const hour = (name) => screen.getByRole('button', { name });
  const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').length;
  expect(pressed()).toBe(2);
  fireEvent.click(hour(/^11:00/));
  fireEvent.click(hour(/^0?4:00 PM|^16:00/));
  await act(async () => { fireEvent.click(hour('Save changes')); });
  expect(mockApi.changeAvailability.mock.calls).toEqual([[{ date: '2026-12-09', add: ['16:00'], remove: ['11:00'] }]]);
});

test('Add New Availability opens a day that has hours, and sends the new ones alone', async () => {
  render(<Page />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add New Availability' }));
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: '9' })[0]); });
  expect(mockShow.showError).not.toHaveBeenCalled();
  expect(await screen.findByText('Existing Availability')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: /^4:00 PM/ }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add Availability' })); });
  expect(mockApi.changeAvailability.mock.calls).toEqual([[{ date: '2026-12-09', add: ['16:00'] }]]);
});

test('Clean Duplicates only asks koott-b for it, and reads the list again', async () => {
  render(<Page />);
  await screen.findByRole('button', { name: 'Edit availability' });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Clean Duplicates' })); });
  await waitFor(() => expect(mockApi.getAvailability).toHaveBeenCalledTimes(2));
  expect(mockApi.cleanAvailability.mock.calls).toEqual([[]]);
  expect(mockApi.changeAvailability).not.toHaveBeenCalled();
});

const addAt = async (name) => {
  fireEvent.click(await screen.findByRole('button', { name: 'Add New Availability' }));
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: '9' })[0]); });
  fireEvent.click(screen.getByRole('checkbox', { name }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add Availability' })); });
};

test('a save that koott-b refuses: its words once, and what was picked stays', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const words = 'This day was changed by someone else at the same moment. Please try again.';
  mockApi.changeAvailability.mockImplementation(async () => { throw Object.assign(new Error(words), { status: 409, code: 'DAY_CHANGED' }); });
  render(<Page />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit availability' }));
  fireEvent.click(screen.getByRole('button', { name: /^11:00/ }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save changes' })); });
  expect(mockShow.showError.mock.calls).toEqual([[words, 'Update Error']]);
  expect(screen.getByRole('button', { name: /^11:00/ }).getAttribute('aria-pressed')).toBe('false');
  mockShow.showError.mockClear();
  await addAt(/^4:00 PM/);
  expect(mockShow.showError.mock.calls).toEqual([[words, 'Add Error']]);
  expect(screen.getByRole('checkbox', { name: /^4:00 PM/ }).checked).toBe(true);
});

test('an hour that Google has as taken: told, and no success message over it', async () => {
  mockApi.changeAvailability.mockImplementation(async () => ({ success: true, data: { ...DAY, blocked_count: 1, blocked_slots: ['16:00'] } }));
  render(<Page />);
  await addAt(/^4:00 PM/);
  expect(mockShow.showError.mock.calls[0][0]).toContain('16:00');
  expect(mockShow.showSuccess).not.toHaveBeenCalled();
});

test.each([['Clean Duplicates', 'cleanAvailability'], ['Delete availability', 'deleteAvailability']])('%s refused: told, and the hours stay on the page', async (name, call) => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  mockApi[call] = jest.fn(async () => { throw new Error('Made-up words.'); });
  render(<Page />);
  await screen.findByRole('button', { name: 'Edit availability' });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
  expect(mockShow.showError.mock.calls.map(([words]) => words)).toEqual([expect.stringContaining('Made-up words.')]);
  expect(screen.getByRole('button', { name: 'Edit availability' })).toBeTruthy();
});
