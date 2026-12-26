/** @jest-environment jsdom */
// Story 5.5, criteria 3, 4 and 8: the payouts page on made-up rows.
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FinancePayouts from '@/app/finance/payouts/page';
import PayoutReceiptPreview from '@/components/finance/PayoutReceiptPreview';
import { financeApi } from '@/lib/api/staff';

const mockInfo = jest.fn();
jest.mock('../../../components/board/base/toast/toast', () => ({ toast: Object.assign(jest.fn(), { info: (...a) => mockInfo(...a) }), Toaster: () => null }));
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
// As request.ts throws koott-b's own refusal: with its body. No answer, or a gateway's page, has none.
const fail = (status, code, message) => Object.assign(new Error(message), { status, code, ...(status && code !== 'invalid_json' ? { body: { success: false, message, code } } : {}) });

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
    const gross = body.sessionIds.length * 600;
    return { success: true, data: { session_count: body.sessionIds.length, total_doctor_wallet: gross, tds_amount: gross * 0.1, tds_percentage: 10, net_payout: gross * 0.9 } };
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

test.each([['SESSION_CHANGED', true], ['ALREADY_REFUNDED', false]])('a session that cannot be deleted (%s): koott-b’s words, and read again only when it changed', async (code, again) => {
  const u = await open(user());
  await menu(u, 'Gauri Test', /View Details/);
  const row = await screen.findByRole('row', { name: /Client s1/ });
  window.confirm = jest.fn(() => true);
  jest.spyOn(financeApi, 'deleteSession').mockRejectedValue(fail(409, code, `koott-b says ${code}.`));
  calls.length = 0;
  await u.click(within(row).getByRole('button', { name: 'Delete session' }));
  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(`koott-b says ${code}.`));
  await waitFor(() => expect(calls.map(([t, q]) => `${t} ${q.psychologistId || 'list'}`).sort()).toEqual(again ? ['completed list', 'pending list', 'pending p1'] : []));
  expect(screen.getByRole('row', { name: /Client s1/ })).toBeVisible();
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

test('trying again in the dialog reads the dates it was opened with, also when the page’s have changed', async () => {
  const u = await open(user());
  db.failDetail = true;
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByText('Quarter')); // behind the dialog
  db.failDetail = false;
  await u.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  const dates = calls.filter(([, q]) => q.psychologistId === 'p1').map(([, { dateFrom, dateTo }]) => ({ dateFrom, dateTo }));
  expect(dates).toHaveLength(2);
  expect(dates[1]).toEqual(dates[0]);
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

test('a row’s saved amounts are koott-b’s, not the ones typed', async () => {
  // Koott-b keeps ₹1,500 / ₹500 / ₹1,000 whatever was typed; the read after it is held back.
  jest.spyOn(financeApi, 'updateSessionCommission').mockResolvedValue({ success: true, data: { session_id: 's1', session_amount: 1500, commission_amount: 500, doctor_wallet: 1000 } });
  const u = await open(user());
  await menu(u, 'Gauri Test', /View Details/);
  const row = () => screen.getByRole('row', { name: /Client s1/ });
  await screen.findByRole('row', { name: /Client s1/ });
  await u.click(within(row()).getByRole('button', { name: /Edit/ }));
  financeApi.getPendingPayouts.mockImplementation(() => new Promise(() => {}));
  const typed = within(row()).getAllByRole('spinbutton');
  await u.clear(typed[0]);
  await u.type(typed[0], '4500');
  await u.click(within(row()).getByRole('button', { name: /Save/ }));
  await waitFor(() => expect(within(row()).queryAllByRole('spinbutton')).toHaveLength(0));
  expect(row()).toHaveTextContent('₹1,500');
  expect(row()).toHaveTextContent('₹1,000');
  expect(row()).toHaveTextContent('₹500');
  expect(row()).not.toHaveTextContent('4,500');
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

  const send = () => screen.getByRole('button', { name: /Send receipt & mark as paid/ });
  const order = () => {
    const at = (fn) => fn.mock.invocationCallOrder[0];
    return at(financeApi.markPayoutAsPaid) < at(financeApi.sendReceiptEmail);
  };
  const marks = () => financeApi.markPayoutAsPaid.mock.calls.map(([b]) => b);
  const mails = () => financeApi.sendReceiptEmail.mock.calls.map(([b]) => b);
  const gone = () => expect(screen.queryByText('Payout receipt')).not.toBeInTheDocument();

  test('marked first, then emailed, once each on a double tap', async () => {
    const u = await open(user());
    await openReceipt(u);
    const button = send();
    button.click();
    button.click();
    await waitFor(gone);
    expect(marks()).toHaveLength(1);
    expect(mails()).toHaveLength(1);
    expect(order()).toBe(true);
  });

  test('refused as busy: nothing emailed, and it says so; the next try has the same receipt number', async () => {
    const pay = mark;
    refuse(fail(409, 'PAYOUT_BUSY', 'Someone else is changing these sessions.'));
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent('Someone else is changing these sessions. No receipt was emailed.');
    expect(mails()).toEqual([]);
    mark = pay;
    await waitFor(() => expect(send()).toBeEnabled());
    await u.click(send());
    await waitFor(gone);
    expect(marks()[1].receipt_no).toBe(marks()[0].receipt_no);
    expect(mails().map((m) => m.receiptNo)).toEqual([marks()[0].receipt_no]);
  });

  test.each([
    ['ALREADY_PAID', fail(409, 'ALREADY_PAID', 'Already marked, nothing new to pay.'), 'Already marked, nothing new to pay. No receipt was emailed.'],
    ['a gateway’s own page', fail(504, 'invalid_json', 'Unexpected token <'), /may or may not have been saved.*If it was saved, its receipt no\. is KTP\d+\./],
    ['a gateway’s own JSON', Object.assign(new Error('Endpoint request timed out'), { status: 504, body: { message: 'Endpoint request timed out' } }), /may or may not have been saved/],
    ['no answer', fail(0, 'network', 'Network error'), /may or may not have been saved.*Completed tab before you try again\. No receipt was emailed\. If it was saved, its receipt no\. is KTP\d+\./],
  ])('%s: nothing emailed, both lists read again, and a later try keeps the receipt number', async (_, error, words) => {
    refuse(error);
    const u = await open(user());
    await openReceipt(u);
    calls.length = 0;
    await u.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent(words);
    gone();
    await waitFor(twoLists);
    expect(mails()).toEqual([]);
    await openReceipt(u);
    await u.click(send());
    await waitFor(() => expect(marks()).toHaveLength(2));
    expect(marks()[1].receipt_no).toBe(marks()[0].receipt_no);
    expect(mails()).toEqual([]);
  });

  test('PAYOUT_CHANGED: nothing emailed, back to the dialog with the new sessions', async () => {
    mark = async () => {
      db.pending.p1 = ['Gauri', GAURI.slice(1)];
      throw fail(409, 'PAYOUT_CHANGED', 'These sessions have changed.');
    };
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent('These sessions have changed. No receipt was emailed.');
    await waitFor(() => expect(screen.getByText(/Are you sure/).parentElement).toHaveTextContent('₹1,200'));
    expect(mails()).toEqual([]);
  });

  test('the old API answers without the count and the amount before TDS: the receipt still goes out', async () => {
    const pay = mark;
    mark = async (body) => {
      const { data } = await pay(body);
      return { success: true, message: 'Payout marked as paid successfully', data: { id: 'payout-1', psychologist_id: body.psychologist_id, total_commission: 1200, tds_amount: data.tds_amount, tds_percentage: 10, net_payout: data.net_payout, status: 'paid', notes: `Marked as paid for December 2026 · receipt ${body.receipt_no} sent` } };
    };
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    await waitFor(gone);
    expect(mails().map((m) => m.receiptNo)).toEqual([marks()[0].receipt_no]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('marked, but the email fails: the dialog stays and the button sends only the receipt', async () => {
    financeApi.sendReceiptEmail.mockRejectedValueOnce(fail(500, 'INTERNAL_ERROR', 'mail server down'));
    const u = await open(user());
    await openReceipt(u);
    calls.length = 0;
    await u.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent('The payout is marked as paid, but the receipt was not sent: mail server down.');
    await waitFor(twoLists);
    expect(screen.queryByRole('button', { name: /mark as paid/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Send receipt' }));
    await waitFor(gone);
    expect(marks()).toHaveLength(1);
    expect(mails().map((m) => m.receiptNo)).toEqual([marks()[0].receipt_no, marks()[0].receipt_no]);
  });

  test.each([
    ['no answer', () => Promise.reject(fail(0, 'timeout', 'Request timeout'))],
    ['a gateway’s own page', () => Promise.reject(fail(504, 'invalid_json', 'Unexpected token <'))],
    ['an answer that cannot be read', () => Promise.reject(fail(200, 'invalid_json', 'Invalid response format from server'))],
    ['an empty answer', () => Promise.resolve(null)],
  ])('%s to the email: not known whether it went out, there and after closing', async (_, reply) => {
    financeApi.sendReceiptEmail.mockImplementationOnce(reply);
    jest.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The payout is marked as paid. It is not known whether the receipt went out. Check with the therapist before you send it again.');
    expect(alert).not.toHaveTextContent(/not sent/);
    expect(screen.getByRole('dialog')).not.toHaveTextContent('still to be sent');
    expect(Element.prototype.scrollIntoView.mock.contexts).toEqual([alert]); // it is below the fold on a phone
    await u.click(screen.getAllByRole('button', { name: 'Close' }).at(-1));
    await waitFor(gone);
    expect(screen.getByRole('alert')).toHaveTextContent(`It is not known whether its receipt, no. ${marks()[0].receipt_no}, went out.`);
    expect(screen.getByRole('alert')).not.toHaveTextContent(/not sent/);
  });

  test('after a try that may have gone out, a refused one does not say that nothing was sent', async () => {
    financeApi.sendReceiptEmail.mockRejectedValueOnce(fail(0, 'timeout', 'x')).mockRejectedValueOnce(fail(500, 'INTERNAL_ERROR', 'mail server down'));
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    await u.click(await screen.findByRole('button', { name: 'Send receipt' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('An earlier try may have gone out'));
  });

  test('a double tap on sending the receipt again sends it once', async () => {
    financeApi.sendReceiptEmail.mockRejectedValueOnce(fail(500, 'INTERNAL_ERROR', 'mail server down'));
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    const again = await screen.findByRole('button', { name: 'Send receipt' });
    again.click();
    again.click();
    await waitFor(gone);
    expect(mails()).toHaveLength(2); // the refused one and this one
  });

  test('a receipt that is not the dialog’s amount cannot mark or send', async () => {
    const onMark = jest.fn();
    render(<PayoutReceiptPreview payout={person('p1', 'Gauri')} sessions={GAURI.slice(0, 3)} payoutAmount={1799.99} receiptNo="KTP0001" onMark={onMark} onBack={jest.fn()} onClose={jest.fn()} onSent={jest.fn()} onUnsent={jest.fn()} />);
    expect(await screen.findByText(/subtotal \(₹1,800\.00\) doesn’t match|subtotal \(₹1,800\.00\) doesn't match/)).toHaveTextContent('Go back to mark the payout as paid without it.');
    expect(send()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();
    expect(onMark).not.toHaveBeenCalled();
  });

  test('the preview shows the paise that the PDF prints', async () => {
    render(<PayoutReceiptPreview payout={person('p1', 'Gauri')} sessions={[{ ...GAURI[0], doctor_wallet: 1234.55 }]} payoutAmount={1234.55} receiptNo="KTP0001" onMark={jest.fn()} onBack={jest.fn()} onClose={jest.fn()} onSent={jest.fn()} onUnsent={jest.fn()} />);
    expect(await screen.findByRole('row', { name: /Amount paid to therapist/ })).toHaveTextContent('₹1,111.09');
    expect(screen.getByRole('row', { name: /Less TDS/ })).toHaveTextContent('₹123.46');
    await waitFor(() => expect(send()).toBeEnabled());
  });

  test('marked, the email fails and the dialog is closed: the page says where the receipt can still be sent', async () => {
    financeApi.sendReceiptEmail.mockRejectedValue(fail(500, 'INTERNAL_ERROR', 'mail server down'));
    const u = await open(user());
    await openReceipt(u);
    await u.click(send());
    await screen.findByRole('button', { name: 'Send receipt' });
    await u.click(screen.getAllByRole('button', { name: 'Close' }).at(-1));
    await waitFor(gone);
    expect(screen.queryByText(/Are you sure/)).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/marked as paid, but its receipt was not sent.*Finance → Receipts/);
    expect(screen.getByRole('alert')).toHaveTextContent(marks()[0].receipt_no);
  });

  test.each([
    ['the amount', { net_payout: 1619.99 }, /On the receipt: 3 sessions, ₹1,800\.00 before TDS, TDS ₹180\.00, paid ₹1,620\.00\. Saved: .*paid ₹1,619\.99/],
    ['the count', { session_count: 2 }, /On the receipt: 3 sessions.*Saved: 2 sessions/],
    ['missing TDS', { tds_amount: undefined }, /Saved: 3 sessions, ₹1,800\.00 before TDS, TDS not given, paid ₹1,620\.00/],
    ['a missing amount paid', { net_payout: undefined }, /Saved: .*paid not given/],
    // The old API leaves out what someone else settled meanwhile, and says so only in the amounts.
    ['the old API’s two amounts', { session_count: undefined, total_doctor_wallet: undefined, tds_amount: 120, net_payout: 1080 }, /Saved: TDS ₹120\.00, paid ₹1,080\.00\..*Finance → Receipts with receipt no\. KTP/],
  ])('the saved figures differ in %s: marked, not emailed, both sets shown, both lists read again', async (_, over, words) => {
    const pay = mark;
    mark = async (body) => { const res = await pay(body); return { ...res, data: { ...res.data, ...over } }; };
    const u = await open(user());
    await openReceipt(u);
    calls.length = 0;
    await u.click(send());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/is marked as paid; do not mark it again\. The receipt was not sent, because its amounts differ/);
    expect(alert).toHaveTextContent(words);
    gone();
    await waitFor(twoLists);
    expect(mails()).toEqual([]);
    expect(marks()).toHaveLength(1);
    expect(screen.queryByText('Gauri Test')).not.toBeInTheDocument();
  });
});

describe('a package sold below the therapist’s rate', () => {
  // Three sessions for ₹2,000, ₹2,700 for the therapist: koott-b's own split, paise and all.
  const loss = [[666.67, -233.33], [666.67, -233.33], [666.66, -233.34]].map(([session_amount, company_commission], i) => ({
    ...session(`l${i + 1}`, 'completed', 'pending'), session_type: 'package', session_amount, doctor_wallet: 900, company_commission,
  }));
  const profit = { ...session('ok1', 'completed', 'pending'), session_amount: 1000, doctor_wallet: 600, company_commission: 400 };
  const show = async (rows, share) => {
    db.pending = { p1: ['Gauri', rows] };
    const lists = financeApi.getPendingPayouts.getMockImplementation();
    financeApi.getPendingPayouts.mockImplementation(async (q) => {
      const res = await lists(q);
      return { ...res, data: { payouts: res.data.payouts.map((p) => ({ ...p, total_company_commission: share, profile_company_earnings: share })) } };
    });
    const u = await open(user());
    await menu(u, 'Gauri Test', /View Details/);
    await screen.findByRole('row', { name: /Client l1/ });
    return u;
  };
  const row = (id) => screen.getByRole('row', { name: new RegExp(`Client ${id}`) });
  const totals = () => screen.getByRole('row', { name: /Totals shown/ });
  const edit = (u, id) => u.click(within(row(id)).getByRole('button', { name: /Edit/ }));
  const save = (u, id) => u.click(within(row(id)).getByRole('button', { name: /Save/ }));
  const put = async (u, i, value) => { const box = within(row('l1')).getAllByRole('spinbutton')[i]; await u.clear(box); if (value) await u.type(box, value); };
  beforeEach(() => {
    jest.spyOn(financeApi, 'updateSessionCommission').mockResolvedValue({ success: true, data: {} });
    jest.spyOn(financeApi, 'updateSession').mockResolvedValue({ success: true });
  });

  test('the loss is shown per session, in the total and for the therapist', async () => {
    await show(loss, -700);
    expect(row('l1')).toHaveTextContent('₹-233.33');
    expect(row('l3')).toHaveTextContent('₹-233.34');
    expect(totals()).toHaveTextContent('₹2,000.00₹2,700.00₹-700.00');
    expect(screen.getByText('Company Earnings', { selector: 'label' }).parentElement).toHaveTextContent('₹-700');
  });

  test('the Completed list shows a therapist’s loss', async () => {
    const lists = financeApi.getDoctorPayouts.getMockImplementation();
    financeApi.getDoctorPayouts.mockImplementation(async (q) => ({ success: true, data: { payouts: (await lists(q)).data.payouts.map((p) => ({ ...p, total_company_commission: -700 })) } }));
    const u = await open(user());
    await u.click(tab('Completed payouts'));
    expect((await screen.findByText('Indu Test')).closest('tr')).toHaveTextContent('₹-700');
  });

  test('profit and loss together: the total takes the loss off', async () => {
    await show([...loss, profit], -300);
    expect(totals()).toHaveTextContent('₹3,000.00₹3,300.00₹-300.00');
  });

  test('changing only the status leaves the share as it came', async () => {
    financeApi.updateSession.mockResolvedValue({ success: true, data: { price_back: { restored: false, code: 'NO_RECORD', message: 'The price stays ₹0: made up.' } } });
    const u = await show(loss, -700);
    await edit(u, 'l3');
    await u.selectOptions(within(row('l3')).getAllByRole('combobox').find((s) => [...s.options].some((o) => o.value === 'no_show')), 'no_show');
    await save(u, 'l3');
    await waitFor(() => expect(financeApi.updateSession).toHaveBeenCalledWith('l3', { status: 'no_show', status_was: 'completed' }));
    expect(financeApi.updateSessionCommission).not.toHaveBeenCalled();
    await waitFor(() => expect(mockInfo.mock.calls).toEqual([['The price stays ₹0: made up.', { duration: Infinity }]])); // what koott-b says about the price
  });

  test('typing the therapist’s amount gives a share to the paisa', async () => {
    const u = await show(loss, -700);
    await edit(u, 'l1');
    await put(u, 1, '900.1');
    await save(u, 'l1');
    await waitFor(() => expect(financeApi.updateSessionCommission).toHaveBeenCalled());
    expect(financeApi.updateSessionCommission.mock.calls).toEqual([['l1', { commission_amount: -233.43, session_amount: 666.67, doctor_wallet: 900.1 }]]);
  });

  test('koott-b refuses the share: its message, and the typed amounts stay', async () => {
    financeApi.updateSessionCommission.mockRejectedValue(fail(400, 'BAD_REQUEST', 'Made-up: that share is too large.'));
    const u = await show(loss, -700);
    await edit(u, 'l1');
    await put(u, 2, '600');
    await save(u, 'l1');
    await waitFor(() => expect(window.alert).toHaveBeenLastCalledWith('Made-up: that share is too large.'));
    expect(within(row('l1')).getAllByRole('spinbutton')[2]).toHaveValue(600);
  });

  test('a share equal to the session’s amount is saved; one paisa more, or an emptied box, sends nothing', async () => {
    const u = await show(loss, -700);
    await edit(u, 'l1');
    await put(u, 2, '666.68');
    await save(u, 'l1');
    expect(window.alert).toHaveBeenLastCalledWith('Commission cannot exceed session amount (₹666.67)');
    await put(u, 2, '');
    await save(u, 'l1');
    expect(window.alert).toHaveBeenLastCalledWith('Enter valid amount values before saving');
    expect(financeApi.updateSessionCommission).not.toHaveBeenCalled();
    await put(u, 2, '666.67');
    await save(u, 'l1');
    await waitFor(() => expect(financeApi.updateSessionCommission.mock.calls).toEqual([['l1', { commission_amount: 666.67, session_amount: 666.67, doctor_wallet: 0 }]]));
  });
});

describe('a row of a ₹4,500 package', () => {
  const openRow = async ([session_amount, doctor_wallet, company_commission], status = 'completed', payout_status = 'pending') => {
    db.pending = { p1: ['Gauri', [{ ...session('p1a', status, payout_status), session_type: 'package', package_session_number: 1, session_count: 3, session_amount, doctor_wallet, company_commission }]] };
    jest.spyOn(financeApi, 'updateSession').mockResolvedValue({ success: true });
    jest.spyOn(financeApi, 'updateSessionCommission').mockResolvedValue({ success: true, data: {} });
    const u = await open(user());
    await menu(u, 'Gauri Test', /View Details/);
    const row = () => screen.findByRole('row', { name: /Client p1a/ });
    return async (...values) => {
      await u.click(within(await row()).getByRole('button', { name: /Edit/ }));
      const has = (s, v) => [...s.options].some((o) => o.value === v);
      for (const value of values) await u.selectOptions(within(await row()).getAllByRole('combobox').find((s) => has(s, value) && (value !== 'pending' || has(s, 'paid'))), value); // a status can be 'pending' too
      await u.click(within(await row()).getByRole('button', { name: /Save/ }));
    };
  };

  test.each([
    ['the first session with the whole price', [4500, 900, 1800]],
    ['a follow-up at ₹0', [0, 900, 0]],
    ['a row with its own part', [1500, 900, 600]],
  ])('%s: a changed status sends no amount', async (_, amounts) => {
    const pick = await openRow(amounts);
    await pick('no_show');
    await waitFor(() => expect(financeApi.updateSession.mock.calls).toEqual([['p1a', { status: 'no_show', status_was: 'completed' }]]));
    expect(financeApi.updateSessionCommission).not.toHaveBeenCalled();
  });

  test('setting it to Paid sends the amounts as shown', async () => {
    const pick = await openRow([1500, 900, 600]);
    await pick('paid');
    await waitFor(() => expect(financeApi.updateSessionCommission.mock.calls).toEqual([['p1a', { commission_amount: 600, session_amount: 1500, payout_status: 'paid' }]]));
    expect(financeApi.updateSession).not.toHaveBeenCalled();
  });

  test.each([
    ['cancelled', [1000, 0, 0], 'paid', 'This session is cancelled, so nothing is paid for it. Change its status first.'],
    ['refunded', [1000, 0, 0], 'first', 'This session is refunded, so nothing is paid for it. Change its status first.'],
    ['completed', [4500, 900, 1800], 'paid', 'The amounts of this session don’t add up, so they can’t be changed here.'],
  ])('a %s row %j set to %s: refused before anything is sent, and it stays open', async (status, amounts, value, words) => {
    const pick = await openRow(amounts, status);
    await pick(value);
    expect(window.alert).toHaveBeenLastCalledWith(words);
    expect(financeApi.updateSessionCommission).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Save/ })).toBeVisible();
  });

  test('a paid, cancelled row goes back to pending with its amounts as shown', async () => {
    const pick = await openRow([1000, 0, 0], 'cancelled', 'paid');
    await pick('pending');
    await waitFor(() => expect(financeApi.updateSessionCommission.mock.calls).toEqual([['p1a', { commission_amount: 0, session_amount: 1000, payout_status: 'pending' }]]));
  });

  test.each(['AMOUNTS_DO_NOT_MATCH', 'SESSION_NOT_PAID'])('koott-b refuses with %s: its words, and the row stays open', async (code) => {
    const pick = await openRow([1500, 900, 600]);
    financeApi.updateSessionCommission.mockRejectedValue(fail(400, code, 'Made-up words.'));
    await pick('paid');
    await waitFor(() => expect(window.alert).toHaveBeenLastCalledWith('Made-up words.'));
    expect(screen.getByRole('button', { name: /Save/ })).toBeVisible();
  });

  test('the amounts are saved and the status is refused: both are said, and the rows are read again', async () => {
    const pick = await openRow([1500, 900, 600]);
    financeApi.updateSession.mockRejectedValue(fail(400, 'BAD_REQUEST', 'Made-up words.'));
    calls.length = 0;
    await pick('no_show', 'paid');
    await waitFor(() => expect(window.alert).toHaveBeenLastCalledWith('The amounts are saved, but not the status. Made-up words.'));
    // The row still showed the amounts from before the save.
    await waitFor(() => expect(calls.some(([, q]) => q.psychologistId === 'p1')).toBe(true));
  });

  test('the status is another by now: koott-b’s words, and the sessions are read again when asked', async () => {
    const pick = await openRow([1500, 900, 600]);
    financeApi.updateSession.mockRejectedValue(fail(409, 'SESSION_CHANGED', 'Made-up: changed meanwhile.'));
    jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    calls.length = 0;
    await pick('no_show');
    await waitFor(() => expect(window.confirm).toHaveBeenCalledWith('Made-up: changed meanwhile.\n\nReload this session now?'));
    expect(calls).toEqual([]);
    const u = user();
    await u.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(calls.some(([, q]) => q.psychologistId === 'p1')).toBe(true));
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
  });
});

describe('Mark as paid without a receipt', () => {
  const pay = async (answer) => {
    mark = async () => ({ success: true, data: answer });
    const u = await open(user());
    await menu(u, 'Gauri Test', /Mark as Paid/);
    await waitFor(() => expect(dialogPay()).toBeEnabled());
    await u.click(dialogPay());
    return screen.findByRole('alert');
  };

  test('other figures were saved: both sets, in a notice that stays', async () => {
    const notice = await pay({ session_count: 2, total_doctor_wallet: 1200, tds_amount: 120, net_payout: 1080 });
    expect(notice).toHaveTextContent('In the dialog: 3 sessions, ₹1,800.00 before TDS, TDS ₹180.00, paid ₹1,620.00. Saved: 2 sessions, ₹1,200.00 before TDS, TDS ₹120.00, paid ₹1,080.00.');
    expect(document.body).not.toHaveTextContent('Marked as paid: ₹1,800');
    await new Promise((r) => { setTimeout(r, 2000); }); // longer than a passing message stays
    expect(notice).toBeInTheDocument();
  });

  const answered = async (answer) => {
    mark = async () => ({ success: true, data: answer });
    const u = await open(user());
    await menu(u, 'Gauri Test', /Mark as Paid/);
    await waitFor(() => expect(dialogPay()).toBeEnabled());
    await u.click(dialogPay());
  };

  test('no count in the answer (the old API), TDS and the amount paid as shown: the usual message without a count', async () => {
    await answered({ tds_amount: 180, net_payout: 1620 });
    expect(await screen.findByText('Marked as paid: ₹1,800')).toBeInTheDocument();
    expect(screen.queryByText(/differs from the dialog/)).not.toBeInTheDocument();
  });

  test('neither TDS nor the amount paid in the answer: nothing is given as settled', async () => {
    await answered({});
    expect(await screen.findByText(/Saved: TDS not given, paid not given/)).toBeInTheDocument();
  });
});

describe('answers that come late', () => {
  const later = () => { let done; const wait = new Promise((r) => { done = r; }); return { wait, done }; };

  test('the last range’s list never replaces the new one’s', async () => {
    const u = await open(user());
    const slow = later();
    financeApi.getPendingPayouts.mockImplementationOnce(() => slow.wait);
    await u.click(screen.getByRole('button', { name: 'Quarter' }));
    await waitFor(() => expect(financeApi.getPendingPayouts).toHaveBeenCalledTimes(2));
    await u.click(screen.getByRole('button', { name: 'Quarter' }));
    expect(await screen.findByText('Hema Test')).toBeVisible();
    slow.done(ok([pendingRow('old', 'Outdated', [session('o1', 'completed', 'pending')], false)]));
    await new Promise((r) => { setTimeout(r, 20); });
    expect(screen.queryByText('Outdated Test')).not.toBeInTheDocument();
    expect(screen.getByText('Hema Test')).toBeVisible();
  });

  test('the first therapist’s sessions never fill the dialog of the second', async () => {
    const u = await open(user());
    const slow = later();
    financeApi.getPendingPayouts.mockImplementationOnce(() => slow.wait);
    await menu(u, 'Gauri Test', /Mark as Paid/);
    await u.click(screen.getByRole('button', { name: 'Cancel' }));
    await menu(u, 'Hema Test', /Mark as Paid/);
    await waitFor(() => expect(dialogPay()).toBeEnabled());
    slow.done(ok([pendingRow('p1', 'Gauri', GAURI, true)]));
    await new Promise((r) => { setTimeout(r, 20); });
    await u.click(dialogPay());
    await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalled());
    expect(financeApi.markPayoutAsPaid.mock.calls[0][0]).toMatchObject({ psychologist_id: 'p2', sessionIds: ['h1'] });
  });
});

test('every payout read is a fresh one, never an answer asked for before a payout was saved', async () => {
  const u = await open(user());
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  await u.click(dialogPay());
  await waitFor(() => expect(tab('Completed payouts')).toHaveTextContent('2'));
  [financeApi.getPendingPayouts, financeApi.getDoctorPayouts].forEach((read) => read.mock.calls.forEach(([, options]) => expect(options).toEqual({ fresh: true })));
});

test('the open dialog keeps its own dates when the range behind it changes', async () => {
  const u = await open(user());
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  const { dateFrom } = calls.find(([, q]) => q.psychologistId)[1];
  await u.click(screen.getByText('Quarter'));
  await waitFor(() => expect(calls.some(([, q]) => q.dateFrom === '2026-09-01')).toBe(true));
  await u.click(dialogPay());
  await waitFor(() => expect(financeApi.markPayoutAsPaid).toHaveBeenCalled());
  expect(financeApi.markPayoutAsPaid.mock.calls[0][0].dateFrom).toBe(dateFrom);
  expect(dateFrom).not.toBe('2026-09-01');
  // The lists are read again for the range on screen, not for the dialog's.
  await waitFor(() => expect(listCalls().at(-1)[1].dateFrom).toBe('2026-09-01'));
});

test('the range changed while a payout is being saved: the lists read afterwards are for the new one', async () => {
  const pay = mark;
  let release;
  mark = async (body) => { await new Promise((r) => { release = r; }); return pay(body); };
  const u = await open(user());
  await menu(u, 'Gauri Test', /Mark as Paid/);
  await waitFor(() => expect(dialogPay()).toBeEnabled());
  await u.click(dialogPay());
  await u.click(screen.getByText('Quarter'));
  await waitFor(() => expect(listCalls().at(-1)[1].dateFrom).toBe('2026-09-01'));
  const before = listCalls().length;
  release();
  await waitFor(() => expect(listCalls().length).toBe(before + 2));
  expect(listCalls().slice(before).map(([, q]) => q.dateFrom)).toEqual(['2026-09-01', '2026-09-01']);
});

test('why a couple’s session pays one person’s rate stands under its type', async () => {
  const REASON = 'Couple, paid at the one-person rate, as in the old system.';
  db.pending.p1 = ['Gauri', [{ ...session('s1', 'completed', 'pending'), session_type_label: 'Couple', is_couple: true, rate_reason: REASON }, session('s2', 'completed', 'pending')]];
  const u = await open(user());
  await menu(u, 'Gauri Test', /View Details/);
  expect((await screen.findByText(REASON)).closest('td')).toHaveTextContent(`Couple${REASON}`);
  expect(within(screen.getByText('Client s2').closest('tr')).queryByText(/one-person rate/)).toBeNull();
});
