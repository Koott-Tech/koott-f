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

const mockPeople = { list: jest.fn(), onboard: jest.fn(), update: jest.fn(), offboard: jest.fn(), reactivate: jest.fn() };
const mockMake = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({
  newPasswordApi: { make: (...a) => mockMake(...a) },
  peopleApi: new Proxy({}, { get: (_t, k) => (...a) => mockPeople[k](...a) }),
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
}));
const mockAdmin = {
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
  getRecordHistory: jest.fn(async () => ({ success: true, data: [] })),
};

jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'me', role: 'hr' } }) }));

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
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => '/hr',
  };
});

import PeoplePage from '../PeoplePage';
import {
  canOffboard,
  clearPeopleCache,
  editBody,
  editRoleOptions,
  filterPeople,
  findPerson,
  onboardBody,
  roleFilterOptions,
  validateOnboard,
} from '../peopleData';

const ROLES = [
  { value: 'operations', label: 'Operations' },
  { value: 'hr', label: 'HR' },
  { value: 'staff', label: 'Staff' },
];
const TEAMS = [
  { id: 't1', name: 'Operations' },
  { id: 't2', name: 'Team A' },
];
const PEOPLE = [
  { key: 'user:u1', type: 'user', id: 'u1', name: 'Asha Menon', email: 'asha@koott.in', role: 'operations', roleLabel: 'Operations', active: true, jobTitle: 'Ops lead', teams: [{ id: 't1', name: 'Operations' }], startDate: '2026-01-05' },
  { key: 'user:u2', type: 'user', id: 'u2', name: 'Ravi Rao', email: 'ravi@koott.in', role: 'staff', roleLabel: 'Staff', active: false, teams: [] },
  { key: 'psychologist:p1', type: 'psychologist', id: 'p1', name: 'Dr Meera', email: 'meera@koott.in', role: 'psychologist', roleLabel: 'Therapist', active: true, teams: [{ id: 't2', name: 'Team A' }], calendar: 'connected' },
  { key: 'user:me', type: 'user', id: 'me', name: 'Hari HR', email: 'hr@koott.in', role: 'hr', roleLabel: 'HR', active: true, teams: [] },
  { key: 'user:s1', type: 'user', id: 's1', name: 'Boss', email: 'boss@koott.in', role: 'superadmin', roleLabel: 'Superadmin', active: true, teams: [] },
];

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/hr');
  clearPeopleCache();
  Object.values(mockPeople).forEach((fn) => fn.mockReset());
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockPeople.list.mockResolvedValue({ people: PEOPLE, teams: TEAMS, roles: ROLES });
});

/* ------------------------------------------------------------------ helpers */

test('filterPeople: status, role, team (or none) and search, A to Z', () => {
  const names = (params) => filterPeople(PEOPLE, params).map((p) => p.name);
  expect(names({ status: 'active' })).toEqual(['Asha Menon', 'Boss', 'Dr Meera', 'Hari HR']);
  expect(names({ status: 'offboarded' })).toEqual(['Ravi Rao']);
  expect(names({})).toHaveLength(5);
  expect(names({ status: 'all', role: ['staff', 'psychologist'] })).toEqual(['Dr Meera', 'Ravi Rao']);
  expect(names({ status: 'all', team: 't2' })).toEqual(['Dr Meera']);
  expect(names({ status: 'active', team: 'none' })).toEqual(['Boss', 'Hari HR']);
  expect(names({ status: 'all', q: 'ops lead' })).toEqual(['Asha Menon']);
});

test('findPerson, canOffboard and role options', () => {
  expect(findPerson(PEOPLE, 'user:u1').name).toBe('Asha Menon');
  expect(findPerson(PEOPLE, 'p1').name).toBe('Dr Meera'); // a bare id from ?open=
  expect(findPerson(PEOPLE, 'nope')).toBeNull();
  const me = { id: 'me' };
  expect(canOffboard(PEOPLE[0], me)).toBe(true);
  expect(canOffboard(PEOPLE[1], me)).toBe(false); // already offboarded
  expect(canOffboard(PEOPLE[3], me)).toBe(false); // yourself
  expect(canOffboard(PEOPLE[4], me)).toBe(false); // the superadmin
  expect(roleFilterOptions(ROLES).map((o) => o.value)).toEqual(['superadmin', 'operations', 'hr', 'staff', 'psychologist']);
  expect(editRoleOptions(ROLES, { role: 'admin', roleLabel: 'Admin' })[0]).toEqual({ value: 'admin', label: 'Admin' });
});

test('form bodies: onboard as before; edit sends the role only when it changed', () => {
  expect(validateOnboard({ name: ' ', email: 'x', role: '' })).toEqual({ name: expect.any(String), email: expect.any(String), role: 'Pick a role.' });
  expect(onboardBody({ name: ' Asha ', email: ' a@b.co ', role: 'hr', team_id: '', start_date: '2026-12-01', job_title: '', phone: '' })).toEqual({
    name: 'Asha', email: 'a@b.co', role: 'hr', team_id: '', start_date: '2026-12-01', job_title: '', phone: '',
  });
  const v = { role: 'operations', jobTitle: 'Lead', startDate: '', phone: '1', teamIds: ['t1'] };
  expect(editBody(v, PEOPLE[0])).toEqual({ job_title: 'Lead', start_date: '', phone: '1', team_ids: ['t1'] });
  expect(editBody({ ...v, role: 'hr' }, PEOPLE[0]).role).toBe('hr');
  expect(editBody({ ...v, role: 'hr' }, PEOPLE[2]).role).toBeUndefined(); // therapists have no staff role
});

/* --------------------------------------------------------------------- page */

test('lists active people by default with one request; the status filter shows offboarded', async () => {
  render(<PeoplePage therapistsHref="/hr/therapists" />);
  const table = await screen.findByRole('table', { name: 'People' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(table).queryByText('Ravi Rao')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Onboard a therapist' })).toHaveAttribute('href', '/hr/therapists');
  expect(mockPeople.list).toHaveBeenCalledTimes(1);
});

test('?status=offboarded shows only offboarded people', async () => {
  go('/hr?status=offboarded');
  render(<PeoplePage therapistsHref="/hr/therapists" />);
  const table = await screen.findByRole('table', { name: 'People' });
  expect(await within(table).findByText('Ravi Rao')).toBeInTheDocument();
  expect(within(table).queryByText('Asha Menon')).not.toBeInTheDocument();
  expect(within(table).getByText('Offboarded')).toBeInTheDocument();
});

test('?open=<id> opens that person’s drawer under ?person=', async () => {
  go('/hr?open=p1');
  render(<PeoplePage therapistsHref="/hr/therapists" />);
  const drawer = await screen.findByRole('dialog', { name: 'Dr Meera' });
  expect(new URLSearchParams(window.location.search).get('person')).toBe('p1');
  expect(within(drawer).getByRole('link', { name: 'Open in Therapists' })).toHaveAttribute('href', '/hr/therapists?therapist=p1');
});

test('Offboard asks for the name, offboards, and Undo reactivates', async () => {
  mockPeople.offboard.mockResolvedValue({ offboarded: true, tasksMoved: 2 });
  mockPeople.reactivate.mockResolvedValue({ reactivated: true });
  render(<PeoplePage therapistsHref="/hr/therapists" />);
  const table = await screen.findByRole('table', { name: 'People' });
  await within(table).findByText('Asha Menon');
  fireEvent.click(within(table).getByRole('button', { name: /More actions for Asha Menon|Actions for Asha Menon/ }));
  fireEvent.click(await screen.findByText('Offboard…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Offboard' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'asha menon' } });
  fireEvent.click(button);
  await waitFor(() => expect(mockPeople.offboard).toHaveBeenCalledWith('user', 'u1'));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Asha Menon is offboarded. 2 open task(s) moved.', expect.anything()));
  // Gone from the Active list at once.
  await waitFor(() => expect(within(table).queryByText('Asha Menon')).not.toBeInTheDocument());
  const undo = mockToast.success.mock.calls.at(-1)[1].actions[0];
  await act(() => undo.onClick());
  expect(mockPeople.reactivate).toHaveBeenCalledWith('user', 'u1');
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
});

test('Onboard a team member posts the form and shows the temporary password once', async () => {
  mockPeople.onboard.mockResolvedValue({ person: { id: 'n1' }, tempPassword: 'Koott-abc-12!', dashboard: '/operations' });
  render(<PeoplePage therapistsHref="/admin/therapists" />);
  await screen.findByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: 'Onboard a team member' }));
  const form = await screen.findByRole('dialog', { name: 'Onboard a team member' });
  fireEvent.change(within(form).getByRole('textbox', { name: /Full name/ }), { target: { value: 'New Person' } });
  fireEvent.change(within(form).getByRole('textbox', { name: /Work email/ }), { target: { value: 'new@koott.in' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Create login' }));
  await waitFor(() => expect(mockPeople.onboard).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Person', email: 'new@koott.in', role: 'staff' })));
  const done = await screen.findByRole('dialog', { name: 'Login created' });
  expect(within(done).getByRole('textbox', { name: /Temporary password/ })).toHaveValue('Koott-abc-12!');
  expect(done).toHaveTextContent('/operations');
  await waitFor(() => expect(mockPeople.list).toHaveBeenCalledTimes(2));
});

test('Edit sends the changed fields to PATCH /people/:type/:id', async () => {
  mockPeople.update.mockResolvedValue({ person: { ...PEOPLE[0], jobTitle: 'Head of ops' } });
  render(<PeoplePage therapistsHref="/admin/therapists" />);
  const table = await screen.findByRole('table', { name: 'People' });
  await within(table).findByText('Asha Menon');
  fireEvent.click(within(table).getAllByRole('button', { name: 'Edit' })[0]);
  const form = await screen.findByRole('dialog', { name: 'Edit Asha Menon' });
  const title = within(form).getByRole('textbox', { name: /Job title/ });
  fireEvent.change(title, { target: { value: 'Head of ops' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Team A' }));
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mockPeople.update).toHaveBeenCalledWith('user', 'u1', { job_title: 'Head of ops', start_date: '2026-01-05', phone: '', team_ids: ['t1', 't2'] }),
  );
  expect(await within(table).findByText('Head of ops')).toBeInTheDocument();
});

// Story 5.10.
test('New password: from the person’s drawer, and not in the drawer of a superadmin', async () => {
  mockMake.mockReset().mockResolvedValue({ tempPassword: 'Made-up-Pa55!', email: 'asha@example.test' });
  const openMenu = async (id, name) => {
    go(`/hr?open=${id}`);
    const view = render(<PeoplePage therapistsHref="/hr/therapists" />);
    const drawer = await screen.findByRole('dialog', { name });
    const more = within(drawer).queryByRole('button', { name: 'More actions' });
    if (more) fireEvent.click(more);
    return view;
  };
  const view = await openMenu('u1', 'Asha Menon');
  fireEvent.click(await screen.findByText('New password…'));
  const question = await screen.findByRole('alertdialog', { name: 'New password for Asha Menon?' });
  fireEvent.click(within(question).getByRole('button', { name: 'New password' }));
  await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(mockMake.mock.calls).toEqual([['hr', 'user', 'u1']]);
  view.unmount();
  await openMenu('s1', 'Boss');
  expect(screen.queryByText('New password…')).toBeNull();
});

test('New password: for active staff and therapists, not for a superadmin, oneself or somebody offboarded', async () => {
  mockMake.mockReset().mockResolvedValue({ tempPassword: 'Made-up-Pa55!', email: 'meera@example.test' });
  go('/hr?status=all');
  render(<PeoplePage therapistsHref="/hr/therapists" />);
  const table = await screen.findByRole('table', { name: 'People' });
  await within(table).findByText('Asha Menon');
  const offered = {};
  for (const { name } of PEOPLE) {
    fireEvent.click(within(table).getByRole('button', { name: new RegExp(`Actions for ${name}`, 'i') }));
    const menu = await screen.findByRole('dialog', { name: /^More actions for/ });
    offered[name] = Boolean(within(menu).queryByText('New password…'));
    fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^More actions for/ })).toBeNull());
  }
  expect(offered).toEqual({ 'Asha Menon': true, 'Ravi Rao': false, 'Dr Meera': true, 'Hari HR': false, Boss: false });

  fireEvent.click(within(table).getByRole('button', { name: /Actions for Dr Meera/i }));
  fireEvent.click(await screen.findByText('New password…'));
  const question = await screen.findByRole('alertdialog', { name: 'New password for Dr Meera?' });
  fireEvent.click(within(question).getByRole('button', { name: 'New password' }));
  expect(await screen.findByRole('dialog', { name: 'Temporary password' })).toBeInTheDocument();
  expect(mockMake.mock.calls).toEqual([['hr', 'psychologist', 'p1']]);
});
