/** @jest-environment node */
// Story 13.7, criterion 7: the three finance exports keep their contents when
// the writer changes. Each export below is written for real, its bytes read
// back as a person would see them (sheet names, headers, cell values, column
// widths) and compared with __fixtures__/financeExports.xlsx-0.18.5.json: what
// the same inputs produced with xlsx 0.18.5, before the switch.
//
//   1. Finance sessions (/finance, "Export to Excel")
//   2. A therapist's finance page (/finance/doctors/[id], "Excel")
//   3. Payout details (/finance/payouts, "Download Excel")
//
// The fixture was recorded from xlsx 0.18.5 before the switch; never regenerate it.
import expected from './__fixtures__/financeExports.xlsx-0.18.5.json';
import { readXlsx } from '@/lib/testing/readXlsx';

// The download is replaced by a capture of the file's bytes and name: the
// same writer, asked for the bytes instead of a browser download.
const mockFiles = [];
jest.mock('write-excel-file/browser', () => {
  const write = jest.requireActual('write-excel-file/universal').default;
  return {
    __esModule: true,
    default: (...args) => ({
      toFile: async (filename) => {
        mockFiles.push({ filename, bytes: Buffer.from(await write(...args).toArrayBuffer()) });
      },
    }),
  };
});

import { exportFinanceRowsToExcel, exportFinanceSessionsToExcel } from '@/lib/financeExcelExport';

beforeEach(() => {
  mockFiles.length = 0;
});

async function exported(run) {
  await run();
  expect(mockFiles).toHaveLength(1);
  const [{ filename, bytes }] = mockFiles;
  return { filename, ...readXlsx(bytes) };
}

/* Inputs: the shapes each page passes, with the awkward values a real export has. */

const PAYOUT_STYLES = {
  paid: { label: 'Paid' },
  pending: { label: 'Pending' },
  not_due: { label: 'Not due yet' },
};
const sourceStyleFor = (source) =>
  ({ razorpay: { label: 'Online' }, cash: { label: 'Cash' }, package: { label: 'Package' } })[String(source || '').toLowerCase()] ?? {
    label: source || 'Unknown',
  };

// What /finance builds per session before writing (page.js, exportToExcel).
const SESSIONS_ROWS = [
  {
    'Session ID': 'a1b2c3d4-0001',
    Date: '2026-12-01',
    Time: '10:00 AM',
    'Client Name': 'Anu Thomas',
    Psychologist: 'Dr. Meera Nair',
    'Session Type': 'individual',
    Status: 'completed',
    'Amount (₹)': '1500.00',
    'Upcoming Payout (₹)': '0.00',
    'Payout (₹)': '900.00',
    'Payment ID': 'pay_Q1w2E3r4',
  },
  {
    'Session ID': 'a1b2c3d4-0002',
    Date: '2026-12-03',
    Time: '6:30 PM',
    'Client Name': 'N/A',
    Psychologist: 'Dr. Arjun "AJ" Menon & Co <test>',
    'Session Type': 'couples_session',
    Status: 'booked',
    'Amount (₹)': '3000.00',
    'Upcoming Payout (₹)': '1800.00',
    'Payout (₹)': '0.00',
    'Payment ID': '',
  },
  {
    'Session ID': 'a1b2c3d4-0003',
    Date: '',
    Time: '',
    'Client Name': 'കൂട്ട് Client',
    Psychologist: 'N/A',
    'Session Type': 'Individual',
    Status: '',
    'Amount (₹)': '0.00',
    'Upcoming Payout (₹)': '0.00',
    'Payout (₹)': '0.00',
    'Payment ID': 'pay_X9',
  },
];

// A therapist's finance rows (doctor page: profile rows carry doctor_amount / company_amount).
const DOCTOR_ROWS = [
  {
    id: 'sess-01',
    session_id: 'sess-01',
    session_date: '2026-12-02',
    session_time: '10:00 AM',
    client_name: 'Anu Thomas',
    client_email: 'anu@example.test',
    session_type: 'individual_session',
    session_sequence_label: 'First',
    source: 'razorpay',
    payment_proof_url: '',
    status: 'completed',
    session_amount: 1500,
    doctor_amount: 900,
    company_amount: 600,
    booked_at: '2026-11-28T09:15:00.000Z',
    payout_status: 'paid',
    order_id: 'order_P1',
  },
  {
    id: 'sess-02',
    session_date: '2026-12-05',
    session_time: '7:00 PM',
    client_name: 'Rahul K',
    client_email: '',
    package_label: '3-session package',
    is_package_first_for_client: false,
    source: 'package',
    payment_proof_url: 'https://example.test/proof.png',
    status: 'booked',
    session_amount: '1333.33',
    doctor_amount: 800,
    company_amount: 533.33,
    created_at: '2026-12-01T18:45:00.000Z',
    payout_status: 'not_due',
    order_id: '',
  },
];

// Payout detail rows (payouts page: rows patched after an edit carry doctor_wallet and doctor_amount).
const PAYOUT_ROWS = [
  {
    session_id: 'sess-11',
    session_date: '2026-11-20',
    session_time: '11:00 AM',
    client_name: 'Leela M',
    client_email: 'leela@example.test',
    session_type_label: 'Individual',
    is_first_session: true,
    source: 'cash',
    status: 'booked',
    session_amount: 2000,
    doctor_wallet: 1300,
    doctor_amount: 1200,
    company_commission: 700,
    booking_created_at: '2026-11-15T04:00:00.000Z',
    payoutStatus: 'pending',
    order_id: 'order_C11',
  },
  {
    session_id: 'sess-12',
    session_date: '2026-11-22',
    session_time: '5:00 PM',
    client_name: 'Joseph P',
    session_type: 'family_session',
    source: 'razorpay',
    status: 'no_show',
    session_amount: 2500,
    doctor_amount: 1500,
    company_amount: 1000,
    booked_at: '2026-11-18T12:30:00.000Z',
    order_id: 'order_R12',
  },
];

test('finance sessions export: same sheet, headers, values and widths as with xlsx', async () => {
  const file = await exported(() =>
    exportFinanceSessionsToExcel(SESSIONS_ROWS, 'Finance_Sessions_Monthly_2026-12-01_to_2026-12-31.xlsx'),
  );
  expect(file).toEqual(expected.financeSessions);
});

test('finance sessions export: the names the page gives Koott’s two columns can be read in full', async () => {
  const rows = SESSIONS_ROWS.map(({ 'Upcoming Payout (₹)': upcoming, 'Payout (₹)': paid, 'Payment ID': id, ...row }) => (
    { ...row, "Koott's share (upcoming) (₹)": upcoming, "Koott's share (paid) (₹)": paid, 'Payment ID': id }));
  const [{ rows: [names], widths }] = (await exported(() => exportFinanceSessionsToExcel(rows, 'x.xlsx'))).sheets;
  const { widths: before } = expected.financeSessions.sheets[0];
  names.forEach((name, i) => {
    if (name.startsWith('Koott')) expect(widths[i]).toBeGreaterThanOrEqual(name.length);
    else expect(widths[i]).toBe(before[i]);
  });
  expect(names.slice(8, 10)).toEqual(["Koott's share (upcoming) (₹)", "Koott's share (paid) (₹)"]);
});

test('finance sessions export with no sessions: same empty sheet as with xlsx', async () => {
  const file = await exported(() => exportFinanceSessionsToExcel([], 'Finance_Sessions_Weekly_all-dates.xlsx'));
  expect(file).toEqual(expected.financeSessionsEmpty);
});

test("therapist finance page export: same sheets, headers, values and widths as with xlsx", async () => {
  const file = await exported(() =>
    exportFinanceRowsToExcel({
      rows: DOCTOR_ROWS,
      doctorName: 'Dr. Meera Nair',
      filePrefix: 'Dr. Meera Nair-finance',
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      sourceStyleFor,
      payoutStyles: PAYOUT_STYLES,
      summary: {
        date_basis: 'Session date',
        status_filter: 'all',
        payout_filter: 'all',
        total_sessions: 2,
        completed_sessions: 1,
        gross_revenue: 2833.33,
        doctor_earnings: 1700,
        company_earnings: 1133.33,
        payout_paid: 900,
        payout_pending: 0,
        payout_not_due: 800,
      },
      totals: { amount: 2833.33, doctor: 1700, company: 1133.33 },
    }),
  );
  expect(file).toEqual(expected.therapistFinance);
});

test('payout details export: same sheets, headers, values and widths as with xlsx', async () => {
  const file = await exported(() =>
    exportFinanceRowsToExcel({
      rows: PAYOUT_ROWS,
      doctorName: 'Arjun Menon',
      filePrefix: 'Arjun Menon-payout-details',
      dateFrom: null,
      dateTo: null,
      sourceStyleFor,
      statusLabelFor: (row) => (row.status === 'booked' ? 'pending' : row.status),
      payoutStyles: PAYOUT_STYLES,
      summary: {
        status: 'Pending Payout',
        total_sessions: 2,
        completed_sessions: 0,
        pending_sessions: 1,
        company_earnings: 1700,
        pending_payout: 1300,
        not_due_payout: 0,
      },
      totals: { amount: 4500, doctor: 2800, company: 1700 },
    }),
  );
  expect(file).toEqual(expected.payoutDetails);
});

test('a session that waits for a rate (story 5.8): dashes and the words in its row, never 0; unknown totals are dashes', async () => {
  const waits = { session_id: 'w1', session_date: '2026-12-08', client_name: 'Made Up', status: 'completed', session_amount: 2000, doctor_wallet: null, company_commission: null, payout_status: 'not_due', waits_for_rate: true, wait_reason: 'no rate entered' };
  const { sheets } = await exported(() => exportFinanceRowsToExcel({
    fileName: 'x.xlsx', sheetName: 'Rows', rows: [waits], statusStyles: {}, payoutStyles: PAYOUT_STYLES, sourceStyleFor, summary: {}, totals: { amount: 2000, doctor: null, company: null },
  }));
  const text = JSON.stringify(sheets);
  expect(text).toContain('Waits: no rate entered');
  expect(text).toContain('Not due yet · Waits: no rate entered');
  expect(text).not.toMatch(/NaN/);
  expect(text.match(/—/g).length).toBeGreaterThanOrEqual(4);
});
