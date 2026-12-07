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

const mockAdmin = {
  getTherapistGroups: jest.fn(),
  getListingPattern: jest.fn(),
  setTherapistGroup: jest.fn(),
  createTherapistGroup: jest.fn(),
  updateTherapistGroup: jest.fn(),
  deleteTherapistGroup: jest.fn(),
  saveListingPattern: jest.fn(),
};
const mockFinance = { getTherapistGroupsReport: jest.fn() };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
  financeApi: new Proxy({}, { get: (_t, k) => (...a) => mockFinance[k](...a) }),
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
    usePathname: () => '/admin/therapist-groups',
  };
});

import TherapistGroupsPage from '../TherapistGroupsPage';
import { clearTherapistCaches, filterMembers, memberRows, nextGroupName, reportRows } from '../groupsData';

const GROUPS = {
  success: true,
  data: {
    ready: true,
    groups: [
      { id: 'g1', name: 'Group A', color: '#189E4F' },
      { id: 'g2', name: 'Group B', color: '#2563EB' },
    ],
    therapists: [
      { id: 'p1', name: 'Asha Menon', designation: 'Psychologist', active: true, groupId: 'g1' },
      { id: 'p2', name: 'Ravi Rao', designation: 'Psychiatrist', active: false, groupId: null },
    ],
  },
};
const REPORT = {
  success: true,
  data: {
    ready: true,
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    groups: [
      { id: 'g1', name: 'Group A', color: '#189E4F', therapistCount: 1, sales: 12000, payments: 4, sessions: 5, completed: 3, booked: 2, cancelled: 0, noShow: 0, openSlots: 20, utilisation: 9, therapists: [{ id: 'p1', name: 'Asha Menon', designation: 'Psychologist', active: true, sales: 12000, sessions: 5 }] },
      { id: null, name: 'Ungrouped', therapistCount: 1, sales: 0, sessions: 0, therapists: [] },
    ],
    totals: { sales: 12000, sessions: 5, openSlots: 20, utilisation: 9 },
  },
};

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/admin/therapist-groups');
  clearTherapistCaches();
  Object.values(mockAdmin).forEach((fn) => fn.mockReset());
  mockFinance.getTherapistGroupsReport.mockReset().mockResolvedValue(REPORT);
  mockToast.success.mockReset();
  mockAdmin.getTherapistGroups.mockResolvedValue(GROUPS);
  mockAdmin.getListingPattern.mockResolvedValue({
    success: true,
    data: { pattern: ['g1', 'g2'], repeat: true, preview: { cards: [{ id: 'p1', position: 1, name: 'Asha Menon', groupName: 'Group A', fromPattern: true }] } },
  });
});

test('helpers: names, members, filters and report rows', () => {
  expect(nextGroupName([{ name: 'Group A' }])).toBe('Group B');
  const rows = memberRows(GROUPS.data);
  expect(filterMembers(rows, { group: 'none' }).map((r) => r.id)).toEqual(['p2']);
  expect(filterMembers(rows, { status: ['active'], q: 'asha' }).map((r) => r.id)).toEqual(['p1']);
  expect(reportRows(REPORT.data, { g1: true, ungrouped: true }).map((r) => r.kind)).toEqual(['group', 'therapist', 'group', 'empty', 'total']);
});

test('shows the groups, members, the order and the report with three requests', async () => {
  render(<TherapistGroupsPage />);
  const groups = await screen.findByRole('region', { name: 'Groups' });
  expect(await within(groups).findByText('Group A')).toBeInTheDocument();
  expect(within(groups).getByRole('button', { name: '1 therapist' })).toBeInTheDocument();
  const members = screen.getByRole('table', { name: 'Therapists and their groups' });
  expect(await within(members).findByText('Ravi Rao')).toBeInTheDocument();
  expect(await screen.findByRole('list', { name: 'Booking page preview' })).toHaveTextContent('Asha Menon');
  const report = screen.getByRole('table', { name: 'Group performance' });
  expect(await within(report).findByText('Ungrouped')).toBeInTheDocument();
  expect(screen.getAllByText('₹12,000').length).toBeGreaterThan(0);
  expect(mockAdmin.getTherapistGroups).toHaveBeenCalledTimes(1);
  expect(mockAdmin.getListingPattern).toHaveBeenCalledTimes(1);
  expect(mockFinance.getTherapistGroupsReport).toHaveBeenCalledTimes(1);
  // A click on a group shows its therapists.
  fireEvent.click(within(report).getByText('Group A'));
  expect(await within(report).findByText('Asha Menon')).toBeInTheDocument();
});

test('a group count filters the members table through the URL', async () => {
  render(<TherapistGroupsPage />);
  const groups = await screen.findByRole('region', { name: 'Groups' });
  fireEvent.click(await within(groups).findByRole('button', { name: '1 therapist' }));
  await waitFor(() => expect(new URLSearchParams(window.location.search).get('group')).toBe('g1'));
  const members = screen.getByRole('table', { name: 'Therapists and their groups' });
  await waitFor(() => expect(within(members).queryByText('Ravi Rao')).not.toBeInTheDocument());
});

test('New group posts the suggested name and colour, then reloads', async () => {
  mockAdmin.createTherapistGroup.mockResolvedValue({ success: true, data: { message: 'Group "Group C" created' } });
  render(<TherapistGroupsPage />);
  await screen.findByRole('button', { name: 'Edit Group B' });
  fireEvent.click(screen.getByRole('button', { name: 'New group' }));
  const form = await screen.findByRole('dialog', { name: 'New group' });
  expect(within(form).getByRole('textbox', { name: /Name/ })).toHaveValue('Group C');
  fireEvent.click(within(form).getByRole('button', { name: 'Add group' }));
  await waitFor(() => expect(mockAdmin.createTherapistGroup).toHaveBeenCalledWith({ name: 'Group C', color: '#D97706' }));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Group "Group C" created'));
  await waitFor(() => expect(mockAdmin.getTherapistGroups).toHaveBeenCalledTimes(2));
});

test('Delete asks for the group name first', async () => {
  mockAdmin.deleteTherapistGroup.mockResolvedValue({ success: true, data: { message: 'Group "Group A" deleted' } });
  render(<TherapistGroupsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Group A' }));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete group' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'group a' } });
  fireEvent.click(button);
  await waitFor(() => expect(mockAdmin.deleteTherapistGroup).toHaveBeenCalledWith('g1'));
});
