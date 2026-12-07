/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockFetch = jest.fn();
const mockSafety = { lead: jest.fn(), setLead: jest.fn(), list: jest.fn(), update: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  staffFetch: (...a) => mockFetch(...a),
  safetyApi: new Proxy({}, { get: (_t, k) => (...a) => mockSafety[k](...a) }),
  tasksApi: { people: async () => ({ people: [], teams: [] }) },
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
    usePathname: () => '/admin/safety',
  };
});

import { clearCachedLoad } from '../../kit/useCachedLoad';
import SafetyPage from '../SafetyPage';
import {
  alertActions,
  apiParams,
  closeBody,
  exportUrlFor,
  fetchAlertsPage,
  leadBody,
  leadValues,
  mergeAlert,
  statusOf,
  validateLead,
} from '../safetyData';

const ALERTS = [
  { id: 'a1', raisedBy: 'Asha Menon', client_ref: 'K-1A2B3C', summary: 'Client said they might hurt themselves.', contact_now: '98450 00000', status: 'open', created_at: '2026-12-07T05:00:00Z' },
  { id: 'a2', raisedBy: 'Ravi Rao', summary: 'Second concern', status: 'acknowledged', acknowledged_at: '2026-12-06T06:00:00Z', created_at: '2026-12-06T05:00:00Z' },
];
const OLD = { id: 'a9', raisedBy: 'Old Raiser', summary: 'Old concern', status: 'closed', closed_note: 'Called the family.', created_at: '2026-01-01T05:00:00Z' };

const go = (url) => window.history.replaceState(null, '', url);
let canAct = true;

beforeEach(() => {
  go('/admin/safety');
  canAct = true;
  clearCachedLoad();
  mockFetch.mockReset();
  Object.values(mockSafety).forEach((m) => m.mockReset());
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockFetch.mockImplementation(async () => ({ alerts: ALERTS, canAct, pagination: { page: 1, limit: 50, total: 2 } }));
  mockSafety.lead.mockResolvedValue({ lead: { key: 'user:u1', name: 'Dr Lead', email: 'lead@x.in', backupEmail: 'b@x.in' } });
  mockSafety.list.mockImplementation(async () => ({ alerts: [...ALERTS, OLD], canAct }));
});

/* ------------------------------------------------------------------ helpers */

test('apiParams, exportUrlFor and fetchAlertsPage send the status filter and paging', async () => {
  expect(apiParams({ status: 'open', other: 'x' })).toEqual({ status: 'open' });
  expect(apiParams({ status: 'bogus' })).toEqual({});
  expect(exportUrlFor({})).toBe('/safety/alerts');
  expect(exportUrlFor({ status: 'closed' })).toBe('/safety/alerts?status=closed');
  await expect(fetchAlertsPage({ page: 2, limit: 50, params: { status: 'open' } })).resolves.toEqual({ rows: ALERTS, total: 2, canAct: true });
  expect(mockFetch).toHaveBeenCalledWith('/safety/alerts', { query: { status: 'open', page: 2, limit: 50 } });
});

test('alertActions follows the status and canAct; status labels', () => {
  expect(alertActions({ status: 'open' }, true)).toEqual({ canAcknowledge: true, canClose: true });
  expect(alertActions({ status: 'acknowledged' }, true)).toEqual({ canAcknowledge: false, canClose: true });
  expect(alertActions({ status: 'closed' }, true)).toEqual({ canAcknowledge: false, canClose: false });
  expect(alertActions({ status: 'open' }, false)).toEqual({ canAcknowledge: false, canClose: false });
  expect(alertActions(null, true)).toEqual({ canAcknowledge: false, canClose: false });
  expect(statusOf('acknowledged').label).toBe('Acknowledged');
  expect(statusOf('odd').label).toBe('odd');
});

test('closeBody, leadBody, leadValues, validateLead and mergeAlert', () => {
  expect(closeBody({ note: '  ' })).toEqual({ status: 'closed' });
  expect(closeBody({ note: ' Called them ' })).toEqual({ status: 'closed', note: 'Called them' });
  expect(leadValues(null)).toEqual({ person: '', backup: '', phone: '' });
  expect(leadValues({ key: 'user:1', backupEmail: 'b@x.in', phone: '9' })).toEqual({ person: 'user:1', backup: 'b@x.in', phone: '9' });
  expect(leadBody({ person: 'user:1', backup: ' ', phone: ' 98 ' })).toEqual({ person: 'user:1', backup_email: undefined, phone: '98' });
  expect(validateLead({ person: '', backup: 'nope' })).toEqual({ person: 'Pick the clinical lead.', backup: expect.any(String) });
  expect(validateLead({ person: 'user:1', backup: '' })).toEqual({ person: null, backup: null });
  expect(mergeAlert({ id: 'a1', raisedBy: 'Asha', status: 'open' }, { id: 'a1', status: 'acknowledged' })).toEqual({ id: 'a1', raisedBy: 'Asha', status: 'acknowledged' });
});

/* --------------------------------------------------------------------- page */

test('loads page 1 with the URL filter and shows the clinical lead', async () => {
  go('/admin/safety?status=open');
  render(<SafetyPage />);
  const table = await screen.findByRole('table', { name: 'Safety alerts' });
  expect(await within(table).findByText('Asha Menon')).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/safety/alerts', { query: { status: 'open', page: 1, limit: 50 } });
  const lead = screen.getByRole('region', { name: 'Clinical lead' });
  expect(await within(lead).findByText('Dr Lead')).toBeInTheDocument();
  expect(within(lead).getByRole('button', { name: 'Change' })).toBeInTheDocument();
});

test('Acknowledge in the drawer sends the status and updates the alert', async () => {
  mockSafety.update.mockImplementation(async (id, body) => ({ alert: { ...ALERTS[0], ...body, raisedBy: undefined } }));
  go('/admin/safety?alert=a1');
  render(<SafetyPage />);
  const drawer = await screen.findByRole('dialog', { name: /Asha Menon/ });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Acknowledge' }));
  await waitFor(() => expect(mockSafety.update).toHaveBeenCalledWith('a1', { status: 'acknowledged' }));
  await waitFor(() => expect(within(drawer).queryByRole('button', { name: 'Acknowledge' })).not.toBeInTheDocument());
  expect(within(drawer).getByRole('button', { name: 'Close alert' })).toBeInTheDocument();
});

test('Close alert asks for a note, then closes', async () => {
  mockSafety.update.mockImplementation(async (id, body) => ({ alert: { ...ALERTS[1], status: 'closed', closed_note: body.note } }));
  go('/admin/safety?alert=a2');
  render(<SafetyPage />);
  const drawer = await screen.findByRole('dialog', { name: /Ravi Rao/ });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Close alert' }));
  const form = await screen.findByRole('dialog', { name: 'Close alert' });
  fireEvent.change(within(form).getByRole('textbox', { name: /Closing note/ }), { target: { value: 'Spoke to them' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Close alert' }));
  await waitFor(() => expect(mockSafety.update).toHaveBeenCalledWith('a2', { status: 'closed', note: 'Spoke to them' }));
  expect(await within(drawer).findByText('Spoke to them')).toBeInTheDocument();
});

test('?open=<id> of an alert not on screen looks it up in the newest 200', async () => {
  go('/admin/safety?open=a9');
  render(<SafetyPage />);
  const drawer = await screen.findByRole('dialog', { name: /Old Raiser/ });
  expect(new URLSearchParams(window.location.search).get('alert')).toBe('a9');
  expect(within(drawer).getByText('Called the family.')).toBeInTheDocument();
});

test('without canAct the alerts are read-only', async () => {
  canAct = false;
  go('/admin/safety?alert=a1');
  render(<SafetyPage />);
  const drawer = await screen.findByRole('dialog', { name: /Asha Menon/ });
  expect(within(drawer).queryByRole('button', { name: 'Acknowledge' })).not.toBeInTheDocument();
  expect(within(drawer).queryByRole('button', { name: 'Close alert' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
});
