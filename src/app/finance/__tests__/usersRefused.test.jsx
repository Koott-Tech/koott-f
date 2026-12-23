/** @jest-environment jsdom */
// Finance > Users for the role finance: koott-b does not give that role the clients. The page says so,
// and nobody is signed out. A sign-in that is no longer valid still ends. Real request code, made-up fetch.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import FinanceUsersPage from '@/app/finance/users/page';
import { adminApi } from '@/lib/api/staff';
import { storeAuthData } from '@/lib/api/session';

jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => ({ showError: jest.fn(), showSuccess: jest.fn() }) }));
const mockAuth = { user: { id: 'u' }, isAuthenticated: () => true, hasRole: (r) => r === 'finance', isLoading: false };
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
const mockRouter = { push: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

const reply = (status, body) => ({ ok: status < 400, status, statusText: '', headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, text: async () => JSON.stringify(body) });
const REFUSED = { success: false, code: 'FORBIDDEN', error: 'Forbidden', message: 'Insufficient permissions' };

beforeAll(() => {
  global.CSS = global.CSS || { escape: (s) => String(s) };
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
beforeEach(() => { localStorage.clear(); storeAuthData({ user: { id: 'u' }, remember: true }); });
const signedIn = () => localStorage.getItem('userData') !== null && localStorage.getItem('auth_error') === null;

test('the client list is refused: the page says who can help, and nobody is signed out', async () => {
  global.fetch = jest.fn(async () => reply(403, REFUSED));
  render(<FinanceUsersPage />);
  expect(await screen.findByText('Your login can’t open the client list. Please ask an admin.')).toBeTruthy();
  expect(screen.queryByText('No users found')).toBeNull();
  expect(signedIn()).toBe(true);
});

test('adding a user is refused: koott-b’s words in the form, still signed in', async () => {
  global.fetch = jest.fn(async () => reply(403, REFUSED));
  render(<FinanceUsersPage />);
  fireEvent.click((await screen.findAllByRole('button', { name: 'Add User' }))[0]);
  fireEvent.change(screen.getByPlaceholderText('John'), { target: { value: 'Made' } });
  const form = screen.getByPlaceholderText('John').closest('form');
  form.querySelectorAll('input').forEach((i) => { if (!i.value && i.type !== 'checkbox') fireEvent.change(i, { target: { value: i.type === 'email' ? 'made.up@example.test' : i.type === 'password' ? 'Made-up-1234' : i.type === 'tel' ? '5550100' : 'Up' } }); });
  await act(async () => { fireEvent.submit(form); });
  await waitFor(() => expect(global.fetch.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(true));
  expect(await screen.findByText('Insufficient permissions')).toBeTruthy();
  expect(screen.getByPlaceholderText('John').value).toBe('Made');
  expect(signedIn()).toBe(true);
});

test('changing a user is refused: koott-b’s words, still signed in', async () => {
  global.fetch = jest.fn(async () => reply(403, REFUSED));
  await expect(adminApi.updateUser('u1', { first_name: 'Made' })).rejects.toMatchObject({ status: 403, message: 'Insufficient permissions' });
  expect(signedIn()).toBe(true);
});

test('a sign-in that is not valid any more is not a refusal', async () => {
  global.fetch = jest.fn(async () => reply(403, { error: 'Invalid token', message: 'Access denied' }));
  render(<FinanceUsersPage />);
  await waitFor(() => expect(localStorage.getItem('userData')).toBeNull());
});
