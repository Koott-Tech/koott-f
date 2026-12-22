/** @jest-environment jsdom */
// Story 5.5, criteria 3, 4 and 8: the payouts page on made-up rows.
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FinancePayouts from '@/app/finance/payouts/page';
import { financeApi } from '@/lib/api/staff';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../../contexts/AuthContext', () => {
  const auth = { user: { role: 'finance' }, isAuthenticated: () => true, hasRole: (r) => r === 'finance', isLoading: false };
  return { useAuth: () => auth };
});
jest.mock('../../../components/admin/kit/RangePresetPicker', () => ({
  __esModule: true,
  default: ({ onSelect }) => (
    <button type="button" onClick={() => onSelect({ from: new Date('2026-09-01T00:00:00+05:30'), to: new Date('2026-11-30T23:00:00+05:30') })}>Quarter</button>
  ),
}));

beforeAll(() => {
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
});

// The letterhead PDF is drawn in e2e/finance-daily-calls.spec.mjs; here only its numbers matter.
jest.mock('../../../lib/payoutReceipt', () => ({ ...jest.requireActual('../../../lib/payoutReceipt'), generatePayoutReceiptPDF: jest.fn(async () => new Uint8Array([1])) }));

const person = (id, first) => ({ psychologist_id: id, psychologist: { id, first_name: first, last_name: 'Test', email: `${id}@therapist.example.test` } });
const session = (id, status, payout_status) => ({
  session_id: id, session_date: '2026-12-08', client_name: `Client ${id}`, status, payout_status, session_type: 'individual', session_type_label: 'Individual', is_couple: false, is_first_session: false, session_amount: 1000, doctor_wallet: 600, company_commission: 400,
});
const GAURI = [session('s1', 'completed', 'pending'), session('s2', 'completed', 'pending'), session('s3', 'no_show', 'pending'), session('s4', 'booked', 'not_due')];

let db; // what the API holds
let calls;
let mark; // replaced per test
const ok = (payouts) => ({ success: true, data: { payouts } });
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });

const pendingRow = (id, first, sessions, detail) => {
  const due = sessions.filter((s) => s.payout_status === 'pending');
  return {
    ...person(id, first), total_sessions: sessions.length, profile_total_sessions: sessions.length, completed_sessions: due.length,
    pending_payout_amount: due.length * 600, total_doctor_wallet: due.length * 600, payout_state: due.length ? 'pending' : 'not_due', can_mark_paid: due.length > 0,
    profile_payout_not_due: (sessions.length - due.length) * 600, session_details: detail ? sessions : [],
  };
};

beforeEach(() => {
  db = { pending: { p1: ['Gauri', GAURI], p2: ['Hema', [session('h1', 'completed', 'pending')]] }, paid: { p3: ['Indu', 2] }, failPending: false, failCompleted: false, failDetail: false };
  calls = [];
  jest.spyOn(console, 'error').mockImplementation(() => {});
  window.alert = jest.fn();
  jest.spyOn(financeApi, 'getPendingPayouts').mockImplementation(async (q) => {
    calls.push(['pending', q]);
    if (q.psychologistId ? db.failDetail : db.failPending) throw fail(500, 'INTERNAL_ERROR', 'Internal server error while fetching pending payouts');
    return ok(Object.entries(db.pending).filter(([id]) => !q.psychologistId || id === q.psychologistId).map(([id, [n, s]]) => pendingRow(id, n, s, !!q.psychologistId)));
  });
  jest.spyOn(financeApi, 'getDoctorPayouts').mockImplementation(async (q) => {
    calls.push(['completed', q]);
    if (db.failCompleted) throw fail(500, 'INTERNAL_ERROR', 'no');
    return ok(Object.entries(db.paid).filter(([id]) => !q.psychologistId || id === q.psychologistId).map(([id, [n, count]]) => ({
      ...person(id, n), total_sessions: count, total_doctor_wallet: count * 600, total_company_commission: count * 400,
      session_details: q.psychologistId ? [{ ...session(`${id}-x`, 'no_show'), session_type: 'package', session_type_label: undefined, is_couple: true, payout_status: undefined }] : [],
    })));
  });
  mark = async (body) => {
    db.paid[body.psychologist_id] = [db.pending[body.psychologist_id][0], body.sessionIds.length];
    delete db.pending[body.psychologist_id];
    return { success: true, data: { session_count: body.sessionIds.length, total_doctor_wallet: body.sessionIds.length * 600 } };
  };
  jest.spyOn(financeApi, 'markPayoutAsPaid').mockImplementation((body) => mark(body));
});
afterEach(() => jest.restoreAllMocks());

const user = () => userEvent.setup({ pointerEventsCheck: 0 });
const tab = (name) => screen.getByRole('tab', { name: new RegExp(name) });
async function open(u) {
  render(<FinancePayouts />);
  await screen.findByText('Gauri Test');
  await waitFor(() => expect(tab('Completed payouts')).toHaveTextContent('1'));
  calls.length = 0;
  return u;
}
async function menu(u, name, item) {
  await u.click(within(screen.getByText(name).closest('tr')).getByRole('button', { name: 'More actions' }));
  await u.click(await screen.findByRole('menuitem', { name: item }));
}
const dialogPay = () => screen.getAllByRole('button', { name: /^Mark as Paid$/ }).at(-1);
const listCalls = () => calls.filter(([, q]) => !q.psychologistId);

test('marking as paid stays on Pending, reads both lists again without sessions, and sets both counts', async () => {
  const u = await open(user());
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  calls.length = 0;
  await u.click(dialogPay());
  await waitFor(() => expect(screen.queryByText('Gauri Test')).not.toBeInTheDocument());
  expect(financeApi.markPayoutAsPaid.mock.calls.map(([b]) => b.sessionIds)).toEqual([['s1', 's2', 's3']]);
  expect(tab('Pending payouts')).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText('Hema Test')).toBeVisible();
  await waitFor(() => expect(tab('Pending payouts')).toHaveTextContent('1'));
  expect(tab('Completed payouts')).toHaveTextContent('2');
  expect(listCalls().map(([t, q]) => [t, q.listOnly])).toEqual(expect.arrayContaining([['pending', 'true'], ['completed', 'true']]));
  await u.click(tab('Completed payouts'));
  expect(await screen.findByText('Gauri Test')).toBeVisible();
  const card = (label) => screen.getByText(label).closest('div').parentElement;
  expect(card('Pending payout')).toHaveTextContent('₹600');
  expect(card('Completed payout')).toHaveTextContent('₹3,000');
});

test('the dialog shows the count and amount of exactly the sessions it sends', async () => {
  const u = await open(user());
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  // Two held and one no-show; the booked one is not in it.
  const box = screen.getByText(/Are you sure you want to mark/).parentElement;
  expect(box).toHaveTextContent(/essions[^:]*:\s*3/);
  expect(box).toHaveTextContent('₹1,800');
  await u.click(dialogPay());
  await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalled());
  expect(financeApi.markPayoutAsPaid.mock.calls[0][0].sessionIds).toEqual(['s1', 's2', 's3']);
});

test('both dates of the picker go to both addresses, with month and year for the old API', async () => {
  const u = await open(user());
  await u.click(screen.getByRole('button', { name: 'Quarter' }));
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls.find(([t]) => t === 'pending')[1]).toMatchObject({ dateFrom: '2026-09-01', dateTo: '2026-11-30', month: 9, year: 2026, listOnly: 'true' });
  expect(calls.find(([t]) => t === 'completed')[1]).toMatchObject({ dateFrom: '2026-09-01', dateTo: '2026-11-30', listOnly: 'true' });
});

test('opening one therapist on Completed asks for that therapist only; a couple package says so', async () => {
  const u = await open(user());
  await u.click(tab('Completed payouts'));
  await menu(u, 'Indu Test', /View Details/);
  await screen.findByText('Client p3-x');
  const detail = calls.filter(([, q]) => q.psychologistId);
  expect(detail).toHaveLength(1);
  expect(detail[0]).toEqual(['completed', expect.objectContaining({ psychologistId: 'p3' })]);
  expect(detail[0][1].listOnly).toBeUndefined();
  expect(screen.getByRole('row', { name: /Client p3-x/ })).toHaveTextContent(/couple package/i);
  expect(screen.getByRole('row', { name: /Client p3-x/ })).toHaveTextContent('Paid');
});

test('a no-show is due and a booked session is not yet due in the open therapist', async () => {
  const u = await open(user());
  await menu(u, 'Gauri Test', /View Details/);
  expect(await screen.findByRole('row', { name: /Client s3/ })).toHaveTextContent(/no show.*Pending/);
  expect(screen.getByRole('row', { name: /Client s4/ })).toHaveTextContent(/Not due/);
});

test('the other tab’s failed load is seen, never ₹0, and can be tried again', async () => {
  db.failPending = true;
  const u = user();
  render(<FinancePayouts />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded|Failed to load/);
  await u.click(tab('Completed payouts'));
  await screen.findByText('Indu Test');
  expect(screen.getByRole('alert')).toHaveTextContent(/Pending payouts could not be loaded/);
  expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  db.failPending = false;
  await u.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  expect(screen.getByText('₹2,400')).toBeVisible();
});

test('the dialog cannot be confirmed when the sessions could not be read', async () => {
  const u = await open(user());
  db.failDetail = true;
  await menu(u, 'Gauri Test', /Mark as Paid/);
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(dialogPay()).toBeDisabled();
  db.failDetail = false;
  await u.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(dialogPay()).toBeEnabled());
});

test('a second tap sends nothing', async () => {
  let done;
  mark = () => new Promise((r) => { done = r; });
  const u = await open(user());
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  const button = dialogPay();
  button.click();
  button.click();
  await u.click(button);
  expect(financeApi.markPayoutAsPaid).toHaveBeenCalledTimes(1);
  done({ success: true, data: {} });
  await waitFor(() => expect(screen.queryByText(/Are you sure/)).not.toBeInTheDocument());
});

const refuse = (error) => { mark = async () => { throw error; }; };
async function tryToPay(u) {
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  calls.length = 0;
  await u.click(dialogPay());
}
const twoLists = () => expect(new Set(listCalls().map(([t]) => t))).toEqual(new Set(['pending', 'completed']));

test.each([
  ['ALREADY_PAID', fail(409, 'ALREADY_PAID', 'Already marked, nothing new to pay.'), /Already marked/],
  ['NOTHING_TO_PAY', fail(404, 'NOTHING_TO_PAY', 'No completed sessions found'), /No completed sessions/],
  ['a 500', fail(500, 'INTERNAL_ERROR', 'Internal server error while marking'), /Internal server error while marking/],
  ['a lost connection', fail(0, 'network', 'Network error'), /may or may not have been saved/],
])('%s: shown, the dialog goes, both lists are read again', async (_, error, words) => {
  refuse(error);
  const u = await open(user());
  await tryToPay(u);
  expect(await screen.findByRole('alert')).toHaveTextContent(words);
  expect(screen.queryByText(/Are you sure/)).not.toBeInTheDocument();
  await waitFor(twoLists);
  expect(tab('Pending payouts')).toHaveAttribute('aria-selected', 'true');
});

test.each([
  ['PAYOUT_BUSY', fail(409, 'PAYOUT_BUSY', 'Someone else is changing these sessions'), /Someone else/],
  ['DATABASE_UPDATE_NEEDED', fail(503, 'DATABASE_UPDATE_NEEDED', 'Mark as paid needs the database update'), /database update/],
])('%s: shown in the dialog, which stays', async (_, error, words) => {
  refuse(error);
  const u = await open(user());
  await tryToPay(u);
  expect(await screen.findByRole('alert')).toHaveTextContent(words);
  expect(screen.getByText(/Are you sure/)).toBeVisible();
  expect(dialogPay()).toBeEnabled();
  expect(listCalls()).toEqual([]);
});

test('PAYOUT_CHANGED: shown, lists and the open therapist read again, and the next try sends the new sessions', async () => {
  const u = await open(user());
  const pay = mark;
  mark = async () => {
    db.pending.p1 = ['Gauri', GAURI.slice(1)];
    throw fail(409, 'PAYOUT_CHANGED', 'These sessions have changed');
  };
  await tryToPay(u);
  expect(await screen.findByRole('alert')).toHaveTextContent(/have changed/);
  await waitFor(twoLists);
  await waitFor(() => expect(screen.getByText(/Are you sure/).parentElement).toHaveTextContent('₹1,200'));
  mark = pay;
  await u.click(dialogPay());
  await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalledTimes(2));
  expect(financeApi.markPayoutAsPaid.mock.calls[1][0].sessionIds).toEqual(['s2', 's3']);
});

test('PAYOUT_CHANGED because some of the sessions are already settled: nothing marked, the rest is sent next', async () => {
  const u = await open(user());
  const pay = mark;
  mark = async () => {
    // Someone settled s1 and s2 meanwhile: they are no longer due, s3 still is.
    db.pending.p1 = ['Gauri', GAURI.slice(2)];
    db.paid.p1 = ['Gauri', 2];
    throw fail(409, 'PAYOUT_CHANGED', 'Some of these sessions are already paid. Nothing was marked.');
  };
  await tryToPay(u);
  expect(await screen.findByRole('alert')).toHaveTextContent('Some of these sessions are already paid. Nothing was marked.');
  await waitFor(twoLists);
  const box = () => screen.getByText(/Are you sure/).parentElement;
  await waitFor(() => expect(box()).toHaveTextContent('₹600'));
  expect(box()).toHaveTextContent(/essions[^:]*:\s*1/);
  expect(tab('Pending payouts')).toHaveAttribute('aria-selected', 'true');
  mark = pay;
  await u.click(dialogPay());
  await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalledTimes(2));
  expect(financeApi.markPayoutAsPaid.mock.calls[1][0].sessionIds).toEqual(['s3']);
});

test('the old API: a pending list without amounts shows a dash, not ₹0, and one can still be paid', async () => {
  financeApi.getPendingPayouts.mockImplementation(async (q) => ok(Object.entries(db.pending).filter(([id]) => !q.psychologistId || id === q.psychologistId).map(([id, [n, s]]) => {
    const row = pendingRow(id, n, s, !!q.psychologistId);
    return q.psychologistId ? row : { ...row, pending_payout_amount: null, total_doctor_wallet: null, total_sessions: null, completed_sessions: null };
  })));
  const u = await open(user());
  await u.click(tab('Completed payouts'));
  expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  await u.click(tab('Pending payouts'));
  await tryToPay(u);
  await waitFor(() => expect(financeApi.markPayoutAsPaid.mock.calls[0][0].sessionIds).toEqual(['s1', 's2', 's3']));
});

describe('with a receipt', () => {
  beforeEach(() => {
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    jest.spyOn(financeApi, 'sendReceiptEmail').mockResolvedValue({ success: true });
  });
  const openReceipt = async (u) => {
    await menu(u, 'Gauri Test', /Mark as Paid/);
    await waitFor(() => expect(dialogPay()).toBeEnabled());
    await u.click(screen.getByRole('button', { name: /Preview receipt/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Send receipt & mark as paid/ })).toBeEnabled());
  };

  test('the receipt is the sessions that are sent, the no-show with them', async () => {
    const u = await open(user());
    await openReceipt(u);
    expect(screen.getByRole('row', { name: /Individual Follow Up/ })).toHaveTextContent('3₹600₹1,800');
    expect(screen.getByRole('row', { name: /Amount paid to therapist/ })).toHaveTextContent('₹1,620');
    await u.click(screen.getByRole('button', { name: /Send receipt & mark as paid/ }));
    await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalledTimes(1));
    const { receiptNo } = financeApi.sendReceiptEmail.mock.calls[0][0];
    expect(financeApi.markPayoutAsPaid.mock.calls[0][0]).toMatchObject({ sessionIds: ['s1', 's2', 's3'], receipt_no: receiptNo });
    await waitFor(() => expect(screen.queryByText('Gauri Test')).not.toBeInTheDocument());
  });

  test('refused as busy: a second try marks as paid without a second e-mail', async () => {
    const pay = mark;
    refuse(fail(409, 'PAYOUT_BUSY', 'Someone else is changing these sessions'));
    const u = await open(user());
    await openReceipt(u);
    await u.click(screen.getByRole('button', { name: /Send receipt & mark as paid/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/was emailed.*Someone else/);
    mark = pay;
    const again = await screen.findByRole('button', { name: 'Mark as paid' });
    await waitFor(() => expect(again).toBeEnabled());
    await u.click(again);
    await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalledTimes(2));
    expect(financeApi.sendReceiptEmail).toHaveBeenCalledTimes(1);
    expect(financeApi.markPayoutAsPaid.mock.calls[1][0].receipt_no).toBe(financeApi.sendReceiptEmail.mock.calls[0][0].receiptNo);
  });
});
