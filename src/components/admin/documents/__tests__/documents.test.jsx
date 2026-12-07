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

const mockDocs = { list: jest.fn(), create: jest.fn(), open: jest.fn(), update: jest.fn(), remove: jest.fn() };
jest.mock('../../../../lib/staffApi.js', () => ({
  documentsApi: new Proxy({}, { get: (_t, k) => (...a) => mockDocs[k](...a) }),
}));
const mockAdmin = { listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })) };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
}));
const mockUsePeople = jest.fn(() => ({
  people: [
    { key: 'user:hr1', name: 'Hari HR', roleLabel: 'HR' },
    { key: 'psychologist:p1', name: 'Dr Meera', roleLabel: 'Therapist' },
  ],
  loaded: true,
}));
jest.mock('../../../tasks/taskUi.jsx', () => ({ usePeople: () => mockUsePeople() }));
let mockUser = { id: 'hr1', role: 'hr' };
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: mockUser }) }));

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
    usePathname: () => '/hr/documents',
  };
});

import DocumentsPage from '../DocumentsPage';
import {
  canEditDocument,
  clearDocumentsCache,
  createFields,
  editBody,
  expiryState,
  exportUrlFor,
  fetchDocuments,
  fileError,
  filterDocuments,
  serverQuery,
  withEdit,
} from '../documentsData';

const DOCS = [
  { id: 'd1', title: 'RCI licence', kind: 'licence', person_type: 'psychologist', person_id: 'p1', personName: 'Dr Meera', expires_on: '2026-12-20', expiry: 'soon', file_path: 'x/1__lic.pdf', file_name: 'lic.pdf', uploaded_by: 'hr1', created_at: '2026-01-01T00:00:00Z' },
  { id: 'd2', title: 'Contract', kind: 'contract', person_type: 'user', person_id: 's1', personName: 'Sam Staff', expires_on: null, expiry: 'none', file_path: null, file_name: null, uploaded_by: 'hr1', created_at: '2026-02-01T00:00:00Z' },
  { id: 'd3', title: 'Aadhaar', kind: 'id_proof', person_type: 'user', person_id: 's1', personName: 'Sam Staff', expires_on: null, expiry: 'none', file_path: 'x/3__id.png', file_name: 'id.png', uploaded_by: 's1', created_at: '2026-03-01T00:00:00Z' },
];

const go = (url) => window.history.replaceState(null, '', url);

beforeEach(() => {
  go('/hr/documents');
  mockUser = { id: 'hr1', role: 'hr' };
  clearDocumentsCache();
  Object.values(mockDocs).forEach((fn) => fn.mockReset());
  mockAdmin.listViews.mockClear();
  mockUsePeople.mockClear();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockDocs.list.mockResolvedValue({ documents: DOCS, kinds: [] });
});

/* ------------------------------------------------------------------ helpers */

test('serverQuery: expiry always; person for HR / Admin only; mine pins it to you', () => {
  const params = { expiry: 'attention', person: 'user:s1', kind: ['licence'], q: 'x' };
  expect(serverQuery(params, { manage: true })).toEqual({ expiry: 'attention', person: 'user:s1' });
  expect(serverQuery(params, { manage: false })).toEqual({ expiry: 'attention' });
  expect(serverQuery(params, { manage: true, mine: true, meKey: 'user:hr1' })).toEqual({ expiry: 'attention', person: 'user:hr1' });
  expect(exportUrlFor({ expiry: 'soon' })).toBe('/documents?expiry=soon');
  expect(exportUrlFor({})).toBe('/documents');
});

test('filterDocuments: kind and search in the browser, server order kept', () => {
  expect(filterDocuments(DOCS, { kind: ['contract', 'id_proof'] }).map((d) => d.id)).toEqual(['d2', 'd3']);
  expect(filterDocuments(DOCS, { q: 'meera' }).map((d) => d.id)).toEqual(['d1']);
  expect(filterDocuments(DOCS, { q: 'id.png' }).map((d) => d.id)).toEqual(['d3']);
});

test('expiryState matches the server (IST, 30 days); edits recompute it', () => {
  const now = Date.parse('2026-12-07T06:00:00Z');
  expect(expiryState(null, now)).toBe('none');
  expect(expiryState('2026-12-06', now)).toBe('expired');
  expect(expiryState('2026-12-07', now)).toBe('soon');
  expect(expiryState('2027-01-06', now)).toBe('soon');
  expect(expiryState('2027-01-07', now)).toBe('ok');
  expect(withEdit(DOCS[1], { id: 'd2', title: 'Contract v2', expires_on: '2026-12-01' }, now)).toMatchObject({
    title: 'Contract v2', personName: 'Sam Staff', expiry: 'expired',
  });
});

test('who may edit, form bodies and file checks', () => {
  expect(canEditDocument(DOCS[0], { id: 's1' }, false)).toBe(false); // HR filed it
  expect(canEditDocument(DOCS[2], { id: 's1' }, false)).toBe(true); // they uploaded it
  expect(canEditDocument(DOCS[2], { id: 'x' }, true)).toBe(true); // HR / Admin
  expect(createFields({ title: ' Lic ', kind: 'licence', expires_on: '', person: '' }, { manage: true, meKey: 'user:hr1' })).toEqual({
    title: 'Lic', kind: 'licence', expires_on: '', person: 'user:hr1',
  });
  expect(createFields({ title: 'Lic', kind: 'licence', person: 'user:s1' }, { manage: false }).person).toBeUndefined();
  expect(editBody({ title: 'A', kind: 'other', expires_on: '' })).toEqual({ title: 'A', kind: 'other', expires_on: null });
  expect(fileError({ type: 'application/zip', size: 10 })).toBe('PDF, Word or image files only.');
  expect(fileError({ type: 'application/pdf', size: 16 * 1024 * 1024 })).toBe('Files can be up to 15 MB.');
  expect(fileError({ type: 'application/pdf', size: 10 })).toBeNull();
});

test('fetchDocuments passes the server query', async () => {
  await fetchDocuments({ expiry: 'expired' });
  expect(mockDocs.list).toHaveBeenCalledWith({ expiry: 'expired' });
});

/* --------------------------------------------------------------------- page */

test('HR: everyone’s documents, expiry sent to the server, kind filtered in the browser', async () => {
  go('/hr/documents?expiry=attention&kind=licence');
  render(<DocumentsPage />);
  const table = await screen.findByRole('table', { name: 'Documents' });
  expect(await within(table).findByText('RCI licence')).toBeInTheDocument();
  expect(within(table).queryByText('Contract')).not.toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Person' })).toBeInTheDocument();
  expect(mockDocs.list).toHaveBeenCalledWith({ expiry: 'attention' });
  expect(mockUsePeople).toHaveBeenCalled();
});

test('?open=<id> opens the drawer under ?document=; Remove needs the title typed', async () => {
  mockDocs.remove.mockResolvedValue({ deleted: true });
  go('/hr/documents?open=d2');
  render(<DocumentsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'Contract' });
  expect(new URLSearchParams(window.location.search).get('document')).toBe('d2');
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Remove…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Remove' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'contract' } });
  fireEvent.click(button);
  await waitFor(() => expect(mockDocs.remove).toHaveBeenCalledWith('d2'));
  const table = screen.getByRole('table', { name: 'Documents' });
  await waitFor(() => expect(within(table).queryByText('Contract')).not.toBeInTheDocument());
});

test('Open file asks for the 5-minute link and sends the new tab there', async () => {
  const tab = { location: { href: '' }, close: jest.fn() };
  const open = jest.spyOn(window, 'open').mockReturnValue(tab);
  mockDocs.open.mockResolvedValue({ url: 'https://files.example/signed' });
  go('/hr/documents?document=d1');
  render(<DocumentsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'RCI licence' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Open file' }));
  await waitFor(() => expect(tab.location.href).toBe('https://files.example/signed'));
  expect(mockDocs.open).toHaveBeenCalledWith('d1');
  open.mockRestore();
});

test('/staff (mine): own documents only, no person column, no Remove, no saved views or people list', async () => {
  mockUser = { id: 's1', role: 'staff' };
  mockDocs.list.mockResolvedValue({ documents: DOCS.slice(1), kinds: [] });
  go('/staff/documents?person=user:hr1&open=d3');
  render(<DocumentsPage mine />);
  expect(screen.getByRole('heading', { name: 'My documents', hidden: true })).toBeInTheDocument();
  const drawer = await screen.findByRole('dialog', { name: 'Aadhaar' });
  expect(within(drawer).getByRole('button', { name: 'Edit' })).toBeInTheDocument(); // they uploaded it
  expect(within(drawer).queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  expect(mockDocs.list).toHaveBeenCalledWith({}); // the ?person= in the URL is ignored
  const table = screen.getByRole('table', { name: 'My documents', hidden: true });
  expect(within(table).queryByRole('columnheader', { name: 'Person', hidden: true })).not.toBeInTheDocument();
  expect(screen.queryByText('1 on')).not.toBeInTheDocument(); // ?person= isn't a filter here
  expect(mockAdmin.listViews).not.toHaveBeenCalled();
  expect(mockUsePeople).not.toHaveBeenCalled();
});

test('/staff: a document HR filed can’t be edited there', async () => {
  mockUser = { id: 's1', role: 'staff' };
  mockDocs.list.mockResolvedValue({ documents: DOCS.slice(1), kinds: [] });
  go('/staff/documents?document=d2');
  render(<DocumentsPage mine />);
  const drawer = await screen.findByRole('dialog', { name: 'Contract' });
  expect(within(drawer).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  expect(within(drawer).getByText('HR filed this document. Ask HR to change it.')).toBeInTheDocument();
});

test('Add a document (staff) sends no person and the file alongside', async () => {
  mockUser = { id: 's1', role: 'staff' };
  mockDocs.create.mockResolvedValue({ document: { id: 'd9' } });
  go('/staff/documents');
  render(<DocumentsPage mine />);
  await screen.findByRole('table', { name: 'My documents' });
  fireEvent.click(screen.getByRole('button', { name: 'Add a document' }));
  const form = await screen.findByRole('dialog', { name: 'Add a document' });
  expect(within(form).queryByText('Whose document')).not.toBeInTheDocument();
  fireEvent.change(within(form).getByRole('textbox', { name: /Name/ }), { target: { value: 'Degree' } });
  const file = new File(['%PDF'], 'degree.pdf', { type: 'application/pdf' });
  fireEvent.change(form.querySelector('input[type="file"]'), { target: { files: [file] } });
  expect(await within(form).findByText('degree.pdf')).toBeInTheDocument();
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(mockDocs.create).toHaveBeenCalledWith({ title: 'Degree', kind: 'licence', expires_on: '', person: undefined }, file));
  await waitFor(() => expect(mockDocs.list).toHaveBeenCalledTimes(2));
});
