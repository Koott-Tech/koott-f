/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockApi = {
  getRecordHistory: jest.fn(async () => []),
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
};
const mockSuper = {
  getStaff: jest.fn(),
  changeStaffRole: jest.fn(),
  getRoleAccess: jest.fn(),
};
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }),
  superadminApi: new Proxy({}, { get: (_t, k) => (...a) => mockSuper[k](...a) }),
}));

let mockRole = 'superadmin';
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'me', role: mockRole }, isLoading: false }) }));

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
    useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  };
});

import RolesPage from '../RolesPage';
import { clearStaffCache } from '../useStaff';
import { accessOf, displayName, filterStaff, formatLastActive, replaceRow, roleChangeError, roleLabel } from '../rolesFormat';
import { clearHistoryCache } from '../../kit';
import { flatNavFor } from '../../../../lib/admin/nav';

const ROLES = [
  { role: 'superadmin', label: 'Superadmin' },
  { role: 'admin', label: 'Admin' },
  { role: 'operations', label: 'Operations' },
  { role: 'hr', label: 'HR' },
];
const person = (over) => ({
  id: 'u1',
  name: 'Asha Menon',
  email: 'asha@koott.in',
  role: 'admin',
  roleLabel: 'Admin',
  isActive: true,
  lastActive: '2026-12-01T04:30:00Z',
  createdAt: '2026-01-01T00:00:00Z',
  isSelf: false,
  ...over,
});
const STAFF = [
  person({ id: 'me', name: 'Hari', email: 'hari@koott.in', role: 'superadmin', roleLabel: 'Superadmin', isSelf: true }),
  person(),
  person({ id: 'u2', name: null, email: 'ravi@koott.in', role: 'operations', roleLabel: 'Operations', lastActive: null, isActive: false }),
];
const ACCESS = {
  areas: ['Clients', 'Rescheduling', 'Therapists'],
  roles: [
    { role: 'superadmin', label: 'Superadmin', dashboard: '/superadmin', allAdminAreas: true, areas: [] },
    { role: 'admin', label: 'Admin', dashboard: '/admin', allAdminAreas: true, areas: [] },
    {
      role: 'operations',
      label: 'Operations',
      dashboard: '/operations',
      allAdminAreas: false,
      areas: [
        { area: 'Clients', view: true, change: true, rules: [] },
        { area: 'Rescheduling', view: true, change: false, rules: [] },
      ],
    },
  ],
};

const go = (url) => window.history.replaceState(null, '', url);
const qs = () => new URLSearchParams(window.location.search);
const codeError = (code, status, message = 'server says no') => Object.assign(new Error(message), { code, status });

beforeEach(() => {
  mockRole = 'superadmin';
  go('/admin/roles');
  clearStaffCache({ all: true });
  clearHistoryCache();
  mockSuper.getStaff.mockReset().mockResolvedValue({ staff: STAFF, roles: ROLES });
  mockSuper.getRoleAccess.mockReset().mockResolvedValue(ACCESS);
  mockSuper.changeStaffRole.mockReset();
  mockApi.getRecordHistory.mockReset().mockResolvedValue([]);
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockToast.info.mockReset();
});

/** Open Asha's drawer, pick a role and press Change; returns the confirm dialog. */
async function startChange(roleName = 'Operations') {
  go('/admin/roles?staff=u1');
  render(<RolesPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(dialog).getByRole('radio', { name: roleName }));
  fireEvent.click(within(dialog).getByRole('button', { name: `Change to ${roleName}…` }));
  const confirm = await screen.findByRole('alertdialog');
  return { dialog, confirm };
}
const typeAndConfirm = (confirm, text = 'Asha Menon') => {
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: text } });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Change role' }));
};

test('helpers: names, labels, search, row replace, access marks', () => {
  expect(displayName({ name: null, email: 'x@y.in' })).toBe('x@y.in');
  expect(displayName({ name: '  ', email: 'x@y.in' })).toBe('x@y.in');
  expect(roleLabel('hr', ROLES)).toBe('HR');
  expect(roleLabel('finance')).toBe('Finance');
  expect(formatLastActive(null)).toBe('Never');
  expect(filterStaff(STAFF, 'RAVI').map((r) => r.id)).toEqual(['u2']);
  expect(filterStaff(STAFF, 'asha')).toHaveLength(1);
  expect(filterStaff(STAFF, '')).toBe(STAFF);
  expect(replaceRow(STAFF, { id: 'u1', role: 'hr' }).map((r) => r.role)).toEqual(['superadmin', 'hr', 'operations']);
  const [, admin, ops] = ACCESS.roles;
  expect(accessOf(admin, 'Therapists')).toBe('all');
  expect(accessOf(ops, 'Clients')).toBe('change');
  expect(accessOf(ops, 'Rescheduling')).toBe('view');
  expect(accessOf(ops, 'Therapists')).toBe('none');
});

test('roleChangeError: a clear message for each code', () => {
  const ctx = { name: 'Asha', from: 'Admin', to: 'HR' };
  expect(roleChangeError(codeError('UNKNOWN_ROLE', 400), ctx)).toMatchObject({ final: true, message: expect.stringContaining('isn’t a staff role') });
  expect(roleChangeError(codeError('NOT_STAFF', 404), ctx)).toMatchObject({ final: true, message: expect.stringContaining('isn’t on the staff list') });
  expect(roleChangeError(codeError('OWN_ROLE', 409), ctx)).toMatchObject({ final: true, message: expect.stringContaining('your own role') });
  expect(roleChangeError(codeError('LAST_SUPERADMIN', 409), ctx)).toMatchObject({ final: true, message: expect.stringContaining('last active superadmin') });
  expect(roleChangeError(codeError('CHANGED_MEANWHILE', 409), ctx)).toMatchObject({ final: true, reload: true, message: expect.stringContaining('Someone else changed Asha’s role from Admin') });
  expect(roleChangeError(codeError(undefined, 403), ctx)).toMatchObject({ final: true, message: 'Only superadmins can change roles.' });
  expect(roleChangeError(codeError(undefined, 0, 'Couldn’t reach the server.'), ctx)).toEqual({ final: false, message: 'Couldn’t reach the server.' });
});

test('nav: only superadmins see Roles & access', () => {
  expect(flatNavFor('superadmin').map((i) => i.href)).toContain('/admin/roles');
  expect(flatNavFor('admin').map((i) => i.href)).not.toContain('/admin/roles');
});

test('anyone but a superadmin sees "Superadmins only" and nothing is fetched', async () => {
  mockRole = 'admin';
  render(<RolesPage />);
  expect(screen.getByText(/Superadmins only/)).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  await act(async () => {});
  expect(mockSuper.getStaff).not.toHaveBeenCalled();
  expect(mockSuper.getRoleAccess).not.toHaveBeenCalled();
});

test('lists staff once (email when there is no name) and searches in the browser', async () => {
  render(<RolesPage />);
  const table = await screen.findByRole('table', { name: 'Staff' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(table).getAllByText('ravi@koott.in')).toHaveLength(2); // name column falls back to the email
  expect(within(table).getByText('You')).toBeInTheDocument();
  expect(within(table).getByText('Inactive')).toBeInTheDocument();
  expect(within(table).getByText('Never')).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Last active' })).toBeInTheDocument();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search staff' }), { target: { value: 'ravi' } });
  await waitFor(() => expect(within(table).queryByText('Asha Menon')).not.toBeInTheDocument());
  expect(mockSuper.getStaff).toHaveBeenCalledTimes(1);
});

test('shows what each role can open, with the /api/admin note', async () => {
  render(<RolesPage />);
  const matrix = await screen.findByRole('table', { name: 'What each role can open' });
  const opsRow = within(matrix).getByRole('row', { name: /Rescheduling/ });
  expect(within(opsRow).getAllByText('View and change')).toHaveLength(2); // admin, superadmin
  expect(within(opsRow).getByText('View')).toBeInTheDocument(); // operations
  expect(within(matrix).getByText('/operations')).toBeInTheDocument();
  expect(screen.getByText(/covers the admin API/)).toBeInTheDocument();
});

test('a row opens the drawer; your own role can’t be changed', async () => {
  render(<RolesPage />);
  const table = await screen.findByRole('table', { name: 'Staff' });
  fireEvent.click(await within(table).findByText('Hari'));
  const dialog = await screen.findByRole('dialog', { name: 'Hari' });
  expect(qs().get('staff')).toBe('me');
  expect(within(dialog).getByText(/You can’t change your own role/)).toBeInTheDocument();
  for (const radio of within(dialog).getAllByRole('radio')) expect(radio).toBeDisabled();
  expect(within(dialog).queryByRole('button', { name: /Change/ })).not.toBeInTheDocument();
  await waitFor(() => expect(mockApi.getRecordHistory).toHaveBeenCalledWith('me', { resource: 'staff' }));
});

test('changing a role: typed confirm, PATCH, toast, row updated in place, History reloaded', async () => {
  mockSuper.changeStaffRole.mockResolvedValue({ staff: { ...STAFF[1], role: 'operations', roleLabel: 'Operations' }, changed: true });
  const { dialog, confirm } = await startChange('Operations');
  expect(within(confirm).getByText(/Asha Menon goes from Admin to Operations/)).toBeInTheDocument();
  expect(within(confirm).getByRole('button', { name: 'Change role' })).toBeDisabled();
  await waitFor(() => expect(mockApi.getRecordHistory).toHaveBeenCalledTimes(1));
  mockApi.getRecordHistory.mockResolvedValue([
    { id: 'a1', verb: 'changed', resource: 'staff', resource_id: 'u1', details: { field: 'role', from: 'admin', to: 'operations' }, timestamp: '2026-12-07T10:00:00Z', user_email: 'hari@koott.in' },
  ]);

  typeAndConfirm(confirm);
  await waitFor(() => expect(mockSuper.changeStaffRole).toHaveBeenCalledWith('u1', 'operations'));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Asha Menon is now Operations.'));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  const table = screen.getByRole('table', { name: 'Staff' });
  const row = within(table).getByRole('row', { name: /Asha Menon/ });
  expect(within(row).getByText('Operations')).toBeInTheDocument();
  expect(await within(dialog).findByText('Role changed Admin → Operations')).toBeInTheDocument();
  expect(mockApi.getRecordHistory).toHaveBeenCalledTimes(2);
  expect(mockSuper.getStaff).toHaveBeenCalledTimes(1); // updated in place, not refetched
});

test.each([
  ['LAST_SUPERADMIN', 409, /last active superadmin/],
  ['OWN_ROLE', 409, /can’t change your own role/],
  ['NOT_STAFF', 404, /isn’t on the staff list any more/],
  ['UNKNOWN_ROLE', 400, /isn’t a staff role/],
])('a %s answer closes the confirm and says why in the drawer', async (code, status, text) => {
  mockSuper.changeStaffRole.mockRejectedValue(codeError(code, status));
  const { dialog, confirm } = await startChange('HR');
  typeAndConfirm(confirm);
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith(expect.stringMatching(text)));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(within(dialog).getByRole('alert')).toHaveTextContent(text);
  expect(mockToast.success).not.toHaveBeenCalled();
  expect(mockSuper.getStaff).toHaveBeenCalledTimes(1);
});

test('CHANGED_MEANWHILE reloads the staff list', async () => {
  mockSuper.changeStaffRole.mockRejectedValue(codeError('CHANGED_MEANWHILE', 409));
  const { confirm } = await startChange('HR');
  mockSuper.getStaff.mockResolvedValue({ staff: [STAFF[0], { ...STAFF[1], role: 'hr', roleLabel: 'HR' }, STAFF[2]], roles: ROLES });
  typeAndConfirm(confirm);
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith(expect.stringMatching(/Someone else changed Asha Menon’s role/)));
  await waitFor(() => expect(mockSuper.getStaff).toHaveBeenCalledTimes(2));
  const row = within(screen.getByRole('table', { name: 'Staff' })).getByRole('row', { name: /Asha Menon/ });
  await waitFor(() => expect(within(row).getByText('HR')).toBeInTheDocument());
});

test('a network failure keeps the confirm open to try again', async () => {
  mockSuper.changeStaffRole.mockRejectedValueOnce(codeError(undefined, 0, 'Couldn’t reach the server.'));
  const { confirm } = await startChange('HR');
  typeAndConfirm(confirm);
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Couldn’t reach the server.'));
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  mockSuper.changeStaffRole.mockResolvedValueOnce({ staff: { ...STAFF[1], role: 'hr', roleLabel: 'HR' }, changed: true });
  await waitFor(() => expect(within(confirm).getByRole('button', { name: 'Change role' })).toBeEnabled());
  fireEvent.click(within(confirm).getByRole('button', { name: 'Change role' }));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Asha Menon is now HR.'));
});
