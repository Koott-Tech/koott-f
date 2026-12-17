// Story 16.2 (requirement 3): Finance → Receipts makes the same salary
// certificate and payout receipt PDFs before and after the page moved onto
// BoardUI parts. This test was written, and its snapshot recorded, against
// today's code (koott-f 555ef55) before the page was rebuilt: it records every
// pdf-lib draw call the two builders make for fixed people and payouts (text,
// position, size, font, colour) and a hash of the PDF bytes, with the clock
// pinned. A rebuild that changes any field, amount or byte fails here.
//
// The templates come from public/ (the same files the page fetches).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PDFPage } from 'pdf-lib';
import { generatePayoutReceiptPDF } from '@/lib/payoutReceipt';
import { generateSalaryCertificatePDF } from '@/lib/salaryCertificatePdf';

const PUBLIC = path.resolve(__dirname, '../../../public');
// 5 Dec 2026, 10:00 IST: the PDFs' default dates and the metadata dates.
const NOW = new Date('2026-12-05T04:30:00.000Z');

const DRAW_METHODS = ['drawText', 'drawRectangle', 'drawImage', 'drawLine', 'drawSvgPath', 'drawEllipse', 'drawCircle', 'drawSquare', 'drawPage'];

/** Plain data for a draw call's options: fonts by name, colours as numbers. */
function plain(value) {
  if (value == null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value.widthOfTextAtSize === 'function') return { font: value.name };
  if (value.type && ('red' in value || 'gray' in value || 'cyan' in value)) return { ...value };
  if (typeof value.embed === 'function' || value.ref) return { embedded: value.constructor?.name, width: value.width, height: value.height };
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
}

async function record(build, data) {
  const calls = [];
  const spies = DRAW_METHODS.filter((m) => typeof PDFPage.prototype[m] === 'function').map((m) => {
    const original = PDFPage.prototype[m];
    return jest.spyOn(PDFPage.prototype, m).mockImplementation(function draw(...args) {
      calls.push([m, ...args.map(plain)]);
      return original.apply(this, args);
    });
  });
  try {
    const bytes = await build(data);
    return { calls, sha256: crypto.createHash('sha256').update(Buffer.from(bytes)).digest('hex'), size: bytes.length };
  } finally {
    spies.forEach((s) => s.mockRestore());
  }
}

beforeAll(() => {
  // Only Date is faked: pdf-lib's save() waits on real timers.
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'queueMicrotask', 'hrtime', 'performance'],
  });
  global.fetch = jest.fn(async (url) => {
    const file = path.join(PUBLIC, decodeURIComponent(String(url).replace(/^\//, '')));
    const buf = fs.readFileSync(file);
    return { arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  });
});
afterAll(() => {
  jest.useRealTimers();
  delete global.fetch;
});

const EARNINGS = ['Basic Pay', 'House Rent Allowance', 'Special Allowance', 'Travel Allowance', 'Performance Incentive', 'Overtime Pay', 'Variable Pay', 'Statutory Bonus'];
const DEDUCTIONS = ['PF Contribution', 'Voluntary Provident Fund', 'Employees State Insurance', 'Tax Deducted at Source', 'Salary Advance Recovery', 'Unpaid Leave Deduction', 'Others'];
const rows = (labels, amounts) => labels.map((label, i) => ({ label, amount: amounts[i] ?? '0' }));

const SALARY_FIXTURES = {
  full: {
    payslipId: 'KSC0123',
    salaryDateRaw: '2026-12-05',
    salaryDate: '05 Dec 2026',
    salaryPeriod: 'Nov 2026',
    employeeName: 'ATHULYA O',
    employeeLocation: 'Calicut, India',
    employeeId: 'KT001',
    employeeContact: 'athulya@example.test',
    designation: 'CARE MANAGER / PSYCHOLOGIST',
    workingDays: '26',
    paymentMode: 'Bank Transfer',
    recipientEmail: 'athulya@example.test',
    earnings: rows(EARNINGS, ['30000', '12000', '5000', '2000', '1500.5', '', '0', '750']),
    deductions: rows(DEDUCTIONS, ['1800', '0', '225', '0', '500', '1250', '']),
  },
  // Long values are cut to fit their boxes; no date falls back to today.
  longAndUndated: {
    payslipId: 'KSC-2026-DECEMBER-000123456',
    salaryDate: '',
    salaryPeriod: 'November and December 2026 (combined period)',
    employeeName: 'DR. A VERY LONG EMPLOYEE NAME THAT DOES NOT FIT THE BOX',
    employeeLocation: 'Thiruvananthapuram, Kerala, India, South Asia',
    employeeId: 'KT0016-OPERATIONS-LONG',
    employeeContact: 'a.very.long.email.address.for.testing@example.test',
    designation: 'SENIOR CONSULTANT CLINICAL PSYCHOLOGIST AND TEAM LEAD',
    workingDays: '22',
    paymentMode: 'NEFT transfer to the salary account',
    earnings: rows(EARNINGS, ['125000', '50000', '0', '0', '0', '0', '0', '0']),
    deductions: rows(DEDUCTIONS, ['15000', '0', '0', '12500', '0', '0', '0']),
  },
  empty: { earnings: [], deductions: [] },
};

const PAYOUT_FIXTURES = {
  fourRows: {
    receiptNo: 'KTP0123',
    dateRaw: '2026-12-05',
    date: '05 Dec 2026',
    name: 'Dr. Ravi Rao',
    designation: 'Clinical Psychologist',
    location: 'Calicut, India',
    email: 'ravi@example.test',
    recipientEmail: 'ravi@example.test',
    tdsPercent: '10',
    rows: [
      { type: 'Individual First Session', number: '1', unitPrice: '1250', amount: '1250' },
      { type: 'Individual Follow Up', number: '3', unitPrice: '900', amount: '2700' },
      { type: '', number: '', unitPrice: '', amount: '' },
      { type: 'Couple Follow Up', number: '1', unitPrice: '1500.75', amount: '1500.75' },
    ],
  },
  // Six rows (the dense layout), a TDS that isn't a number (10% is used), a
  // receipt number to compact, long text and no date (today).
  denseAndOdd: {
    receiptNo: 'ktp-00-456',
    date: '',
    name: 'Dr. A Therapist With A Very Long Name, Consultant Child Psychologist',
    designation: 'Consultant Psychologist',
    location: 'Calicut, India',
    email: 'a.very.long.email.address.for.the.therapist@example.test',
    tdsPercent: 'abc',
    rows: [
      { type: 'Individual First Session', number: '2', unitPrice: '1250', amount: '2500' },
      { type: 'Individual Follow Up', number: '4', unitPrice: '900', amount: '3600' },
      { type: 'Couple First Session', number: '1', unitPrice: '2000', amount: '2000' },
      { type: 'Couple Follow Up', number: '1', unitPrice: '1500', amount: '1500' },
      { type: 'Package First Session', number: '1', unitPrice: '1100', amount: '1100' },
      { type: 'Package Follow Up and a session type name too long for the column', number: '3', unitPrice: '800', amount: '2400' },
    ],
  },
  zeroTds: {
    receiptNo: 'KTP0124',
    date: '06 Dec 2026',
    name: 'Ms. Sreelakshmi N',
    designation: 'Consultant Psychologist',
    location: 'Kochi, India',
    email: 'sree@example.test',
    tdsPercent: '0',
    rows: [{ type: 'Individual Follow Up', number: '1', unitPrice: '900', amount: '900' }],
  },
};

describe('receipt PDFs stay the same (16.2)', () => {
  it.each(Object.keys(SALARY_FIXTURES))('salary certificate: %s', async (name) => {
    expect(await record(generateSalaryCertificatePDF, SALARY_FIXTURES[name])).toMatchSnapshot();
  });

  it.each(Object.keys(PAYOUT_FIXTURES))('payout receipt: %s', async (name) => {
    expect(await record(generatePayoutReceiptPDF, PAYOUT_FIXTURES[name])).toMatchSnapshot();
  });

  it('the same data makes the same bytes twice (the hash is a fair check)', async () => {
    const a = await record(generatePayoutReceiptPDF, PAYOUT_FIXTURES.fourRows);
    const b = await record(generatePayoutReceiptPDF, PAYOUT_FIXTURES.fourRows);
    expect(a.sha256).toBe(b.sha256);
    expect(a.calls.length).toBeGreaterThan(10);
  });
});
