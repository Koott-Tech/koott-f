/** @jest-environment jsdom */
// Koott's share can be below ₹0 (story 5.5): every finance page shows it, adds it and gives it back.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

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
jest.mock('../../../lib/financeExcelExport', () => ({ exportFinanceSessionsToExcel: async (rows) => { mockExported.rows = rows.length; mockExported.first = rows[0]; mockExported.all = rows; global.URL.createObjectURL('x'); } }));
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

// ₹2,000 for three sessions, ₹2,700 for the therapist: Koott −₹700, as koott-b splits it.
const SPLIT = [[666.67, -233.33], [666.67, -233.33], [666.66, -233.34]];
const person = { first_name: 'Gauri', last_name: 'Noshow' };

test('the dashboard: recent bookings, the chart that has no slice for it, and the export', async () => {
  const recent = SPLIT.map(([price, commission_amount], i) => ({ id: `loss-${i}`, session_date: '2026-12-08', scheduled_time: '10:00:00', amount: price, commission_amount, status: 'completed', psychologist: person }));
  mockApi.getDashboard = jest.fn(() => ok({ summary: { net_profit: -700 }, recent_sessions: recent, top_doctors: [], charts: { revenueByType: {}, commissionBreakdown: { company: -700, doctor: 2700 } } }));
  mockApi.getSessions = jest.fn(() => ok({ sessions: [...recent, { id: 'gain', price: 1000, commission_amount: 400, commission_payment_status: 'paid' }], pagination: { page: 1, total: 4, totalPages: 1 } }));
  const Page = page('page');
  render(<Page />);
  await waitFor(() => expect(screen.getAllByText('−₹233.33')).toHaveLength(2));
  expect(screen.getByText('−₹233.34')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show Graphs' }));
  expect(await screen.findByText('Company Commission: −₹700')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Yearly Export' })); });
  await waitFor(() => expect(mockExported.first?.['Session ID']).toBe('loss-0'));
  expect(mockExported.all.map((r) => [r["Koott's share (upcoming) (₹)"], r["Koott's share (paid) (₹)"]])).toEqual([['-233.33', '0.00'], ['-233.33', '0.00'], ['-233.34', '0.00'], ['0.00', '400.00']]);
}, 20000); // the first one here loads the page

test('the dashboard and its export: a share nobody knows is a dash, a real 0 stays 0', async () => {
  const row = (id, more) => ({ id, session_date: '2026-12-08', amount: 1000, status: 'completed', psychologist: person, ...more });
  const rows = [row('nobody', { commission_amount: null, commission_payment_status: 'paid' }), row('zero00', { commission_amount: 0 }), row('absent', {})];
  mockApi.getDashboard = jest.fn(() => ok({ summary: {}, recent_sessions: rows, top_doctors: [], charts: {} }));
  mockApi.getSessions = jest.fn(() => ok({ sessions: rows, pagination: { page: 1, total: 3, totalPages: 1 } }));
  mockExported.first = null;
  const Page = page('page');
  render(<Page />);
  const cells = async (id) => [...(await screen.findByText(`ID: ${id}`)).closest('tr').cells].map((c) => c.textContent);
  expect((await cells('nobody'))[4]).toBe('—');
  expect((await cells('zero00'))[4]).toBe('₹0');
  expect((await cells('absent'))[4]).toBe('—');
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Yearly Export' })); });
  await waitFor(() => expect(mockExported.first?.['Session ID']).toBe('nobody'));
  expect(mockExported.all.map((r) => [r["Koott's share (upcoming) (₹)"], r["Koott's share (paid) (₹)"]])).toEqual([['—', '—'], ['0.00', '0.00'], ['—', '—']]);
}, 20000);

test('profit and loss: gross profit below 0, in brackets as the page writes it', async () => {
  mockApi.getProfitLoss = jest.fn(() => ok({
    from: '2026-12-01', to: '2026-12-31', gross_profit: -700, net_profit: -700, capitalized_expenses: 0,
    income: { session_fees: 2000, refunds: 0, revenue_from_operations: 2000, other_income_total: 0, other_income: [], total: 2000 },
    expenses: { therapist_fees: 2700, operating: [], depreciation: 0, depreciation_by_category: [], loss_on_disposal: 0, total: 2700 },
  }));
  const Page = page('profit-loss/page');
  render(<Page />);
  expect(await screen.findByText('Net loss for the period')).toBeTruthy();
  expect(screen.getAllByText('(₹700)').length).toBeGreaterThanOrEqual(4);
});

test('therapist earnings: a therapist whose total is negative', async () => {
  mockApi.getCommissions = jest.fn(() => ok({ commissions: [{ psychologist_id: 'p1', first_name: 'Gauri', last_name: 'Noshow', psychologist: person, total_commission_to_company: -700, commission_amounts: {} }] }));
  const Page = page('doctors/page');
  render(<Page />);
  expect((await screen.findAllByText('₹-700')).length).toBeGreaterThan(0);
});

describe('session details', () => {
  const open = async (split) => {
    const session = { id: 'aaaa1111', status: 'completed', session_type: 'package', price: 666.67, scheduled_date: '2026-12-08', scheduled_time: '10:00:00', client: person, psychologist: person, ...split };
    mockApi.getSessions = jest.fn(() => ok({ sessions: [session], pagination: { page: 1, total: 1, totalPages: 1 } }));
    mockApi.getSessionDetails = jest.fn(() => ok({ session }));
    mockApi.updateSessionCommission = jest.fn((_id, { commission_amount: share }) => ok({ session_amount: 666.67, commission_amount: share, doctor_wallet: Math.round((666.67 - share) * 100) / 100 }));
    const Page = page('sessions/page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /View/ }));
    await screen.findByText('Commission Split');
  };
  const LOSS = { commission_split: { session_amount: 666.67, company_commission: -233.33, doctor_wallet: 900, source: 'calculated' } };
  const cells = () => ['Session Amount', 'Company Commission', 'Therapist wallet'].map((l) => screen.getByText(l).nextSibling.textContent);
  const saveAs = async (value) => {
    if (value !== undefined) fireEvent.change(screen.getByRole('spinbutton'), { target: { value } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  };

  test('shows the loss; saving it unchanged is not refused and keeps it', async () => {
    await open(LOSS);
    expect(cells()).toEqual(['₹666.67', '₹-233.33', '₹900']);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    expect(screen.getByRole('spinbutton').min).toBe('');
    await saveAs();
    expect(mockStable.showError).not.toHaveBeenCalled();
    expect(cells()).toEqual(['₹666.67', '₹-233.33', '₹900']);
  });

  test('the session’s whole amount is allowed; one paisa more and no amount are refused', async () => {
    await open(LOSS);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    await saveAs('666.68');
    await saveAs('');
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
    expect(mockStable.showError.mock.calls.map(([m]) => m)).toEqual(['Commission cannot exceed session amount (₹666.67)', 'Enter a valid commission amount']);
    await saveAs('666.67');
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('aaaa1111', { commission_amount: 666.67, session_amount: 666.67, doctor_wallet: 0 });
  });

  test('koott-b refuses the share: its message, and the typed amount stays', async () => {
    await open(LOSS);
    mockApi.updateSessionCommission = jest.fn(() => Promise.reject(Object.assign(new Error('Made-up: that share is too large.'), { status: 400 })));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    await saveAs('600');
    expect(mockStable.showError).toHaveBeenCalledWith('Made-up: that share is too large.');
    expect(screen.getByRole('spinbutton').value).toBe('600');
  });

  test('a cancelled session’s share is refused before anything is sent', async () => {
    await open({ ...LOSS, status: 'cancelled' });
    mockApi.updateSessionCommission = jest.fn();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    await saveAs('100');
    expect(mockStable.showError).toHaveBeenCalledWith('This session is cancelled, so nothing is paid for it. Change its status first.');
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
    expect(screen.getByRole('spinbutton').value).toBe('100');
  });

  test('without a split, only the therapist’s amount: the loss is not turned into ₹0', async () => {
    await open({ therapist_commission: 900 });
    expect(cells().slice(1)).toEqual(['₹-233.33', '₹900']);
  });
});

describe('one therapist’s page', () => {
  const rows = [...SPLIT.map(([session_amount, company_amount], i) => ({ session_id: `l${i + 1}`, session_amount, doctor_amount: 900, company_amount })), { session_id: 'ok1', session_amount: 1000, doctor_amount: 600, company_amount: 400 }]
    .map((r) => ({ session_date: '2026-12-08', client_name: `Client ${r.session_id}`, status: 'completed', payout_status: 'pending', session_type: 'package', ...r }));
  const open = async (sessions, company_earnings) => {
    mockApi.getDoctorFinanceProfile = jest.fn(() => ok({ doctor: { name: 'Gauri Noshow' }, summary: { company_earnings }, sessions }));
    mockApi.updateSessionCommission = jest.fn(() => ok({}));
    mockApi.updateSession = jest.fn(() => ok({}));
    const Page = page('doctors/[psychologistId]/page');
    render(<Page />);
    await screen.findByText('Totals shown');
  };
  const inRow = (id, label) => screen.getByText(`Client ${id}`).closest('tr').querySelector(`[aria-label="${label}"]`);
  const total = () => screen.getByText('Totals shown').closest('tr').textContent;
  const save = () => act(async () => { fireEvent.click(inRow('l3', 'Save')); });

  test('a negative total', async () => {
    await open(rows.slice(0, 3), -700);
    expect(total()).toContain('₹2,000.00₹2,700.00₹-700.00');
    expect(screen.getAllByText('₹-700.00')).toHaveLength(2); // the card and the foot
  });

  test('profit and loss together', async () => {
    await open(rows, -300);
    expect(total()).toContain('₹3,000.00₹3,300.00₹-300.00');
  });

  test('too large a share, or an emptied box, is refused', async () => {
    await open(rows, -300);
    fireEvent.click(inRow('l3', 'Edit finance values'));
    const share = (value) => fireEvent.change(inRow('l3', 'Company amount'), { target: { value } });
    share('666.67');
    await save();
    share('');
    await save();
    expect(mockStable.showError.mock.calls.map(([m]) => m)).toEqual(['Commission cannot exceed session amount (₹666.66)', 'Enter valid amount values before saving']);
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
  });

  test('koott-b refuses the share: its message, and the typed amounts stay', async () => {
    await open(rows, -300);
    mockApi.updateSessionCommission = jest.fn(() => Promise.reject(Object.assign(new Error('Made-up: that share is too large.'), { status: 400 })));
    fireEvent.click(inRow('l3', 'Edit finance values'));
    fireEvent.change(inRow('l3', 'Company amount'), { target: { value: '600' } });
    await save();
    expect(mockStable.showError).toHaveBeenCalledWith('Made-up: that share is too large.');
    expect(inRow('l3', 'Company amount').value).toBe('600');
  });

  test.each([
    ['the first session with the whole price', [4500, 900, 1800]],
    ['a follow-up at ₹0', [0, 900, 0]],
    ['a row with its own part', [1500, 900, 600]],
  ])('a ₹4,500 package, %s: a changed status sends no amount', async (_, [session_amount, doctor_amount, company_amount]) => {
    await open([{ ...rows[2], session_amount, doctor_amount, company_amount }], 1800);
    fireEvent.click(inRow('l3', 'Edit finance values'));
    fireEvent.change(inRow('l3', 'Status'), { target: { value: 'no_show' } });
    await save();
    expect(mockApi.updateSession.mock.calls).toEqual([['l3', { status: 'no_show', status_was: 'completed' }]]);
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
  });

  test('a changed share goes with the session’s amount and the therapist’s', async () => {
    await open(rows, -300);
    fireEvent.click(inRow('l3', 'Edit finance values'));
    fireEvent.change(inRow('l3', 'Company amount'), { target: { value: '-200' } });
    await save();
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('l3', { commission_amount: -200, session_amount: 666.66, doctor_wallet: 866.66 });
    expect(mockApi.updateSession).not.toHaveBeenCalled();
  });

  test.each([
    ['cancelled', [1000, 0, 0], 'This session is cancelled, so nothing is paid for it. Change its status first.'],
    ['refunded', [1000, 0, 0], 'This session is refunded, so nothing is paid for it. Change its status first.'],
    ['completed', [4500, 900, 1800], 'The amounts of this session don’t add up, so they can’t be changed here.'],
  ])('a therapist’s amount typed on a %s row %j: refused before anything is sent, the box keeps it', async (status, [session_amount, doctor_amount, company_amount], words) => {
    await open([{ ...rows[2], status, session_amount, doctor_amount, company_amount }], 0);
    fireEvent.click(inRow('l3', 'Edit finance values'));
    fireEvent.change(inRow('l3', 'Therapist amount'), { target: { value: '1000' } });
    await save();
    expect(mockStable.showError).toHaveBeenCalledWith(words);
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
    expect(inRow('l3', 'Therapist amount').value).toBe('1000');
  });

  test('the amounts are saved and the status is refused: both are said; changed meanwhile: it can be loaded again', async () => {
    await open(rows, -300);
    mockApi.updateSession = jest.fn(() => Promise.reject(Object.assign(new Error('Made-up: changed meanwhile.'), { status: 409, code: 'SESSION_CHANGED' })));
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(inRow('l3', 'Edit finance values'));
    fireEvent.change(inRow('l3', 'Company amount'), { target: { value: '-200' } });
    fireEvent.change(inRow('l3', 'Status'), { target: { value: 'no_show' } });
    const reads = mockApi.getDoctorFinanceProfile.mock.calls.length;
    await save();
    expect(window.confirm).toHaveBeenCalledWith('The amounts are saved, but not the status. Made-up: changed meanwhile.\n\nReload this session now?');
    expect(mockApi.getDoctorFinanceProfile.mock.calls.length).toBe(reads + 1);
    expect(inRow('l3', 'Save')).toBeNull();
  });

  test('a changed status leaves the share as it came', async () => {
    await open(rows, -300);
    fireEvent.click(inRow('l3', 'Edit finance values'));
    fireEvent.change(inRow('l3', 'Status'), { target: { value: 'no_show' } });
    await save();
    expect(mockApi.updateSessionCommission).not.toHaveBeenCalled();
    expect(mockApi.updateSession).toHaveBeenCalledWith('l3', { status: 'no_show', status_was: 'completed' });
  });
});
