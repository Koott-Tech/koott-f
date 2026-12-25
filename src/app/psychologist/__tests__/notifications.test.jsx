/** @jest-environment jsdom */
// A therapist's notices (story 5.3): koott-b answers 20 at a time, so the page counts them all and loads
// more, and none is left out after one was read or deleted. Everybody is made up.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const mockUser = { id: 'p1', role: 'psychologist' };
let mockRows;
const mockApi = {
  getNotifications: jest.fn(async ({ page, limit, unread_only }) => {
    const rows = mockRows.filter((n) => !unread_only || !n.is_read);
    return { success: true, data: { notifications: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: rows.length } } };
  }),
  getUnreadNotificationCount: jest.fn(async () => ({ success: true, data: { unread_count: mockRows.filter((n) => !n.is_read).length } })),
  markNotificationAsRead: jest.fn(async (id) => { mockRows = mockRows.map((n) => (n.id === id ? { ...n, is_read: true } : n)); }),
  deleteNotification: jest.fn(async (id) => { mockRows = mockRows.filter((n) => n.id !== id); }),
};
jest.mock('../../../lib/api/staff', () => ({ psychologistApi: new Proxy({}, { get: (_t, name) => (...a) => mockApi[name](...a) }) }));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));

const notices = (count) => Array.from({ length: count }, (_, i) => ({
  id: `n${i + 1}`, title: `Notice ${i + 1}`, message: 'Asha Sample has rescheduled a session', client_name: 'Asha Sample', is_read: false, created_at: new Date(Date.now() - (i + 1) * 3600000 - 1000).toISOString(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  global.CSS = global.CSS || { escape: (s) => s };
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

const show = async (count) => {
  mockRows = notices(count);
  const Page = require('../notifications/page').default;
  render(<Page />);
  await screen.findByText('Notice 1');
};
const titles = () => screen.queryAllByText(/^Notice \d+$/).map((n) => Number(n.textContent.slice(7)));
const press = (n, name) => act(async () => { fireEvent.click(within(screen.getByText(`Notice ${n}`).closest('li')).getByRole('button', { name })); });
const upTo = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const MORE = { name: 'Load More Notifications' };
const more = () => act(async () => { fireEvent.click(screen.getByRole('button', MORE)); });
const total = () => Number(screen.getByText('Total').parentElement.textContent.replace(/\D/g, ''));

test('45 notices: all are counted, and the button brings the rest', async () => {
  await show(45);
  expect(titles()).toEqual(upTo(1, 20));
  expect(total()).toBe(45);
  expect(screen.getByText('1 hour ago')).toBeTruthy();
  await more();
  expect(titles()).toEqual(upTo(1, 40));
  await more();
  expect(titles()).toEqual(upTo(1, 45));
  expect(screen.queryByRole('button', MORE)).toBeNull();
}, 20000); // the first one here loads the page

test('everything is there already: no button', async () => {
  await show(20);
  expect(screen.queryByRole('button', MORE)).toBeNull();
});

test('some deleted before the next page is read: none is left out, none is there twice', async () => {
  await show(45);
  await press(3, 'Delete notification');
  await press(4, 'Delete notification');
  expect(total()).toBe(43);
  while (screen.queryByRole('button', MORE)) await more();
  expect(titles()).toEqual([1, 2, ...upTo(5, 45)]);
});

test('Unread: what was read stays in view, and the others still come', async () => {
  await show(45);
  await act(async () => { fireEvent.click(screen.getByRole('tab', { name: /unread/i })); });
  await waitFor(() => expect(mockApi.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 20, unread_only: true }));
  await screen.findByText('Notice 1');
  for (const n of upTo(1, 12)) await press(n, 'Mark as read');
  await press(1, 'Delete notification'); // read already: koott-b no longer counts it here
  expect(total()).toBe(33);
  while (screen.queryByRole('button', MORE)) await more();
  expect(titles()).toEqual(upTo(2, 45));
});

test('the next page does not come: the rows stay, and the button can be pressed again', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await show(25);
  mockApi.getNotifications.mockRejectedValueOnce(new Error('made up'));
  await more();
  expect(titles()).toEqual(upTo(1, 20));
  await more();
  expect(titles()).toEqual(upTo(1, 25));
});
