/** @jest-environment jsdom */
// Story 5.8: a session waits for its payout while no rate is entered. koott-b then sends null for both
// shares: every finance page shows a dash and says why, adds only what is known, and never shows ₹0
// or NaN. An older koott-b sends none of the new fields, and every page looks as it did.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const mockApi = {};
const mockOther = {};
const mockProxy = (store) => new Proxy({}, { get: (_t, name) => (...a) => (store[name] ? store[name](...a) : Promise.resolve({ success: true, data: {} })) });
const mockStable = { showError: jest.fn(), showSuccess: jest.fn() };
const mockAuth = { user: { id: 'u' }, isAuthenticated: () => true, hasRole: () => true, isLoading: false };
const mockRouter = { push: jest.fn(), back: jest.fn() };
const mockSearch = new URLSearchParams();
jest.mock('../../../lib/api/staff', () => ({
  financeApi: mockProxy(mockApi),
  peopleApi: mockProxy(mockOther),
  psychologistApi: mockProxy(mockOther),
  adminApi: mockProxy(mockOther),
  sessionsApi: mockProxy(mockOther),
  cachedRequest: (_key, fn) => Promise.resolve().then(fn),
}));
jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => mockStable }));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, useParams: () => ({ psychologistId: 'p1' }), useSearchParams: () => mockSearch, usePathname: () => '/finance' }));
jest.mock('../../../components/board/base/toast/toast', () => ({ ...jest.requireActual('../../../components/board/base/toast/toast'), toast: { success: jest.fn() } }));
jest.mock('next/dynamic', () => () => () => null);
const mockExported = {};
jest.mock('../../../lib/financeExcelExport', () => ({ exportFinanceSessionsToExcel: async () => {}, exportFinanceRowsToExcel: async (input) => { mockExported.input = input; } }));
jest.mock('../../../components/staff/AdminEditSessionModal', () => ({ __esModule: true, default: () => null }));

beforeAll(() => {
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  global.CSS = global.CSS || { escape: (s) => s };
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
beforeEach(() => {
  Object.keys(mockApi).forEach((k) => delete mockApi[k]);
  Object.keys(mockOther).forEach((k) => delete mockOther[k]);
  jest.clearAllMocks();
});

const ok = (data) => Promise.resolve({ success: true, data });
const page = (path) => require(`../${path}`).default;

const person = { id: 'p1', first_name: 'Gauri', last_name: 'Noshow' };
const LABEL = 'Waits: no rate entered';
const NO_RATE = 'No rate is entered for this session, so its payout waits. Enter the rate, or type the therapist\'s amount. Nothing was saved.';
const WAITS = { payout_status: 'not_due', waits_for_rate: true, wait_reason: 'no rate entered' };
const text = () => document.body.textContent;
/** Nothing on the page reads like an unknown share that became a number. */
const noFalseFigure = () => expect(text()).not.toMatch(/NaN|undefined|null|₹0(?![\d,])/);
const card = (label) => screen.getByText(label).parentElement.textContent;

test('the dashboard: the price that is not divided yet is a figure of its own; an older koott-b shows none', async () => {
  const show = async (summary) => {
    mockApi.getDashboard = jest.fn(() => ok({ summary, recent_sessions: [], top_doctors: [], charts: {} }));
    const Page = page('page');
    const view = render(<Page />);
    await screen.findByText('Net profit');
    await waitFor(() => expect(text()).toContain('₹9,000'));
    return view;
  };
  const view = await show({ total_revenue: 9000, net_profit: 1000, waiting_sessions: 2, not_split_amount: 3500 });
  expect(card('Not yet divided')).toContain('₹3,500');
  expect(card('Not yet divided')).toContain('2 sessions wait · not in net profit');
  view.unmount();
  const stored = await show({ total_revenue: 9000, net_profit: 1000, waiting_sessions: 1, not_split_amount: null });
  expect(card('Not yet divided')).toContain('—');
  expect(card('Not yet divided')).toContain('1 session waits');
  stored.unmount();
  const later = await show({ total_revenue: 9000, net_profit: 1000, waiting_sessions: 0, not_split_amount: 2000 });
  expect(card('Not yet divided')).toContain('₹2,000not in net profit'); // only sessions still to come
  later.unmount();
  await show({ total_revenue: 9000, net_profit: 1000 });
  expect(screen.queryByText('Not yet divided')).toBeNull();
}, 20000);

test('profit and loss: what is set aside is a part of the therapist fees, and changes no sum', async () => {
  const report = (expenses) => ({
    from: '2026-12-01', to: '2026-12-31', gross_profit: 700, net_profit: 700, capitalized_expenses: 0,
    income: { session_fees: 5000, refunds: 0, revenue_from_operations: 5000, other_income_total: 0, other_income: [], total: 5000 },
    expenses: { therapist_fees: 4300, operating: [], depreciation: 0, depreciation_by_category: [], loss_on_disposal: 0, total: 4300, ...expenses },
  });
  const Page = page('profit-loss/page');
  mockApi.getProfitLoss = jest.fn(() => ok(report({ therapist_fees_waiting: { sessions: 2, amount: 1900 } })));
  const view = render(<Page />);
  const row = (await screen.findByText('Of this, set aside until the rate is entered')).closest('tr');
  expect(row.textContent).toContain('1,900');
  expect(screen.getByText('Therapist fees (direct cost)').closest('tr').textContent).toContain('4,300');
  expect(text()).not.toContain('6,200'); // not added on top
  view.unmount();
  mockApi.getProfitLoss = jest.fn(() => ok(report({ therapist_fees_waiting: { sessions: 0, amount: 800 } })));
  const later = render(<Page />);
  expect((await screen.findByText('Of this, set aside until the rate is entered')).closest('tr').textContent).toContain('800');
  later.unmount();
  mockApi.getProfitLoss = jest.fn(() => ok(report({})));
  render(<Page />);
  await screen.findByText('Therapist fees (direct cost)');
  expect(text()).not.toContain('set aside');
});

describe('one therapist’s page', () => {
  const base = { session_date: '2026-12-08', status: 'completed', session_type: 'individual' };
  const known = { ...base, session_id: 'k1', client_name: 'Client k1', session_amount: 1000, doctor_amount: 600, company_amount: 400, payout_status: 'pending' };
  const waiting = { ...base, session_id: 'w1', client_name: 'Client w1', session_amount: 2000, doctor_amount: null, company_amount: null, ...WAITS };
  const open = async (sessions, summary) => {
    mockApi.getDoctorFinanceProfile = jest.fn(() => ok({ doctor: { name: 'Gauri Noshow' }, summary, sessions }));
    mockApi.updateSessionCommission = jest.fn(() => ok({}));
    const Page = page('doctors/[psychologistId]/page');
    render(<Page />);
    await screen.findByText('Totals shown');
  };
  const rowOf = (id) => screen.getByText(`Client ${id}`).closest('tr');
  const inRow = (id, label) => rowOf(id).querySelector(`[aria-label="${label}"]`);
  const total = () => screen.getByText('Totals shown').closest('tr').textContent;
  const save = (id) => act(async () => { fireEvent.click(inRow(id, 'Save')); });

  test('dashes and the reason in its row; the foot adds what is known; the card says the rest', async () => {
    await open([known, waiting], { gross_revenue: 3000, doctor_earnings: 600, company_earnings: 400, waiting_sessions: 1, not_split_amount: 2000 });
    expect(rowOf('w1').textContent).toContain('₹2,000.00——');
    expect(rowOf('w1').textContent).toContain(LABEL);
    expect(rowOf('k1').textContent).not.toContain(LABEL);
    expect(total()).toContain('₹3,000.00₹600.00₹400.00');
    expect(card('Not yet divided')).toContain('₹2,000.00');
    expect(text()).toContain('Therapist + Company + Not yet divided always reconciles');
  });

  test('only waiting rows: every unknown sum is a dash, on the cards, in the foot and in the Excel sheet', async () => {
    await open([waiting], { gross_revenue: 2000, doctor_earnings: 0, company_earnings: 0, payout_paid: 0, payout_pending: 0, payout_not_due: 0, waiting_sessions: 1, not_split_amount: 2000 });
    expect(total()).toContain('₹2,000.00——');
    ['Therapist earnings', 'Company earnings', 'Payout pending'].forEach((l) => expect(card(l)).toContain('—'));
    expect(card('Payout paid')).toContain('₹0.00'); // nothing was paid
    expect(card('Not yet due')).toContain('₹0.00'); // nothing is still to come
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Excel/ })); });
    expect(mockExported.input.summary).toMatchObject({ doctor_earnings: '—', company_earnings: '—', payout_pending: '—', payout_not_due: 0 });
  });

  test('only a session still to come has no rate: the amount is there, and the sentence is true', async () => {
    await open([{ ...waiting, status: 'booked', waits_for_rate: false }], { gross_revenue: 2000, doctor_earnings: 0, company_earnings: 0, payout_pending: 0, payout_not_due: 0, waiting_sessions: 0, not_split_amount: 2000 });
    expect(card('Not yet divided')).toContain('₹2,000.00No rate entered');
    expect(card('Not yet due')).toContain('—');
    expect(card('Payout pending')).toContain('₹0.00');
    expect(text()).toContain('Therapist + Company + Not yet divided always reconciles');
  });

  test('the waiting session of the package lies outside the dates: Koott’s part is not ₹0', async () => {
    await open([{ ...known, session_amount: 600, company_amount: 0 }], { gross_revenue: 3000, doctor_earnings: 600, company_earnings: 0, waiting_sessions: 0, not_split_amount: 2400 });
    expect(card('Company earnings')).toContain('—');
  });

  test('the CSV: dashes and both words', async () => {
    let csv;
    const RealBlob = global.Blob;
    global.Blob = class { constructor(parts) { csv = parts.join(''); } };
    global.URL.createObjectURL = jest.fn(() => 'blob:x');
    global.URL.revokeObjectURL = jest.fn();
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      await open([waiting], { waiting_sessions: 1, not_split_amount: 2000 });
      fireEvent.click(screen.getByRole('button', { name: 'CSV' }));
      expect(csv).toContain('"2000","—","—"');
      expect(csv).toContain('"not_due · Waits: no rate entered"');
    } finally {
      global.Blob = RealBlob;
      click.mockRestore();
    }
  });

  test('a typed split and a new status go together', async () => {
    mockApi.updateSession = jest.fn(() => ok({}));
    await open([waiting], { waiting_sessions: 1, not_split_amount: 2000 });
    fireEvent.click(inRow('w1', 'Edit finance values'));
    fireEvent.change(inRow('w1', 'Company amount'), { target: { value: '800' } });
    fireEvent.change(inRow('w1', 'Status'), { target: { value: 'no_show' } });
    await save('w1');
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('w1', { commission_amount: 800, session_amount: 2000, doctor_wallet: 1200 });
    expect(mockApi.updateSession).toHaveBeenCalledWith('w1', { status: 'no_show', status_was: 'completed' });
  });

  test('an older koott-b: no card, no label, the old sentence', async () => {
    await open([known], { gross_revenue: 1000, doctor_earnings: 600, company_earnings: 400 });
    expect(screen.queryByText('Not yet divided')).toBeNull();
    expect(text()).not.toContain('Waits');
    expect(text()).toContain('Therapist + Company always reconciles');
  });

  test('editing: the boxes are empty, not 0; one typed share fills the other and both are sent', async () => {
    await open([known, waiting], { waiting_sessions: 1, not_split_amount: 2000 });
    fireEvent.click(inRow('w1', 'Edit finance values'));
    expect([inRow('w1', 'Therapist amount').value, inRow('w1', 'Company amount').value]).toEqual(['', '']);
    fireEvent.change(inRow('w1', 'Therapist amount'), { target: { value: '1200' } });
    expect(inRow('w1', 'Company amount').value).toBe('800');
    await save('w1');
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('w1', { commission_amount: 800, session_amount: 2000, doctor_wallet: 1200 });
  });

  test('the Excel sheet gets the same totals and the words', async () => {
    await open([known, waiting], { doctor_earnings: 600, company_earnings: 400, waiting_sessions: 1, not_split_amount: 2000 });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Excel/ })); });
    expect(mockExported.input.totals).toEqual({ amount: 3000, doctor: 600, company: 400 });
    expect(mockExported.input.summary).toMatchObject({ waiting: 'No rate entered · 1 session waits', not_yet_divided: 2000, doctor_earnings: 600, company_earnings: 400 });
  });
});

describe('session details', () => {
  const open = async (split) => {
    const session = { id: 'aaaa1111', status: 'completed', session_type: 'individual', price: 2000, scheduled_date: '2026-12-08', scheduled_time: '10:00:00', client: person, psychologist: person, ...split };
    mockApi.getSessions = jest.fn(() => ok({ sessions: [session], pagination: { page: 1, total: 1, totalPages: 1 } }));
    mockApi.getSessionDetails = jest.fn(() => ok({ session }));
    mockApi.updateSessionCommission = jest.fn((_id, { commission_amount: share }) => ok({ session_amount: 2000, commission_amount: share, doctor_wallet: 2000 - share }));
    const Page = page('sessions/page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /View/ }));
    await screen.findByText('Commission Split');
  };
  const cells = () => ['Session Amount', 'Company Commission', 'Therapist wallet', 'Payout Status'].map((l) => screen.getByText(l).nextSibling.textContent);

  test('dashes and the reason; the typed split is saved and the reason goes', async () => {
    await open({ commission_split: { session_amount: 2000, company_commission: null, doctor_wallet: null, source: 'calculated', ...WAITS } });
    expect(cells()).toEqual(['₹2,000', '—', '—', LABEL]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    expect(screen.getByRole('spinbutton').value).toBe('');
    expect(cells()[2]).toContain('—');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    expect(mockStable.showError).toHaveBeenCalledWith('Enter a valid commission amount');
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '800' } });
    expect(cells()[2]).toContain('₹1,200');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('aaaa1111', { commission_amount: 800, session_amount: 2000, doctor_wallet: 1200 });
    expect(cells().slice(0, 3)).toEqual(['₹2,000', '₹800', '₹1,200']);
    expect(text()).not.toContain(LABEL);
  });
});

describe('payouts', () => {
  const s = (id, more) => ({ session_id: id, session_date: '2026-12-08', client_name: `Client ${id}`, status: 'completed', session_type: 'individual', session_amount: 1000, doctor_wallet: 600, company_commission: 400, payout_status: 'pending', ...more });
  const waiting = s('w1', { session_amount: 2000, doctor_wallet: null, company_commission: null, ...WAITS });
  const open = async (sessions, more) => {
    const due = sessions.filter((x) => x.payout_status === 'pending');
    mockApi.getPendingPayouts = jest.fn((q) => ok({ payouts: [{
      psychologist_id: 'p1', psychologist: person, total_sessions: sessions.length, completed_sessions: due.length, pending_payout_amount: due.length * 600, total_doctor_wallet: due.length * 600,
      total_company_commission: due.length * 400, payout_state: due.length ? 'pending' : 'not_due', can_mark_paid: due.length > 0, session_details: q.psychologistId ? sessions : [], ...more,
    }] }));
    mockApi.getDoctorPayouts = jest.fn(() => ok({ payouts: [] }));
    mockApi.markPayoutAsPaid = jest.fn(() => ok({ session_count: due.length, total_doctor_wallet: due.length * 600, tds_amount: due.length * 60, net_payout: due.length * 540 }));
    mockApi.updateSessionCommission = jest.fn(() => ok({ session_amount: 2000, commission_amount: 800, doctor_wallet: 1200 }));
    const Page = page('payouts/page');
    render(<Page />);
    await screen.findByText('Gauri Noshow');
  };
  const menu = async (item) => {
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: item }));
  };
  const rowOf = async (id) => (await screen.findByText(`Client ${id}`)).closest('tr');

  test('the list says how many wait; Mark as paid leaves them out, says so, and sends the due ones', async () => {
    await open([s('d1'), waiting], { waiting_sessions: 1 });
    expect(screen.getByText('Gauri Noshow').closest('tr').textContent).toContain('1 session waits');
    await menu(/Mark as Paid/);
    expect(await screen.findByText('Left out: 1 session waits: no rate entered.')).toBeTruthy();
    const pay = screen.getAllByRole('button', { name: /^Mark as Paid$/ }).at(-1);
    await waitFor(() => expect(pay.disabled).toBe(false));
    await act(async () => { fireEvent.click(pay); });
    expect(mockApi.markPayoutAsPaid.mock.calls[0][0].sessionIds).toEqual(['d1']);
  });

  test('the other reason stands wherever this one did', async () => {
    const why = 'price of the package not known';
    await open([s('d1'), { ...waiting, wait_reason: why }], { waiting_sessions: 1 });
    await menu(/View Details/);
    expect((await rowOf('w1')).textContent).toContain(`Waits: ${why}`);
    expect(text()).toContain(`1 session waits: ${why}`);
    expect(text()).not.toContain('no rate entered');
  });

  test('its row: dashes and the reason, no paid without a split, and a typed split takes the reason away', async () => {
    await open([s('d1'), waiting], { waiting_sessions: 1 });
    await menu(/View Details/);
    expect((await rowOf('w1')).textContent).toContain('₹2,000.00——');
    expect((await rowOf('w1')).textContent).toContain(LABEL);
    expect(screen.getByText('Totals shown').closest('tr').textContent).toContain('₹3,000.00₹600.00₹400.00');
    window.alert = jest.fn();
    const button = async (name) => [...(await rowOf('w1')).querySelectorAll('button')].find((b) => name.test(b.getAttribute('aria-label') || b.title || b.textContent));
    await act(async () => { fireEvent.click(await button(/Edit/)); });
    const selects = [...(await rowOf('w1')).querySelectorAll('select')];
    const payout = selects.find((x) => [...x.options].some((o) => o.value === 'paid'));
    fireEvent.change(payout, { target: { value: 'paid' } });
    await act(async () => { fireEvent.click(await button(/Save/)); });
    expect(window.alert.mock.calls).toEqual([[NO_RATE]]);
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
    const boxes = [...(await rowOf('w1')).querySelectorAll('input[type="number"]')];
    expect(boxes.map((b) => b.value)).toEqual(['2000', '', '']);
    fireEvent.change(boxes[1], { target: { value: '1200' } });
    await act(async () => { fireEvent.click(await button(/Save/)); });
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('w1', { commission_amount: 800, session_amount: 2000, doctor_wallet: 1200, payout_status: 'paid' });
  });

  test('only waiting sessions: the window’s sums are dashes, not ₹0', async () => {
    await open([waiting], { waiting_sessions: 1, profile_company_earnings: 0, profile_payout_not_due: 0 });
    await menu(/View Details/);
    await rowOf('w1');
    ['Company Earnings', 'Pending Payout'].forEach((l) => expect(screen.getByText(l, { selector: 'label' }).nextSibling.textContent).toBe('—'));
    expect(text()).toContain('Not yet due: ₹0'); // nothing is still to come
  });

  test.each([['waits', { waiting_sessions: 1 }, '—'], ['an older koott-b', {}, '₹0']])('the sessions are not read yet, or can’t be: %s', async (_, more, shown) => {
    await open([waiting], { profile_company_earnings: 0, pending_payout_amount: 0, profile_payout_not_due: 0, ...more });
    let fail;
    mockApi.getPendingPayouts = jest.fn(() => new Promise((_resolve, reject) => { fail = reject; }));
    await menu(/View Details/);
    const sums = () => ['Company Earnings', 'Pending Payout'].map((l) => screen.getByText(l, { selector: 'label' }).nextSibling.textContent);
    await screen.findByText('Company Earnings', { selector: 'label' });
    expect(sums()).toEqual([shown, shown]);
    await act(async () => { fail(Object.assign(new Error('Made-up failure'), { status: 500 })); });
    expect(sums()).toEqual([shown, shown]);
  });

  test.each([['Not due', () => [waiting]], ['Pending Payout', () => [s('d1'), waiting]]])('the window says %s, as the list does', async (label, sessions) => {
    await open(sessions());
    await menu(/View Details/);
    await screen.findByText('Company Earnings', { selector: 'label' });
    const summary = screen.getByText('Company Earnings', { selector: 'label' }).parentElement.parentElement;
    expect(within(summary).getByText('Status').nextSibling.textContent).toBe(label);
  });

  test('nothing is left after the payment: the open window says Not due', async () => {
    await open([s('d1')]);
    mockApi.getPendingPayouts = jest.fn(() => ok({ payouts: [] })); // koott-b leaves out who has nothing
    await menu(/View Details/);
    const summary = (await screen.findByText('Company Earnings', { selector: 'label' })).parentElement.parentElement;
    await waitFor(() => expect(within(summary).getByText('Status').nextSibling.textContent).toBe('Not due'));
  });

  test('an older koott-b: not a word about waiting', async () => {
    await open([s('d1')], {});
    await menu(/View Details/);
    await rowOf('d1');
    expect(text()).not.toMatch(/wait/i);
  });
});

describe('the therapist’s own page', () => {
  const row = (id, status, more) => ({ id, status, scheduled_date: '2026-12-08', booking_created_at: '2026-12-01T03:00:00Z', doctor_wallet: 600, ...more });
  const waiting = { doctor_wallet: null, waits_for_rate: true, wait_reason: 'no rate entered' };
  beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), advanceTimers: true }));
  afterEach(() => jest.useRealTimers());
  const open = async (sessions) => {
    mockOther.getSessions = jest.fn(() => ok({ sessions, pagination: { page: 1, limit: 1000, total: sessions.length } }));
    const Page = require('../../psychologist/page').default;
    render(<Page />);
    await screen.findByText('Income earned');
    await waitFor(() => expect(card('Total sessions')).toContain(String(sessions.length)));
  };

  test('only sessions without a rate: a dash, never ₹0', async () => {
    await open([row('a', 'completed', waiting), row('b', 'booked', { ...waiting, waits_for_rate: false })]);
    expect(card('Income earned')).toContain('—');
    expect(card('Pending payout')).toContain('—');
    ['Income earned', 'Pending payout'].forEach((l) => expect(card(l)).toContain('1 session not included: amount not set yet'));
    noFalseFigure();
  });

  test('each total says how many of its own sessions it leaves out', async () => {
    await open([row('a', 'completed'), ...['b', 'c', 'd'].map((id) => row(id, 'completed', waiting)), row('e', 'rescheduled'), row('f', 'booked', waiting), row('g', 'cancelled', waiting)]);
    expect(card('Income earned')).toContain('₹600');
    expect(card('Income earned')).toContain('3 sessions not included: amount not set yet');
    expect(card('Pending payout')).toContain('₹600');
    expect(card('Pending payout')).toContain('1 session not included: amount not set yet');
  });

  test('nothing waits, or an older koott-b that does not say so: no line', async () => {
    await open([row('a', 'completed'), row('b', 'completed', { doctor_wallet: null }), row('c', 'booked', { waits_for_rate: false, wait_reason: null })]);
    expect(card('Income earned')).toContain('₹600');
    expect(screen.queryByText(/not included/)).toBeNull();
  });

  test('some with a rate: their sum; nothing coming up is a real ₹0', async () => {
    await open([row('a', 'completed'), row('b', 'completed', waiting)]);
    expect(card('Income earned')).toContain('₹600');
    expect(card('Pending payout')).toContain('₹0'); // nothing is coming up: a real ₹0
  });
});
