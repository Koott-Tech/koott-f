// Story 5.3, criterion 13: up to three named earnings of their own on the salary certificate.
// A certificate without them is pinned, draw call by draw call and byte by byte, in
// receiptPdfParity.test.js. The people here are made up.
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFPage, StandardFonts } from 'pdf-lib';
import { SALARY_EARNING_LABELS } from '@/lib/salaryCertificate';
import { EXTRA_NAME_MAX, MAX_EXTRA_EARNINGS, generateSalaryCertificatePDF } from '@/lib/salaryCertificatePdf';

const PUBLIC = path.resolve(__dirname, '../../../public');
const SHIFT = 7.83; // the template's page box starts this far above 0: things are seen that much lower
const SEEN_H = 842.25 + SHIFT;
// Where the Earnings panel is on the page as it is seen, measured on the template.
const PANEL = { left: 66.6, right: 273.7, top: 440.8, totalBar: 591.4 };
const extra = (label, amount) => ({ label, amount, custom: true });
const EXTRAS = [extra('Festival bonus', '500'), extra('Night shift', '1000'), extra('Referral award', '1500')];
const usual = SALARY_EARNING_LABELS.map((label, i) => ({ label, amount: i ? '0' : '30000' }));

/** What is drawn: each text with its left side, its baseline from the top as seen, its size; and the rectangles. */
async function drawn(earnings) {
  const texts = [];
  const boxes = [];
  const text = jest.spyOn(PDFPage.prototype, 'drawText').mockImplementation((t, o) => {
    texts.push({ text: t, x: o.x, down: SEEN_H - o.y, size: o.size });
  });
  const box = jest.spyOn(PDFPage.prototype, 'drawRectangle').mockImplementation((o) => {
    boxes.push({ left: o.x, right: o.x + o.width, top: SEEN_H - o.y - o.height, bottom: SEEN_H - o.y });
  });
  const bytes = await generateSalaryCertificatePDF({
    payslipId: 'KSC0001', salaryDate: '05 Dec 2026', employeeName: 'MADE UP PERSON', earnings, deductions: [],
  });
  text.mockRestore();
  box.mockRestore();
  expect(bytes.length).toBeGreaterThan(1000);
  // The Earnings list: names on the left of its panel, amounts on the right.
  const inList = texts.filter((t) => t.down > PANEL.top && t.down < PANEL.totalBar && t.x < PANEL.right);
  return { texts, boxes, names: inList.filter((t) => t.x < 80), amounts: inList.filter((t) => t.x >= 80) };
}

beforeAll(() => {
  global.fetch = jest.fn(async (url) => {
    const buf = fs.readFileSync(path.join(PUBLIC, decodeURIComponent(String(url).replace(/^\//, ''))));
    return { arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  });
});
afterAll(() => { delete global.fetch; });

test.each([1, 2, 3])('with %i of its own the whole list is drawn again: one size, even gaps, clear of the total', async (n) => {
  const { boxes, names, amounts } = await drawn([...usual, ...EXTRAS.slice(0, n)]);
  // The printed names are covered, inside the panel and without touching the Total bar.
  expect(boxes).toHaveLength(1);
  expect(boxes[0].left).toBeGreaterThan(PANEL.left);
  expect(boxes[0].right).toBeLessThan(PANEL.right);
  expect(boxes[0].top).toBeGreaterThan(PANEL.top);
  expect(boxes[0].bottom).toBeLessThan(PANEL.totalBar);

  expect(names.map((r) => r.text)).toEqual([...SALARY_EARNING_LABELS, ...EXTRAS.slice(0, n).map((e) => e.label)]);
  expect(amounts.map((r) => r.text)).toEqual(['30,000', ...Array(7).fill('0'), ...['500', '1,000', '1,500'].slice(0, n)]);
  expect(new Set([...names, ...amounts].map((r) => r.size))).toEqual(new Set([9]));
  const gaps = names.slice(1).map((r, i) => r.down - names[i].down);
  gaps.forEach((gap) => expect(gap).toBeCloseTo(gaps[0], 5));
  expect(gaps[0]).toBeGreaterThan(9 * 1.3); // more than a line's height: no two touch
  names.forEach((r, i) => expect(r.down).toBeCloseTo(amounts[i].down, 5));
  // The last one's tails (0.22 of its size) end well above the bar.
  expect(names.at(-1).down + 9 * 0.22).toBeLessThan(PANEL.totalBar - 5);
});

test.each(['250000', '12500000'])('the longest names keep clear of an amount of %s', async (amount) => {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  const long = ['Long service recognition pay', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWW'];
  expect(long.map((t) => t.length)).toEqual([EXTRA_NAME_MAX, EXTRA_NAME_MAX]);
  const { names, amounts } = await drawn([...usual, ...long.map((name) => extra(name, amount))]);
  names.forEach((r, i) => expect(r.x + font.widthOfTextAtSize(r.text, r.size)).toBeLessThan(amounts[i].x - 4));
  expect(names[8].text).toBe(long[0]); // whole, not cut
  expect(names[9].text).toMatch(/^W+\.\.\.$/);
});

test('one added and left empty is no earning: the certificate stays the usual one', async () => {
  const { boxes, names } = await drawn([...usual, extra('', ''), extra('  ', '')]);
  expect(boxes).toEqual([]);
  expect(names).toEqual([]); // the template's own print
});

test('the total earnings and the net pay rise by what the extras add up to', async () => {
  const totals = ({ texts }) => [603, 637, 672].map((down) => texts.filter((t) => Math.abs(t.down - down - SHIFT) < 0.01).map((t) => t.text));
  expect(totals(await drawn(usual))).toEqual([['30,000', '0'], ['30,000'], ['30,000']]);
  expect(totals(await drawn([...usual, ...EXTRAS]))).toEqual([['33,000', '0'], ['33,000'], ['33,000']]);
});

test('three is the most there is room for', () => {
  expect(MAX_EXTRA_EARNINGS).toBe(3);
});
