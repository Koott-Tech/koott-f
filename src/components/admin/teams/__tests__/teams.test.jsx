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

const mockTeams = { list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn(), addMember: jest.fn(), removeMember: jest.fn() };
const mockTasks = { people: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  teamsApi: new Proxy({}, { get: (_t, k) => (...a) => mockTeams[k](...a) }),
  tasksApi: new Proxy({}, { get: (_t, k) => (...a) => mockTasks[k](...a) }),
}));
const mockAdmin = { listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })) };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
}));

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
    usePathname: () => '/admin/teams',
    useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  };
});

import TeamsPage from '../TeamsPage';
import { clearTeamsCache, filterTeams, memberCandidates, memberSummary, teamBody, withMember, withoutMember } from '../teamsData';

const TEAMS = [
  {
    id: 't1', name: 'Operations', description: 'Bookings and clients',
    lead: { key: 'user:u1', name: 'Asha Menon' },
    members: [{ key: 'user:u1', type: 'user', id: 'u1', name: 'Asha Menon' }, { key: 'user:u2', type: 'user', id: 'u2', name: 'Ravi Rao' }],
  },
  { id: 't2', name: 'Team A', description: '', lead: null, members: [] },
];
const PEOPLE = [
  { key: 'user:u1', name: 'Asha Menon', roleLabel: 'Operations' },
  { key: 'user:u2', name: 'Ravi Rao', roleLabel: 'Staff' },
  { key: 'psychologist:p1', name: 'Dr Meera', roleLabel: 'Therapist' },
];

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/admin/teams');
  clearTeamsCache();
  Object.values(mockTeams).forEach((fn) => fn.mockReset());
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockTeams.list.mockResolvedValue({ teams: TEAMS });
  mockTasks.people.mockResolvedValue({ people: PEOPLE, teams: [] });
});

/* ------------------------------------------------------------------ helpers */

test('filterTeams: kind, lead and search over names, lead and members', () => {
  const names = (p) => filterTeams(TEAMS, p).map((t) => t.name);
  expect(names({ kind: ['automatic'] })).toEqual(['Operations']);
  expect(names({ kind: ['other'] })).toEqual(['Team A']);
  expect(names({ lead: ['without'] })).toEqual(['Team A']);
  expect(names({ q: 'ravi' })).toEqual(['Operations']);
  expect(names({})).toEqual(['Operations', 'Team A']);
});

test('member helpers and the form body', () => {
  expect(memberSummary(TEAMS[0], 1)).toBe('Asha Menon +1');
  expect(memberCandidates(PEOPLE, TEAMS[0]).map((p) => p.key)).toEqual(['psychologist:p1']);
  const added = withMember(TEAMS[1], PEOPLE[2]);
  expect(added.members).toEqual([{ key: 'psychologist:p1', type: 'psychologist', id: 'p1', name: 'Dr Meera' }]);
  const noLead = withoutMember(TEAMS[0], 'user:u1');
  expect(noLead.lead).toBeNull();
  expect(noLead.members.map((m) => m.key)).toEqual(['user:u2']);
  expect(teamBody({ name: ' Team B ', description: '', lead: '__none' })).toEqual({ name: 'Team B', description: '', lead: null });
  expect(teamBody({ name: 'Team B', description: 'x', lead: 'user:u2' }).lead).toBe('user:u2');
});

/* --------------------------------------------------------------------- page */

test('lists the teams with one request; system teams can’t be deleted', async () => {
  render(<TeamsPage />);
  const table = await screen.findByRole('table', { name: 'Teams' });
  expect(await within(table).findByText('Bookings and clients')).toBeInTheDocument();
  expect(within(table).getByText('Gets automatic tasks')).toBeInTheDocument();
  expect(mockTeams.list).toHaveBeenCalledTimes(1);
  fireEvent.click(within(table).getByRole('button', { name: 'More actions for Operations' }));
  expect(await screen.findByText('Open')).toBeInTheDocument();
  expect(screen.queryByText('Delete team…')).not.toBeInTheDocument();
});

test('removing a member from the drawer, then Undo, adds them back and restores the lead', async () => {
  mockTeams.removeMember.mockResolvedValue({ removed: true });
  mockTeams.addMember.mockResolvedValue({ added: true });
  mockTeams.update.mockResolvedValue({ team: {} });
  go('/admin/teams?open=t1');
  render(<TeamsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Operations' });
  expect(new URLSearchParams(window.location.search).get('team')).toBe('t1');
  fireEvent.click(within(drawer).getByRole('button', { name: 'Remove Asha Menon' }));
  await waitFor(() => expect(mockTeams.removeMember).toHaveBeenCalledWith('t1', 'user:u1'));
  await waitFor(() => expect(within(drawer).queryByRole('button', { name: 'Remove Asha Menon' })).not.toBeInTheDocument());
  expect(within(drawer).getByText('None yet')).toBeInTheDocument();
  const undo = mockToast.success.mock.calls.at(-1)[1].actions[0];
  await act(() => undo.onClick());
  expect(mockTeams.addMember).toHaveBeenCalledWith('t1', 'user:u1');
  expect(mockTeams.update).toHaveBeenCalledWith('t1', { lead: 'user:u1' });
  expect(within(drawer).getByRole('button', { name: 'Remove Asha Menon' })).toBeInTheDocument();
});

test('New team posts the form and reloads the list', async () => {
  mockTeams.create.mockResolvedValue({ team: { id: 't3', name: 'Team B' } });
  render(<TeamsPage />);
  await screen.findByText('Bookings and clients');
  fireEvent.click(screen.getByRole('button', { name: 'New team' }));
  const form = await screen.findByRole('dialog', { name: 'New team' });
  fireEvent.click(within(form).getByRole('button', { name: 'Create team' }));
  expect(await within(form).findByText('A team needs a name.')).toBeInTheDocument();
  fireEvent.change(within(form).getByRole('textbox', { name: /Team name/ }), { target: { value: 'Team B' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Create team' }));
  await waitFor(() => expect(mockTeams.create).toHaveBeenCalledWith({ name: 'Team B', description: '', lead: null }));
  await waitFor(() => expect(mockTeams.list).toHaveBeenCalledTimes(2));
});

test('Delete asks for the team name first', async () => {
  mockTeams.remove.mockResolvedValue({ deleted: true });
  render(<TeamsPage />);
  const table = await screen.findByRole('table', { name: 'Teams' });
  await within(table).findByText('Team A');
  fireEvent.click(within(table).getByRole('button', { name: 'More actions for Team A' }));
  fireEvent.click(await screen.findByText('Delete team…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete team' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'team a' } });
  fireEvent.click(button);
  await waitFor(() => expect(mockTeams.remove).toHaveBeenCalledWith('t2'));
  await waitFor(() => expect(within(table).queryByText('Team A')).not.toBeInTheDocument());
});
