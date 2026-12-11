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

const mockLeads = {
  list: jest.fn(),
  update: jest.fn(),
  contact: jest.fn(),
  convert: jest.fn(),
  create: jest.fn(),
  viewed: jest.fn(),
};
const mockTasks = { create: jest.fn(), people: jest.fn() };
const mockLeadGet = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({
  // leadsApi is one group now: the single-lead read and the list and writes.
  leadsApi: new Proxy({}, { get: (_t, k) => (k === 'get' ? (...a) => mockLeadGet(...a) : (...a) => mockLeads[k](...a)) }),
  tasksApi: new Proxy({}, { get: (_t, k) => (...a) => mockTasks[k](...a) }),
  staffFetch: jest.fn(async () => ({})),
  adminApi: {
    getRecordHistory: async () => [],
    getClientSummary: async () => ({ client: { id: 'c9', name: 'Asha Menon' } }),
    listViews: async () => ({ success: true, data: { shared: [], mine: [] } }),
  },
}));

jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'me', role: 'operations' } }) }));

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

import LeadsPage from '../LeadsPage';
import { clearLeadsCache } from '../useLeadsData';

const NOW = Date.now();
const lead = (over) => ({
  id: 'l1',
  name: 'Asha Menon',
  phone: '+919999999999',
  email: 'asha@example.com',
  source: 'booking',
  source_detail: null,
  stage: 'new',
  lost_reason: null,
  notes: 'Prefers evenings',
  created_at: new Date(NOW - 3 * 3600_000).toISOString(),
  meta: { message: 'Need help for my son' },
  ...over,
});
const COUNTS = { byStage: { new: 4, contacted: 2, follow_up: 1, converted: 9, lost: 3 }, bySource: { booking: 5 } };
const listAnswer = (leads) => ({ leads, counts: COUNTS, stages: [], sources: [] });

const go = (url) => window.history.replaceState(null, '', url);
const qs = () => new URLSearchParams(window.location.search);

beforeEach(() => {
  go('/admin/leads');
  clearLeadsCache();
  Object.values(mockLeads).forEach((fn) => fn.mockReset());
  mockLeadGet.mockReset().mockRejectedValue(Object.assign(new Error('Lead not found.'), { status: 404 }));
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockToast.info.mockReset();
  mockLeads.list.mockResolvedValue(listAnswer([lead(), lead({ id: 'l2', name: 'Ravi Rao', stage: 'contacted' })]));
  mockLeads.viewed.mockResolvedValue({});
  mockLeads.update.mockImplementation(async (id, body) => ({ lead: lead({ id, ...body }) }));
  mockLeads.contact.mockImplementation(async (id) => ({ lead: lead({ id, stage: 'contacted' }) }));
  mockTasks.people.mockResolvedValue({ people: [{ key: 'user:me', name: 'Me Myself' }], teams: [], templates: [] });
});

test('the board loads the open stages once and shows the stage totals', async () => {
  render(<LeadsPage />);
  const board = await screen.findByRole('region', { name: 'New' });
  expect(within(board).getByText('Asha Menon')).toBeInTheDocument();
  expect(within(screen.getByRole('region', { name: 'Contacted' })).getByText('Ravi Rao')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Converted' })).not.toBeInTheDocument();
  expect(mockLeads.list).toHaveBeenCalledTimes(1);
  expect(mockLeads.list).toHaveBeenCalledWith({ stage: 'new,contacted,follow_up' });
  const totals = screen.getByRole('region', { name: 'All leads by stage' });
  expect(within(totals).getByRole('button', { name: /Converted 9/ })).toBeInTheDocument();
});

test('filters in the URL apply to the board and to the table', async () => {
  go('/admin/leads?stage=new&owner=me&due=1&source=booking&q=asha');
  const { unmount } = render(<LeadsPage />);
  await screen.findAllByText('Asha Menon');
  expect(mockLeads.list).toHaveBeenLastCalledWith({ stage: 'new', owner: 'me', due: '1', source: 'booking', q: 'asha' });
  unmount();

  go('/admin/leads?view=table&stage=new&owner=me&due=1&source=booking&q=asha');
  render(<LeadsPage />);
  expect(await screen.findByRole('table', { name: 'Leads' })).toBeInTheDocument();
  expect(mockLeads.list).toHaveBeenLastCalledWith({
    stage: 'new',
    owner: 'me',
    due: '1',
    source: 'booking',
    q: 'asha',
    page: 1,
    limit: 50,
  });
});

test('switching views keeps the filters and writes ?view=', async () => {
  go('/admin/leads?stage=contacted');
  render(<LeadsPage />);
  await screen.findAllByText('Ravi Rao');
  fireEvent.click(screen.getByRole('radio', { name: /Table/ }));
  await screen.findByRole('table', { name: 'Leads' });
  expect(qs().get('view')).toBe('table');
  expect(qs().get('stage')).toBe('contacted');
  expect(mockLeads.list).toHaveBeenLastCalledWith({ stage: 'contacted', page: 1, limit: 50 });
});

test('?open=<id> becomes ?lead=<id>, opens the drawer and logs one view', async () => {
  go('/admin/leads?open=l1');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  expect(qs().get('open')).toBeNull();
  expect(qs().get('lead')).toBe('l1');
  expect(within(dialog).getByText('Need help for my son')).toBeInTheDocument();
  expect(within(dialog).getByText('Prefers evenings')).toBeInTheDocument();
  await waitFor(() => expect(mockLeads.viewed).toHaveBeenCalledWith('l1'));
  expect(mockLeads.viewed).toHaveBeenCalledTimes(1);
});

test('a lead not on the board is fetched by id', async () => {
  mockLeads.list.mockImplementation(async () => listAnswer([lead()]));
  mockLeadGet.mockResolvedValue({ success: true, data: { lead: lead({ id: 'l7', name: 'Old Client', stage: 'converted', client_id: 'c9' }) } });
  go('/admin/leads?lead=l7');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Old Client' });
  expect(mockLeadGet).toHaveBeenCalledWith('l7');
  expect(mockLeadGet).toHaveBeenCalledTimes(1);
  expect(mockLeads.list).not.toHaveBeenCalledWith({});
  // Converted: a link to the client drawer, and no Convert button.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open client Old Client' }));
  expect(qs().get('client')).toBe('c9');
  expect(within(dialog).queryByRole('button', { name: 'Convert to client' })).not.toBeInTheDocument();
});

test('a lead id the server doesn’t know (404) says so in the drawer', async () => {
  mockLeads.list.mockImplementation(async () => listAnswer([lead()]));
  mockLeadGet.mockRejectedValue(Object.assign(new Error('Lead not found.'), { status: 404 }));
  go('/admin/leads?lead=00000000-0000-4000-8000-000000000000');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Lead' });
  expect(await within(dialog).findByText(/This lead doesn’t exist/)).toBeInTheDocument();
  expect(mockLeadGet).toHaveBeenCalledTimes(1);
});

test('a stage change in the drawer offers Undo, which puts the old stage back', async () => {
  go('/admin/leads?lead=l1');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(within(dialog).getByRole('group', { name: 'Stage' })).getByRole('button', { name: /Follow-up/ }));
  await waitFor(() => expect(mockLeads.update).toHaveBeenCalledWith('l1', { stage: 'follow_up' }));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
  const [title, opts] = mockToast.success.mock.calls.at(-1);
  expect(title).toBe('Asha Menon moved to Follow-up.');
  // The board shows it in its new column.
  await waitFor(() => expect(within(screen.getByRole('region', { name: 'Follow-up' })).getByText('Asha Menon')).toBeInTheDocument());
  await act(async () => {
    await opts.actions[0].onClick();
  });
  expect(mockLeads.update).toHaveBeenLastCalledWith('l1', { stage: 'new', lost_reason: null });
  await waitFor(() => expect(within(screen.getByRole('region', { name: 'New' })).getByText('Asha Menon')).toBeInTheDocument());
});

test('Lost needs a reason first', async () => {
  go('/admin/leads?lead=l1');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(within(dialog).getByRole('group', { name: 'Stage' })).getByRole('button', { name: /Lost/ }));
  expect(await within(dialog).findByText('Pick why the lead was lost first.')).toBeInTheDocument();
  expect(mockLeads.update).not.toHaveBeenCalled();
});

test('Call, WhatsApp and Email are logged on the lead', async () => {
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {}); // jsdom can't follow tel:
  go('/admin/leads?lead=l1');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  const call = within(dialog).getByRole('link', { name: 'Call' });
  expect(call).toHaveAttribute('href', 'tel:+919999999999');
  expect(within(dialog).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/919999999999');
  call.addEventListener('click', (e) => e.preventDefault());
  fireEvent.click(call);
  await waitFor(() => expect(mockLeads.contact).toHaveBeenCalledWith('l1', 'call'));
  quiet.mockRestore();
});

test('Convert to client asks first, then converts', async () => {
  mockLeads.convert.mockResolvedValue({ lead: lead({ stage: 'converted', client_id: 'c9' }), clientId: 'c9', created: true });
  go('/admin/leads?lead=l1');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Convert to client' }));
  const confirm = await screen.findByRole('alertdialog', { name: 'Convert this lead to a client?' });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Convert to client' }));
  await waitFor(() => expect(mockLeads.convert).toHaveBeenCalledWith('l1'));
  expect(mockToast.success).toHaveBeenCalledWith('Converted. A new client login was created.');
  const drawer = screen.getByRole('dialog', { name: 'Asha Menon' });
  expect(await within(drawer).findByRole('button', { name: 'Open client Asha Menon' })).toBeInTheDocument();
  expect(within(drawer).queryByRole('button', { name: 'Convert to client' })).not.toBeInTheDocument();
});

test('dropping a card on another column moves it; on Lost it opens the drawer', async () => {
  render(<LeadsPage />);
  const card = (await screen.findAllByText('Asha Menon'))[0].closest('button');
  const store = {};
  const dataTransfer = { setData: (k, v) => { store[k] = v; }, getData: (k) => store[k], effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(card, { dataTransfer });
  fireEvent.drop(screen.getByRole('region', { name: 'Contacted' }), { dataTransfer });
  await waitFor(() => expect(mockLeads.update).toHaveBeenCalledWith('l1', { stage: 'contacted' }));

  // Show the closed columns, then drop on Lost: no request, the drawer opens.
  fireEvent.click(screen.getByRole('switch', { name: /Show converted/ }));
  const lost = await screen.findByRole('region', { name: 'Lost' });
  const ravi = screen.getAllByText('Ravi Rao')[0].closest('button');
  fireEvent.dragStart(ravi, { dataTransfer });
  fireEvent.drop(lost, { dataTransfer });
  expect(await screen.findByRole('dialog', { name: 'Ravi Rao' })).toBeInTheDocument();
  expect(mockLeads.update).toHaveBeenCalledTimes(1);
  expect(qs().get('closed')).toBe('1');
});

test('Add lead opens a form drawer and posts the lead', async () => {
  mockLeads.create.mockResolvedValue({ lead: lead({ id: 'l9', name: 'New Person', stage: 'new' }) });
  render(<LeadsPage />);
  await screen.findAllByText('Asha Menon');
  fireEvent.click(screen.getByRole('button', { name: 'Add lead' }));
  const form = await screen.findByRole('dialog', { name: 'Add a lead' });
  fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'New Person' } });
  fireEvent.change(within(form).getByLabelText('Phone'), { target: { value: '9876543210' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Add lead' }));
  await waitFor(() =>
    expect(mockLeads.create).toHaveBeenCalledWith({ name: 'New Person', phone: '9876543210', email: '', source: 'phone', notes: '' }),
  );
  expect(await screen.findByRole('dialog', { name: 'New Person' })).toBeInTheDocument();
  expect(mockToast.success).toHaveBeenCalledWith('Lead added.');
});

test('Edit saves only the changed details', async () => {
  go('/admin/leads?lead=l1');
  render(<LeadsPage />);
  const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Edit' }));
  const form = await screen.findByRole('dialog', { name: 'Edit lead' });
  fireEvent.change(within(form).getByRole('textbox', { name: 'Notes' }), { target: { value: 'Call after 6' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Save details' }));
  await waitFor(() => expect(mockLeads.update).toHaveBeenCalledWith('l1', { notes: 'Call after 6' }));
});
