/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockUser = {
  id: 'u1',
  client_id: 'c1',
  email: 'asha@example.com',
  role: 'client',
  created_at: '2026-01-05T10:00:00Z',
  name: 'Asha Menon',
  profile: { first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999', child_name: 'Anya', child_age: 7, client_id: 'c1' },
};
const mockSummary = {
  client: { id: 'c1', userId: 'u1', name: 'Asha Menon', phone: '+919999999999', email: 'asha@example.com', createdAt: '2026-01-05' },
  stats: { sessions: 12, completed: 9, paid: 8, paidAmount: 12000, noShows: 1, cancelled: 2 },
  nextSession: { id: 's9', scheduledAt: '2099-01-01T10:00:00+05:30', status: 'booked', therapistName: 'Ravi Rao', sessionType: 'individual' },
  packages: [{ id: 'p1', name: 'Package of 4', used: 3, total: 4, therapistName: 'Ravi Rao', status: 'active', purchasedAt: '2026-06-01' }],
  recentSessions: [{ id: 's1', scheduledAt: '2026-11-01T10:00:00+05:30', status: 'completed', therapistName: 'Ravi Rao', sessionType: 'individual' }],
  payments: [{ id: 'pay1', amount: 1500, status: 'paid', createdAt: '2026-11-01T09:00:00Z', sessionType: 'individual' }],
  notes: [{ leadId: 'l1', text: 'Prefers evenings', at: '2026-10-01T09:00:00Z' }],
  leadSource: { label: 'Instagram', first: 'Instagram', firstChannel: 'organic_social' },
  timeline: [{ at: '2026-11-01T09:00:00Z', kind: 'payment', text: 'Payment paid — ₹1,500' }],
};
const mockApi = {
  getUsers: jest.fn(),
  getClientSummary: jest.fn(),
  deleteUser: jest.fn(),
  updateUser: jest.fn(),
  createUser: jest.fn(),
};
const mockMake = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({
  newPasswordApi: { make: (...a) => mockMake(...a) },
  adminApi: {
    getUsers: (...a) => mockApi.getUsers(...a),
    getClientSummary: (...a) => mockApi.getClientSummary(...a),
    deleteUser: (...a) => mockApi.deleteUser(...a),
    updateUser: (...a) => mockApi.updateUser(...a),
    createUser: (...a) => mockApi.createUser(...a),
    getRecordHistory: async () => [],
    listViews: async () => ({ success: true, data: { shared: [], mine: [] } }),
  },
}));

let mockRole = 'admin';
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'me', role: mockRole } }) }));

jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());
  for (const name of ['replaceState', 'pushState']) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      original(...args);
      notify();
    };
  }
  window.addEventListener('popstate', notify);
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => React.useSyncExternalStore(subscribe, () => window.location.pathname),
  };
});

import ClientsPage from '../ClientsPage';
import { clearClientSummaryCache } from '../useClientSummary';

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  mockRole = 'admin';
  go('/admin/users');
  clearClientSummaryCache();
  mockApi.getUsers.mockReset().mockResolvedValue({ success: true, data: { users: [mockUser], pagination: { total: 1 } } });
  mockApi.getClientSummary.mockReset().mockResolvedValue(mockSummary);
  mockApi.deleteUser.mockReset().mockResolvedValue({ success: true });
});

test('lists clients from /admin/users, 50 at a time', async () => {
  render(<ClientsPage />);
  expect(await screen.findByText('Showing 1 of 1 clients')).toBeInTheDocument();
  expect(mockApi.getUsers).toHaveBeenCalledWith({ role: 'client', page: 1, limit: 50 });
  expect(screen.getByRole('heading', { name: 'Clients' })).toBeInTheDocument();
  expect(screen.getByText('Asha Menon')).toBeInTheDocument();
  expect(screen.getByText('Child: Anya, 7 y')).toBeInTheDocument();
  expect(screen.getByText('+919999999999')).toBeInTheDocument();
  expect(mockApi.getClientSummary).not.toHaveBeenCalled();
});

test('?search= in the URL goes to the endpoint', async () => {
  go('/admin/users?search=asha');
  render(<ClientsPage />);
  await waitFor(() => expect(mockApi.getUsers).toHaveBeenCalledWith({ role: 'client', search: 'asha', page: 1, limit: 50 }));
});

test('a row opens the client drawer (?client=<clients.id>) with the summary', async () => {
  render(<ClientsPage />);
  fireEvent.click(await screen.findByText('Asha Menon'));
  expect(new URLSearchParams(window.location.search).get('client')).toBe('c1');
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(mockApi.getClientSummary).toHaveBeenCalledWith('c1');
  expect(within(dialog).getByText('Overview')).toBeInTheDocument();
  expect(within(dialog).getByText('₹12,000')).toBeInTheDocument();
  expect(within(dialog).getByText('Prefers evenings')).toBeInTheDocument();
  expect(within(dialog).getByText('Payment paid — ₹1,500')).toBeInTheDocument();
  expect(within(dialog).getByText('3 of 4 used')).toBeInTheDocument();
  // Sessions link to the Bookings page's drawer; more than 10 → "All bookings".
  const session = within(dialog).getAllByRole('link', { name: /Open the booking/ })[1];
  expect(session).toHaveAttribute('href', '/admin/bookings?booking=s1');
  expect(within(dialog).getByRole('link', { name: /All 12 bookings/ })).toHaveAttribute(
    'href',
    '/admin/bookings?status=all&client_id=c1',
  );
});

test('?open=<id> (⌘K search) becomes ?client=<id> and opens the drawer', async () => {
  go('/admin/users?open=c1');
  render(<ClientsPage />);
  expect(await screen.findByRole('dialog', { name: 'Asha Menon' })).toBeInTheDocument();
  const qs = new URLSearchParams(window.location.search);
  expect(qs.get('open')).toBeNull();
  expect(qs.get('client')).toBe('c1');
  expect(mockApi.getClientSummary).toHaveBeenCalledTimes(1);
});

test('Delete asks for the typed name, then deletes the login', async () => {
  render(<ClientsPage />);
  await screen.findByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: /More actions for Asha Menon|Actions for Asha Menon/ }));
  fireEvent.click(await screen.findByText('Delete'));
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete this client?' });
  expect(dialog).toHaveTextContent('This cannot be undone. The client’s name, contact details, login, notes, chats and files are deleted. Payments and receipts stay, without the name.');
  const confirm = within(dialog).getByRole('button', { name: 'Delete' });
  expect(confirm).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/Type “Asha Menon” to confirm/), { target: { value: 'asha menon' } });
  fireEvent.click(confirm);
  await waitFor(() => expect(mockApi.deleteUser).toHaveBeenCalledWith('u1'));
  await waitFor(() => expect(screen.queryByText('Asha Menon')).not.toBeInTheDocument());
});

const pressDelete = async () => {
  render(<ClientsPage />);
  await screen.findByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: /More actions for Asha Menon|Actions for Asha Menon/ }));
  fireEvent.click(await screen.findByText('Delete'));
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete this client?' });
  fireEvent.change(within(dialog).getByLabelText(/Type “Asha Menon” to confirm/), { target: { value: 'asha menon' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
};

test('a client with something open is not deleted: every reason stays to be read, and the client too (5.8)', async () => {
  const message = 'Nothing was deleted. A refund of this client is still open. Decide it first (Refunds), then delete the account. 2 sessions are still to come. Cancel or hold them first.';
  mockApi.deleteUser.mockRejectedValue(Object.assign(new Error(message), { status: 409, code: 'REFUND_OPEN' }));
  await pressDelete();
  expect(mockToast.error).toHaveBeenCalledWith('Couldn’t delete the client.', { description: message, duration: Infinity });
  expect(screen.getAllByText('Asha Menon').length).toBeGreaterThan(0);
  expect(mockApi.getUsers).toHaveBeenCalledTimes(1);
});

test.each([[404, 'User not found'], [500, 'Internal server error while deleting user'], [undefined, 'Failed to fetch']])('already gone, or not known (%s): the list is read again before another press (5.8)', async (status, message) => {
  mockApi.deleteUser.mockRejectedValue(Object.assign(new Error(message), { status }));
  await pressDelete();
  expect(mockToast.error).toHaveBeenCalledWith('Couldn’t delete the client.', { description: message, duration: Infinity });
  await waitFor(() => expect(mockApi.getUsers).toHaveBeenCalledTimes(2));
});

test.each([[0, undefined], [1, '1 text of staff may still name this client. Please look at it.'], [3, '3 texts of staff may still name this client. Please look at them.']])('says in how many texts of staff the name may stay: %s (5.8)', async (namesLeft, words) => {
  mockApi.deleteUser.mockResolvedValue({ success: true, data: { recordKept: true, outside: 0, namesLeft } });
  await pressDelete();
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Asha Menon deleted.', words && { description: words, duration: Infinity }));
});

test('Operations get no Delete (the server allows it to admins only)', async () => {
  mockRole = 'operations';
  render(<ClientsPage />);
  await screen.findByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: /More actions for Asha Menon|Actions for Asha Menon/ }));
  expect(await screen.findByText('Edit')).toBeInTheDocument();
  expect(screen.queryByText('Delete')).not.toBeInTheDocument();
  expect(screen.queryByText('New password…')).not.toBeInTheDocument();
});

// Story 5.10.
test('New password: from the row and from the drawer, by the login’s id', async () => {
  mockMake.mockReset().mockResolvedValue({ tempPassword: 'Made-up-Pa55!', email: 'asha@example.test' });
  render(<ClientsPage />);
  await screen.findByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: /Actions for Asha Menon/i }));
  fireEvent.click(await screen.findByText('New password…'));
  const question = await screen.findByRole('alertdialog', { name: 'New password for Asha Menon?' });
  fireEvent.click(within(question).getByRole('button', { name: 'New password' }));
  const shown = await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(mockMake.mock.calls).toEqual([['admin', 'client', 'u1']]);
  fireEvent.click(within(shown).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.click(screen.getByText('Asha Menon'));
  const drawer = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'More client actions' }));
  fireEvent.click(await screen.findByText('New password…'));
  const again = await screen.findByRole('alertdialog', { name: 'New password for Asha Menon?' });
  fireEvent.click(within(again).getByRole('button', { name: 'New password' }));
  await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(mockSummary.client).toMatchObject({ id: 'c1', userId: 'u1' }); // the drawer knows both
  expect(mockMake.mock.calls).toEqual([['admin', 'client', 'u1'], ['admin', 'client', 'u1']]);
});
