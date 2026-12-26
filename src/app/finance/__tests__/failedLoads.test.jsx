/** @jest-environment jsdom */
// Story 5.5, criterion 3: a finance read that fails is seen as an error with a way to try again,
// never as ₹0, an empty list, a lower total or the figures of the last period.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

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
jest.mock('next/dynamic', () => () => () => null);
const mockExported = {};
jest.mock('../../../lib/financeExcelExport', () => ({ exportFinanceSessionsToExcel: async (rows) => { mockExported.rows = rows.length; mockExported.first = rows[0]; global.URL.createObjectURL('x'); } }));
// The receipt form and the certificate are not under test; the page hands the form its data.
const mockReceipt = {};
jest.mock('../../../components/finance/receipts/PayoutReceiptForm', () => ({ __esModule: true, default: (props) => { mockReceipt.props = props; return null; } }));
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

const down = () => Promise.reject(Object.assign(new Error('Internal server error'), { status: 500 }));
const ok = (data) => Promise.resolve({ success: true, data });
const page = (path) => require(`../${path}`).default;

test.each([
  ['income', 'income/page', 'getIncome'],
  ['expenses', 'expenses/page', 'getExpenses'],
  ['assets', 'assets/page', 'getFixedAssets'],
  ['balance sheet', 'balance-sheet/page', 'getBalanceSheet'],
  ['profit and loss', 'profit-loss/page', 'getProfitLoss'],
  ['TDS', 'tds/page', 'getTds'],
  ['targets', 'targets/page', 'getForecast'],
  ['therapist earnings', 'doctors/page', 'getCommissions'],
  ['a therapist’s profile', 'doctors/[psychologistId]/page', 'getDoctorFinanceProfile'],
  ['the sessions list', 'sessions/page', 'getSessions'],
  ['salaries', 'salaries/page', 'list'],
  ['users', 'users/page', 'getUsers'],
])('%s: the failure is shown, no figure or empty list is, and Try again asks again', async (_name, path, call) => {
  const read = jest.fn(down);
  (['list', 'getUsers'].includes(call) ? mockOther : mockApi)[call] = read;
  mockApi.getCoupleRate = () => new Promise(() => {}); // the card beside the therapists has its own alert and its own test
  const Page = page(path);
  render(<Page />);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Internal server error|Failed to load/));
  const main = screen.getByRole('alert').closest('main, div[class*="max-w"]') || document.body;
  if (path !== 'sessions/page' && path !== 'expenses/page') expect(main.textContent).not.toMatch(/₹\s?0|No .*(entries|found|data)/);
  expect(document.body.textContent).not.toMatch(/No sessions found|No income entries|No expenses|No users found|No data\./);
  const before = read.mock.calls.length;
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(read.mock.calls.length).toBeGreaterThan(before);
});

test('the figures of the last period go when the new period cannot be read', async () => {
  mockApi.getForecast = jest.fn(() => ok({ from: '2026-11', to: '2026-11', months: [{ month: '2026-11', status: 'future', target: 100 }], days: [], target: 123456, actual: 654321, forecast: 1, targets_ready: true, method: 'finished' }));
  const Page = page('targets/page');
  render(<Page />);
  await waitFor(() => expect(document.body.textContent).toContain('6,54,321'));
  mockApi.getForecast = jest.fn(down);
  await act(async () => { fireEvent.click(screen.getByRole('tab', { name: 'Year' })); });
  await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
  expect(document.body.textContent).not.toContain('6,54,321');
});

test('1,400 sessions are 1,400, page after page', async () => {
  mockApi.getSessions = jest.fn(({ page: p, limit }) => ok({
    sessions: Array.from({ length: Math.min(limit, 1400 - (p - 1) * limit) }, (_, i) => ({ id: `s-${(p - 1) * limit + i}`, client: { first_name: 'Made', last_name: 'Up' }, status: 'completed', price: 1000 })),
    pagination: { page: p, limit, total: 1400, totalPages: Math.ceil(1400 / limit) },
  }));
  const Page = page('sessions/page');
  render(<Page />);
  await waitFor(() => expect(document.body.textContent).toMatch(/1,?400/));
  expect(mockApi.getSessions.mock.calls[0][0]).toMatchObject({ dateBasis: 'booked', includeUnpaid: 'true' });
});

test('one failed page of the sessions list shows no shorter list', async () => {
  mockApi.getSessions = jest.fn(({ page: p, limit }) => (p === 2 ? down() : ok({ sessions: [{ id: 'first', client: { first_name: 'Halfway' } }], pagination: { page: 1, limit, total: 600, totalPages: 2 } })));
  const Page = page('sessions/page');
  render(<Page />);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/));
  expect(document.body.textContent).not.toContain('Halfway');
});

test('today’s cards show no ₹0 when today could not be read', async () => {
  mockApi.getDashboard = jest.fn(down);
  mockApi.getSessions = jest.fn(() => ok({ sessions: [] }));
  const Page = page('sessions/page');
  render(<Page />);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Today's figures/));
  expect(document.body.textContent).not.toMatch(/₹0/);
});

test('an old Wix couple package reads as a couple package', async () => {
  mockApi.getSessions = jest.fn(() => ok({ sessions: [{ id: 'c1', session_type: 'package', is_couple: true, package_id: 'pk', client: { first_name: 'Made' }, price: 0, status: 'completed' }] }));
  const Page = page('sessions/page');
  render(<Page />);
  await waitFor(() => expect(document.body.textContent).toMatch(/Couple/));
  expect(document.body.textContent).not.toMatch(/Free/);
});

const THERAPIST = { type: 'doctor', psychologistId: 'p1', name: 'Gauri Rao', email: 'gauri@therapist.example.test' };
test('receipts: a failed auto-fill says so, leaves no example amounts, and tries again', async () => {
  mockApi.getDoctorFinanceProfile = jest.fn(down);
  const Page = page('receipts/page');
  render(<Page />);
  fireEvent.click(await screen.findByRole('button', { name: /Payout Receipt - 2026/ }));
  await waitFor(() => expect(mockReceipt.props).toBeTruthy());
  await act(async () => { await mockReceipt.props.onSelectRecipient(THERAPIST); });
  expect(screen.getByRole('alert').textContent).toMatch(/sessions could not be loaded/);
  expect(mockReceipt.props.data.rows.map((r) => r.amount).join('')).toBe('');
  mockApi.getDoctorFinanceProfile = jest.fn(() => ok({ sessions: [] }));
  jest.spyOn(window, 'alert').mockImplementation(() => {});
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(mockApi.getDoctorFinanceProfile).toHaveBeenCalled();
  expect(screen.queryByRole('alert')).toBeNull();
});

describe('the dashboard', () => {
  const summary = { summary: { total_sessions: 3, total_revenue: 3000 }, recent_sessions: [], top_doctors: [] };

  test('charts that fail are an error with a way to try again', async () => {
    mockApi.getDashboard = jest.fn(({ includeCharts }) => (includeCharts ? down() : ok(summary)));
    const Page = page('page');
    render(<Page />);
    const show = await screen.findByRole('button', { name: 'Show Graphs' });
    await act(async () => { fireEvent.click(show); });
    expect(screen.getByRole('alert').textContent).toMatch(/graphs could not be loaded/);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  test('an export of 2,001 sessions holds them all, page after page', async () => {
    mockApi.getDashboard = jest.fn(() => ok(summary));
    mockApi.getSessions = jest.fn(({ page: p, limit }) => ok({ sessions: Array.from({ length: p < 3 ? 1000 : 1 }, (_, i) => ({ id: `${p}-${i}` })), pagination: { page: p, limit, total: 2001, totalPages: 3 } }));
    const Page = page('page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Yearly Export' })); });
    await waitFor(() => expect(mockExported.rows).toBe(2001));
  });

  test('an export names who was paid, when the session is under another therapist now', async () => {
    mockApi.getDashboard = jest.fn(() => ok(summary));
    const row = { price: 1000, commission_payment_status: 'paid', psychologist: { first_name: 'Hema', last_name: 'Example' } };
    mockApi.getSessions = jest.fn(() => ok({ sessions: [{ ...row, id: 'moved', paid_to: { id: 't1', first_name: 'Gauri', last_name: 'Noshow' } }], pagination: { page: 1, total: 1, totalPages: 1 } }));
    const Page = page('page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Yearly Export' })); });
    await waitFor(() => expect(mockExported.first?.['Session ID']).toBe('moved'));
    expect(mockExported.first.Psychologist).toBe('Dr. Hema Example (paid to Gauri Noshow)');
  });

  test('an export says nobody’s name or session data in the console', async () => {
    mockApi.getDashboard = jest.fn(() => ok(summary));
    // The second has no therapist, date or amount: rows like it were printed whole.
    const rows = [
      { id: 'row-one', price: 4321, payment_id: 'pay-made-up', scheduled_date: '2026-12-08', status: 'completed', client: { first_name: 'Mira', last_name: 'Madeup', email: 'mira@example.test' }, psychologist: { first_name: 'Gauri', last_name: 'Noshow' } },
      { id: 'row-two', client: { child_name: 'Zoya', email: 'zoya@example.test' } },
    ];
    mockApi.getSessions = jest.fn(() => ok({ sessions: rows, pagination: { page: 1, total: 2, totalPages: 1 } }));
    const said = [];
    const spies = ['log', 'info', 'debug', 'warn', 'error', 'table', 'dir'].map((how) => jest.spyOn(console, how).mockImplementation((...a) => { said.push(JSON.stringify(a)); }));
    try {
      const Page = page('page');
      await act(async () => { render(<Page />); });
      fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
      mockExported.rows = null;
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Yearly Export' })); });
      await waitFor(() => expect(mockExported.rows).toBe(2));
    } finally {
      spies.forEach((s) => s.mockImplementation(() => {}));
    }
    expect(said.filter((line) => /row-one|row-two|Mira|Madeup|Gauri|Zoya|example\.test|pay-made-up|4321/.test(line))).toEqual([]);
  });

  test('an export with a page that fails makes no file', async () => {
    mockApi.getDashboard = jest.fn(() => ok(summary));
    mockApi.getSessions = jest.fn(({ page: p, limit }) => (p === 2 ? down() : ok({ sessions: [{ id: 'a' }], pagination: { page: 1, limit, total: 2001, totalPages: 3 } })));
    const made = jest.fn(() => 'blob:x');
    URL.createObjectURL = made;
    const told = jest.spyOn(window, 'alert').mockImplementation(() => {});
    const Page = page('page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Yearly Export' })); });
    await waitFor(() => expect(told).toHaveBeenCalledWith(expect.stringMatching(/Failed to export data/)));
    expect(made).not.toHaveBeenCalled();
    expect(mockApi.getSessions).toHaveBeenCalledTimes(2);
  });
});

test('fixed assets: an expense list that fails in the picker is not "No expenses found."', async () => {
  mockApi.getFixedAssets = jest.fn(() => ok({ ready: true, assets: [], categories: {} }));
  mockApi.getExpenses = jest.fn(({ expenseType }) => (expenseType === 'subscription' ? down() : ok({ expenses: [{ id: 'e1', description: 'Halfway', date: '2026-12-01', amount: 10 }] })));
  const Page = page('assets/page');
  render(<Page />);
  fireEvent.click(await screen.findByRole('button', { name: 'Move from Expenses' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Internal server error/));
  expect(document.body.textContent).not.toMatch(/No expenses found|Halfway/);
});

test('a therapist’s profile: no-shows are named as due, and a couple package as couple', async () => {
  mockApi.getDoctorFinanceProfile = jest.fn(() => ok({
    doctor: { name: 'Gauri Rao' },
    summary: { total_sessions: 4, completed_sessions: 2, no_show_sessions: 1, upcoming_sessions: 1, payout_pending: 1800, payout_not_due: 600 },
    sessions: [{ session_id: 's1', status: 'no_show', payout_status: 'pending', package_label: 'Package 1/3', is_couple: true, doctor_amount: 600 }],
  }));
  const Page = page('doctors/[psychologistId]/page');
  render(<Page />);
  await waitFor(() => expect(document.body.textContent).toMatch(/Completed and no-shows, awaiting payout/));
  expect(document.body.textContent).toMatch(/Couple Package 1\/3/);
  expect(document.body.textContent).toMatch(/Finished sessions · 1 no-show/);
});

test('the couple’s rate card keeps the answer to a save while the list beside it is read again', async () => {
  const setting = { on: true, changed_at: null, changed_by: null, changes: [], old_system_until: null };
  mockApi.getCommissions = jest.fn(down);
  mockApi.getCoupleRate = jest.fn(() => ok(setting));
  let save;
  mockApi.setCoupleRate = jest.fn(() => new Promise((r) => { save = r; }));
  const Page = page('doctors/page');
  render(<Page />);
  await screen.findByRole('button', { name: 'Try again' });
  await act(async () => { fireEvent.click(screen.getByRole('switch')); });
  mockApi.getCommissions = jest.fn(() => new Promise(() => {}));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  await act(async () => { save({ success: true, message: 'Saved.', data: { ...setting, on: false } }); });
  expect(screen.getByRole('switch').checked).toBe(false);
  expect(screen.getByText('Saved.')).toBeTruthy();
  expect(mockApi.getCoupleRate).toHaveBeenCalledTimes(1);
});

const REASON = 'Couple, paid at the one-person rate: the couple’s rate was off when this was booked.';
test('a therapist’s profile: why a couple’s session pays one person’s rate stands under its type, word for word', async () => {
  mockApi.getDoctorFinanceProfile = jest.fn(() => ok({
    doctor: { name: 'Gauri Rao' }, summary: {},
    sessions: [
      { session_id: 's1', status: 'completed', payout_status: 'pending', package_label: 'individual', is_couple: true, rate_reason: REASON, doctor_amount: 600 },
      { session_id: 's2', status: 'completed', payout_status: 'pending', package_label: 'individual', is_couple: true, rate_reason: null, doctor_amount: 900 },
    ],
  }));
  const Page = page('doctors/[psychologistId]/page');
  render(<Page />);
  const reason = await screen.findByText(REASON);
  expect(reason.closest('td').textContent).toBe(`Couple${REASON}`);
  expect(screen.getAllByText('Couple')).toHaveLength(2);
});

describe('a session’s details', () => {
  const split = { session_amount: 1500, company_commission: 600, doctor_wallet: 900, commission_payment_status: null, paid_to: null, source: 'calculated' };
  const session = (over) => ({ id: 'aaaa1111', status: 'completed', session_type: 'package', price: 4500, scheduled_date: '2026-12-08', scheduled_time: '10:00:00', client: { first_name: 'Made', last_name: 'Up' }, psychologist: { first_name: 'Hema', last_name: 'Example' }, commission_split: { ...split, ...over } });
  const open = async (over) => {
    mockApi.getSessions = jest.fn(() => ok({ sessions: [session(over)], pagination: { page: 1, total: 1, totalPages: 1 } }));
    mockApi.getSessionDetails = jest.fn(() => ok({ session: session(over) }));
    const Page = page('sessions/page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /View/ }));
    await screen.findByText('Commission Split');
  };
  const cell = (label) => screen.getByText(label).nextSibling.textContent;

  test('a commission edit shows the three amounts koott-b answers', async () => {
    await open();
    // The story’s example: ₹500 on one session of a ₹4,500 package of three.
    mockApi.updateSessionCommission = jest.fn(() => ok({ session_id: 'aaaa1111', session_amount: 1500, commission_amount: 500, doctor_wallet: 1000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '450' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    await waitFor(() => expect(screen.queryByRole('spinbutton')).toBeNull());
    expect(mockApi.updateSessionCommission).toHaveBeenCalledWith('aaaa1111', { commission_amount: 450, session_amount: 1500, doctor_wallet: 1050 });
    expect([cell('Session Amount'), cell('Company Commission'), cell('Therapist wallet')]).toEqual(['₹1,500', '₹500', '₹1,000']);
  });

  test('why a couple’s session pays one person’s rate: under the type, and gone once the amount was typed', async () => {
    const couple = { ...session(), session_type: 'Individual Session', package_id: 'pk1', session_count: 1, is_couple: true, price: 1500, rate_reason: REASON };
    mockApi.getSessions = jest.fn(() => ok({ sessions: [couple], pagination: { page: 1, total: 1, totalPages: 1 } }));
    mockApi.getSessionDetails = jest.fn(() => ok({ session: couple }));
    mockApi.updateSessionCommission = jest.fn(() => ok({ session_id: 'aaaa1111', session_amount: 1500, commission_amount: 500, doctor_wallet: 1000 }));
    const Page = page('sessions/page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /View/ }));
    expect((await screen.findByText(REASON)).parentElement.textContent).toBe(`Couple${REASON}`);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Commission' }));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '500' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    await waitFor(() => expect(screen.queryByText(REASON)).toBeNull());
  });

  test('a couple package keeps its name in the details', async () => {
    await open();
    const typeOf = () => screen.getAllByText('Session Type').at(-1).nextSibling.textContent;
    expect(typeOf()).not.toMatch(/Couple/);
    cleanup();
    const couple = { ...session(), session_type: 'Individual Session', package_id: 'pk1', package_group_id: 'g1', session_count: 3, is_couple: true };
    mockApi.getSessions = jest.fn(() => ok({ sessions: [couple], pagination: { page: 1, total: 1, totalPages: 1 } }));
    mockApi.getSessionDetails = jest.fn(() => ok({ session: couple }));
    const Page = page('sessions/page');
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /View/ }));
    await screen.findByText('Commission Split');
    expect(typeOf()).toBe('Couple Package');
  });

  test('paid to the therapist it was moved from: the payout status names them', async () => {
    await open({ commission_payment_status: 'paid', paid_to: { id: 't1', first_name: 'Gauri', last_name: 'Noshow' } });
    expect(cell('Payout Status')).toBe('Paid to Gauri Noshow');
  });

  test('paid to the therapist it is under: as before', async () => {
    await open({ commission_payment_status: 'paid' });
    expect(cell('Payout Status')).toBe('paid');
  });
});
