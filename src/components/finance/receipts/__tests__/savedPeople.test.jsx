/** @jest-environment jsdom */
// Story 5.11, criteria 3 and 4: the Receipts page shows only the people koott-b gives, says so when
// there is no one or the list could not be read, and makes no certificate without a name.
// Everyone is made up.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockApi = {};
jest.mock('../../../../lib/api/staff', () => ({
  financeApi: new Proxy({}, { get: (_t, name) => (...a) => (mockApi[name] ? mockApi[name](...a) : Promise.resolve({ success: true, data: {} })) }),
}));
const mockAuth = { user: { id: 'u1', role: 'finance' }, isAuthenticated: () => true, hasRole: () => true, isLoading: false };
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => mockAuth }));
const mockRouter = { push: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
const mockPdf = jest.fn(async () => new Uint8Array([1, 2, 3]));
jest.mock('../../../../lib/salaryCertificatePdf', () => ({ ...jest.requireActual('../../../../lib/salaryCertificatePdf'), generateSalaryCertificatePDF: (...a) => mockPdf(...a) }));

import ReceiptsPage from '../../../../app/finance/receipts/page';
import { RECEIPT_KEYS, writeReceiptItem } from '../../../../lib/receiptDrafts';

const ASHA = { id: 'r1', employeeId: 'T-001', name: 'Asha Varma', email: 'asha@example.com', designation: 'Care manager', location: 'Kochi, India' };
const BIJU = { id: 'r2', employeeId: 'T-002', name: 'Biju Nair', email: null, designation: 'Accountant', location: 'Calicut, India' };
const answer = (employees) => async () => ({ success: true, data: { employees, source: 'database' } });
const NO_ONE = /^No one is saved yet/;

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  Object.keys(mockApi).forEach((k) => delete mockApi[k]);
  mockPdf.mockClear();
  window.alert = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  URL.createObjectURL = jest.fn(() => 'blob:made-up');
  URL.revokeObjectURL = jest.fn();
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  HTMLAnchorElement.prototype.click.mockRestore();
  console.error.mockRestore();
});

const open = async () => {
  render(<ReceiptsPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Salary Certificate/ }));
  await act(async () => {});
};
const people = () => [...screen.getByLabelText('Saved Employee').options].slice(1).map((o) => o.textContent);
const press = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test('the people are the ones koott-b gives, and choosing one fills the form', async () => {
  mockApi.getSalaryEmployees = answer([ASHA, BIJU, { ...ASHA, id: 'r4', employeeId: 'T-004', email: '' }]);
  await open();
  expect(people()).toEqual(['T-001 — Asha Varma — Care manager', 'T-002 — Biju Nair — Accountant', 'T-004 — Asha Varma — Care manager']);
  expect(screen.queryByText(NO_ONE)).toBeNull();
  for (const label of ['Employee Name', 'Employee ID', 'Employee Contact', 'Designation', 'Email for sending']) {
    expect(screen.getByLabelText(label)).toHaveValue('');
  }
  expect(screen.getByLabelText('Employee Location')).toHaveValue('Calicut, India');
  fireEvent.change(screen.getByLabelText('Saved Employee'), { target: { value: 't-001' } });
  expect(screen.getByLabelText('Employee Name')).toHaveValue('Asha Varma');
  expect(screen.getByLabelText('Employee Location')).toHaveValue('Kochi, India');
  expect(screen.getByLabelText('Email for sending')).toHaveValue('asha@example.com');
});

test('an empty list says that no one is saved, and the first one saved is listed', async () => {
  mockApi.getSalaryEmployees = answer([]);
  mockApi.saveSalaryEmployee = jest.fn(async (e) => ({ success: true, data: { employee: { id: 'r1', ...e } } }));
  await open();
  expect(people()).toEqual([]);
  expect(screen.getByText(NO_ONE)).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  await press('Manage');
  expect(within(screen.getByRole('dialog')).getByText('No one is saved yet.')).toBeInTheDocument();
  await press('Add New Employee');
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByLabelText('Employee ID'), { target: { value: 'T-001' } });
  fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'Asha Varma' } });
  await press('Save Employee');
  expect(mockApi.saveSalaryEmployee).toHaveBeenCalledWith({ name: 'Asha Varma', email: '', employeeId: 'T-001', location: 'Calicut, India', designation: '' });
  await waitFor(() => expect(people()).toEqual(['T-001 — Asha Varma']));
  expect(screen.queryByText(NO_ONE)).toBeNull();
});

test.each([
  ['a refusal', async () => { throw new Error('Internal server error while fetching salary employees'); }],
  ['an answer without a list', async () => ({ success: true, data: {} })],
])('a failed read (%s) says so, tries again, and leaves the form usable', async (_what, fails) => {
  mockApi.getSalaryEmployees = fails;
  await open();
  expect(screen.getByRole('alert')).toHaveTextContent('The saved employees could not be loaded.');
  expect(screen.getByRole('alert')).not.toHaveTextContent('Internal server error');
  expect(screen.queryByText(NO_ONE)).toBeNull();
  type('Employee Name', 'Chitra Das');
  mockApi.getSalaryEmployees = answer([ASHA]);
  await press('Try again');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(people()).toEqual(['T-001 — Asha Varma — Care manager']);
  expect(screen.getByLabelText('Employee Name')).toHaveValue('Chitra Das');
});

test('without a name it is not downloaded, printed or sent; with one it is', async () => {
  mockApi.getSalaryEmployees = answer([]);
  mockApi.sendReceiptEmail = jest.fn(async () => ({ success: true }));
  window.open = jest.fn();
  await open();
  type('Employee Name', '   ');
  type('Email for sending', 'asha@example.com');
  for (const name of ['Download PDF', 'Print', 'Email']) await press(name);
  expect(window.alert.mock.calls).toEqual(Array(3).fill(['Enter the employee name first.']));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(mockPdf).not.toHaveBeenCalled();
  expect(window.open).not.toHaveBeenCalled();

  type('Employee Name', 'Asha Varma');
  await press('Email');
  expect(mockApi.sendReceiptEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'asha@example.com', recipientName: 'Asha Varma', template: 'salaryCertificate' }));
  await press('Download PDF');
  await press('Confirm & Download');
  expect(screen.getByText('Downloaded!')).toBeInTheDocument();
  expect(mockPdf).toHaveBeenCalledTimes(2);
});

test('a draft kept before this story still opens', async () => {
  mockApi.getSalaryEmployees = answer([]);
  writeReceiptItem(RECEIPT_KEYS.salaryCertificateDraft, {
    payslipId: 'KSC0140', employeeName: 'Biju Nair', employeeId: 'T-002', employeeLocation: 'Calicut, India', earnings: [{ label: 'Basic Pay', amount: '21000' }],
  });
  await open();
  expect(screen.getByLabelText('Payslip ID')).toHaveValue('KSC0140');
  expect(screen.getByLabelText('Employee Name')).toHaveValue('Biju Nair');
  expect(screen.getByLabelText('Basic Pay')).toHaveValue(21000);
});

test('choosing another person leaves nothing of the one before', async () => {
  mockApi.getSalaryEmployees = answer([ASHA, { id: 'r2', employeeId: 'T-002', name: 'Biju Nair', email: null }]);
  mockApi.sendReceiptEmail = jest.fn(async () => ({ success: true }));
  await open();
  const choose = (key) => fireEvent.change(screen.getByLabelText('Saved Employee'), { target: { value: key } });
  choose('t-001');
  expect(screen.getByLabelText('Email for sending')).toHaveValue('asha@example.com');
  choose('t-002');
  const shown = Object.fromEntries(['Employee Name', 'Employee ID', 'Employee Contact', 'Email for sending', 'Designation', 'Employee Location'].map((l) => [l, screen.getByLabelText(l).value]));
  expect(shown).toEqual({
    'Employee Name': 'Biju Nair', 'Employee ID': 'T-002', 'Employee Contact': '', 'Email for sending': '', Designation: '', 'Employee Location': 'Calicut, India',
  });
  await press('Email');
  expect(window.alert).toHaveBeenCalledWith('Select or enter a valid recipient email first.');
  expect(mockApi.sendReceiptEmail).not.toHaveBeenCalled();
  await press('Download PDF');
  await press('Confirm & Download');
  expect(JSON.stringify(mockPdf.mock.calls[0][0])).not.toMatch(/asha|Kochi|Care manager/i);
});

test('the payout receipt: a saved recipient has nothing of the therapist chosen before', async () => {
  mockApi.getPsychologists = async () => ({ success: true, data: { psychologists: [{ id: 'p1', first_name: 'Asha', last_name: 'Varma', email: 'asha@example.com', designation: 'Clinical psychologist', location: 'Kochi, India' }] } });
  writeReceiptItem(RECEIPT_KEYS.receiptRecipients, [{ name: 'Biju Nair', email: 'biju@example.com' }]);
  render(<ReceiptsPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Payout Receipt - 2026/ }));
  await act(async () => {});
  const choose = (email) => act(async () => { fireEvent.change(screen.getByLabelText('Therapist / saved email'), { target: { value: email } }); });
  await choose('asha@example.com');
  expect(screen.getByLabelText('Location')).toHaveValue('Kochi, India');
  expect(screen.getByDisplayValue('Clinical psychologist')).toBeInTheDocument();
  await choose('biju@example.com');
  expect(screen.getByLabelText('Email')).toHaveValue('biju@example.com');
  expect(screen.getByDisplayValue('Biju Nair')).toBeInTheDocument();
  expect(screen.getByLabelText('Location')).toHaveValue('Calicut, India');
  expect(screen.queryByDisplayValue('Clinical psychologist')).toBeNull();
  // As before: the page's usual job, and one typed by hand stays when the same person is taken again.
  const job = screen.getByDisplayValue('Consultant Psychologist');
  fireEvent.change(job, { target: { value: 'Counsellor' } });
  await press('Recalculate');
  expect(job).toHaveValue('Counsellor');
});

/** An answer that comes when the test says so. */
const later = () => {
  let give;
  const promise = new Promise((resolve) => { give = resolve; });
  return { promise, give: (value) => act(async () => { give(value); }) };
};
const choose = (key) => fireEvent.change(screen.getByLabelText('Saved Employee'), { target: { value: key } });
const saved = (employee) => ({ success: true, data: { employee } });
/** The Save beside "Saved Employee"; the first one on the page keeps the draft. */
const saveOnForm = () => act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[1]); });
const field = (label) => screen.getByLabelText(label).value;

test('a save that is answered late leaves the person chosen and typed meanwhile', async () => {
  const slow = later();
  mockApi.getSalaryEmployees = answer([ASHA, BIJU]);
  mockApi.saveSalaryEmployee = jest.fn(() => slow.promise);
  await open();
  choose('t-001');
  await saveOnForm();
  choose('t-002');
  type('Designation', 'Senior accountant');
  type('Basic Pay', '21000');
  await slow.give(saved({ ...ASHA, designation: 'Team lead' }));
  expect(['Employee Name', 'Employee ID', 'Employee Contact', 'Email for sending', 'Designation', 'Basic Pay'].map(field))
    .toEqual(['Biju Nair', 'T-002', '', '', 'Senior accountant', '21000']);
  expect(people()).toContain('T-001 — Asha Varma — Team lead');
});

test('a save from the Manage window that is answered late changes neither the form nor the person opened there since', async () => {
  const slow = later();
  mockApi.getSalaryEmployees = answer([ASHA, BIJU]);
  mockApi.saveSalaryEmployee = jest.fn(() => slow.promise);
  await open();
  await press('Manage');
  await press(/Asha Varma/);
  await press('Save Employee');
  await press(/Biju Nair/);
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByLabelText('Designation'), { target: { value: 'Senior accountant' } });
  await slow.give(saved(ASHA));
  expect(dialog.getByLabelText('Name')).toHaveValue('Biju Nair');
  expect(dialog.getByLabelText('Designation')).toHaveValue('Senior accountant');
  // Saved without a change meanwhile, the person goes on the form and the window closes, as always.
  mockApi.saveSalaryEmployee = jest.fn(async (e) => saved({ id: 'r2', ...e }));
  await press('Save Employee');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(['Employee Name', 'Designation'].map(field)).toEqual(['Biju Nair', 'Senior accountant']);
});

test('"Email sent" stands only beside the person it was sent to', async () => {
  const slow = later();
  mockApi.getSalaryEmployees = answer([ASHA, { ...BIJU, email: 'biju@example.com' }]);
  mockApi.sendReceiptEmail = jest.fn(() => slow.promise);
  await open();
  choose('t-001');
  await press('Email');
  choose('t-002');
  await slow.give({ success: true });
  expect(mockApi.sendReceiptEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'asha@example.com' }));
  expect(screen.queryByText('Email sent')).toBeNull();
  await press('Email');
  expect(screen.getByText('Email sent')).toBeInTheDocument();
  type('Employee Name', 'Chitra Das');
  expect(screen.queryByText('Email sent')).toBeNull();
});

test('a person saved while the list is being read stays in it', async () => {
  const slow = later();
  mockApi.getSalaryEmployees = () => slow.promise;
  mockApi.saveSalaryEmployee = jest.fn(async (e) => saved({ id: 'r3', ...e }));
  await open();
  type('Employee Name', 'Chitra Das');
  type('Employee ID', 'T-003');
  await saveOnForm();
  expect(people()).toEqual(['T-003 — Chitra Das']);
  await slow.give({ success: true, data: { employees: [ASHA, BIJU] } }); // read before the save
  expect(people()).toEqual(['T-003 — Chitra Das', 'T-001 — Asha Varma — Care manager', 'T-002 — Biju Nair — Accountant']);
});

test('the payout receipt: sessions that come late leave what was typed about the recipient', async () => {
  const slow = later();
  mockApi.getPsychologists = async () => ({ success: true, data: { psychologists: [{ id: 'p1', first_name: 'Asha', last_name: 'Varma', email: 'asha@example.com', designation: 'Clinical psychologist' }] } });
  mockApi.getDoctorFinanceProfile = () => slow.promise;
  render(<ReceiptsPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Payout Receipt - 2026/ }));
  await act(async () => {});
  await act(async () => { fireEvent.change(screen.getByLabelText('Therapist / saved email'), { target: { value: 'asha@example.com' } }); });
  type('Location', 'Kochi, India');
  fireEvent.change(screen.getByDisplayValue('Clinical psychologist'), { target: { value: 'Counsellor' } });
  await slow.give({ success: true, data: {} });
  expect(field('Location')).toBe('Kochi, India');
  expect(screen.getByDisplayValue('Counsellor')).toBeInTheDocument();
});
