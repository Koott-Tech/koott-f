// Story 5.3, criterion 13: up to three named earnings of their own on the salary certificate.
// A certificate without them is pinned, draw call by draw call and byte by byte, in
// receiptPdfParity.test.js. The people here are made up.
import fs from 'node:fs';
import path from 'node:path';
import { PDFPage } from 'pdf-lib';
import { MAX_EXTRA_EARNINGS, generateSalaryCertificatePDF } from '@/lib/salaryCertificatePdf';

const PUBLIC = path.resolve(__dirname, '../../../public');
const PAGE_H = 842.25;
const USUAL = ['Basic Pay', 'House Rent Allowance', 'Special Allowance', 'Travel Allowance', 'Performance Incentive', 'Overtime Pay', 'Variable Pay', 'Statutory Bonus'];
const extra = (label, amount) => ({ label, amount, custom: true });
const EXTRAS = [extra('Festival bonus', '500'), extra('Night shift', '1000'), extra('Referral award', '1500')];

/** What is drawn: the text, its left side, how far down the page, its size. */
async function drawn(earnings, more = {}) {
  const calls = [];
  const spy = jest.spyOn(PDFPage.prototype, 'drawText').mockImplementation((text, o) => {
    calls.push({ text, x: o.x, down: Math.round((PAGE_H - o.y) * 10) / 10, size: o.size });
  });
  const bytes = await generateSalaryCertificatePDF({
    payslipId: 'KSC0001', salaryDate: '05 Dec 2026', employeeName: 'MADE UP PERSON', earnings, deductions: [], ...more,
  });
  spy.mockRestore();
  expect(bytes.length).toBeGreaterThan(1000);
  return calls;
}
const usual = USUAL.map((label, i) => ({ label, amount: i ? '0' : '30000' }));
const at = (calls, down) => calls.filter((c) => c.down === down).map((c) => c.text);

beforeAll(() => {
  global.fetch = jest.fn(async (url) => {
    const buf = fs.readFileSync(path.join(PUBLIC, decodeURIComponent(String(url).replace(/^\//, ''))));
    return { arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  });
});
afterAll(() => { delete global.fetch; });

test('three extras: each name with its amount beside it, between the last row and the total, none over another', async () => {
  const calls = await drawn([...usual, ...EXTRAS]);
  const names = EXTRAS.map((e) => calls.find((c) => c.text === e.label));
  names.forEach((name, i) => {
    expect(at(calls, name.down)).toEqual([EXTRAS[i].label, ['500', '1,000', '1,500'][i]]);
    expect(name.size).toBeGreaterThanOrEqual(7);
    expect(name.x).toBe(74); // under the printed names
    // Its capitals start below the row before, and it ends above "Total Earnings" (from 594 down).
    expect(name.down - name.size * 0.72).toBeGreaterThan(i ? names[i - 1].down : 570);
    expect(name.down + name.size * 0.22).toBeLessThan(594);
  });
});

test('the total earnings and the net pay rise by what the extras add up to', async () => {
  const totals = (calls) => [603, 637, 672].map((down) => at(calls, down));
  expect(totals(await drawn(usual))).toEqual([['30,000', '0'], ['30,000'], ['30,000']]);
  expect(totals(await drawn([...usual, ...EXTRAS]))).toEqual([['33,000', '0'], ['33,000'], ['33,000']]);
});

test('one extra is larger than one of three; a long name is cut before the amount', async () => {
  const calls = await drawn([...usual, extra('A name that is much too long for the space there is beside its amount', '10')]);
  const name = calls.find((c) => c.text.startsWith('A name'));
  expect(name).toMatchObject({ down: 580.7, size: 9 });
  expect(name.text).toMatch(/\.\.\.$/);
});

test('three is the most there is room for', () => {
  expect(MAX_EXTRA_EARNINGS).toBe(3);
});
