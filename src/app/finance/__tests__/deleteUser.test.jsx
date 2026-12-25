/** @jest-environment jsdom */
// Story 5.5, last part: koott-b's own reason when it refuses to delete a user. Story 5.8: what is deleted
// and what stays, all reasons at once, and a name that is left in staff's texts.
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import FinanceUsersPage from '@/app/finance/users/page';
import { adminApi } from '@/lib/api/staff';
import { storeAuthData } from '@/lib/api/session';

const mockNote = { showError: jest.fn(), showSuccess: jest.fn() };
jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => mockNote }));
const mockAuth = { user: { id: 'u' }, isAuthenticated: () => true, hasRole: () => true, isLoading: false };
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
const mockRouter = { push: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

beforeAll(() => {
  global.CSS = global.CSS || { escape: (s) => String(s) };
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  storeAuthData({ user: { id: 'u' }, remember: true });
  jest.spyOn(adminApi, 'getUsers').mockResolvedValue({ success: true, data: { users: [{ id: 'u1', name: 'Made Up', email: 'made.up@example.test' }], pagination: { total: 1 } } });
});

const reply = (status, body) => ({ ok: status < 400, status, statusText: '', headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, text: async () => JSON.stringify(body) });
let readAgain;
const remove = async (answer) => {
  global.fetch = jest.fn(answer);
  render(<FinanceUsersPage />);
  fireEvent.keyDown(await screen.findByRole('button', { name: 'More actions' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('Are you sure you want to delete Made Up? This cannot be undone. The client’s name, contact details, login, notes, chats and files are deleted. Payments and receipts stay, without the name.');
  const before = adminApi.getUsers.mock.calls.length;
  readAgain = () => adminApi.getUsers.mock.calls.length - before;
  await act(async () => { fireEvent.click([...dialog.querySelectorAll('button')].find((b) => /delete/i.test(b.textContent))); });
  await waitFor(() => expect([...mockNote.showError.mock.calls, ...mockNote.showSuccess.mock.calls]).toHaveLength(1));
  // The notice opens under the question: it can only be read once that has closed.
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  return (mockNote.showError.mock.calls[0] || mockNote.showSuccess.mock.calls[0]);
};

const STAFF_CLIENT = 'Nothing was deleted. This person has a staff role and also a client record, which may hold sessions and payments. Decide what happens to those first.';

test('a staff member who is also a client: koott-b’s reason, in the same notice', async () => {
  expect(await remove(async () => reply(409, { success: false, code: 'HAS_CLIENT_RECORD', message: STAFF_CLIENT }))).toEqual([STAFF_CLIENT, 'Delete Error', { duration: 0 }]);
  expect(readAgain()).toBe(0);
});

test('a superadmin: the reason, and nobody is signed out', async () => {
  expect(await remove(async () => reply(403, { success: false, message: 'Cannot delete superadmin user', error: null, statusCode: 400 }))).toEqual(['Cannot delete superadmin user', 'Delete Error']);
  expect(localStorage.getItem('userData')).not.toBeNull();
});

test('several reasons (5.8): all of them, until somebody closes the notice', async () => {
  const message = 'Nothing was deleted. This client is paying for a booking just now. Try again in an hour. 1 paid session is left. Hold it or refund it first.';
  expect(await remove(async () => reply(409, { success: false, code: 'PAYMENT_IN_PROGRESS', message, reasons: [] }))).toEqual([message, 'Delete Error', { duration: 0 }]);
});

test('already gone (5.8): the list is read again', async () => {
  expect(await remove(async () => reply(404, { success: false, message: 'User not found' }))).toEqual(['User not found', 'Delete Error']);
  await waitFor(() => expect(readAgain()).toBe(1));
});

test.each([[0, ['User deleted successfully']], [2, ['User deleted successfully. 2 texts of staff may still name this client. Please look at them.', 'Success', { duration: 0 }]]])('deleted, with the name left in %s texts (5.8)', async (namesLeft, words) => {
  expect(await remove(async () => reply(200, { success: true, message: 'x', data: { recordKept: true, outside: 1, namesLeft } }))).toEqual(words);
});

test('no reason given: today’s text', async () => {
  expect(await remove(async () => { throw new TypeError('Failed to fetch'); })).toEqual(['Failed to delete user', 'Delete Error']);
});
