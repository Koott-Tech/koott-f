/**
 * The salary certificate PDF (Finance → Receipts): the fields filled in on the
 * "Salary Certificate.pdf" template in public/. Moved here unchanged from
 * src/app/finance/receipts/page.js (story 16.2), so the page has no PDF code
 * of its own; receiptPdfParity.test.js pins every draw call and the bytes.
 */
import { fmtReceipt, payoutReceiptDateStr } from '@/lib/payoutReceipt';

// Page height: 842.25 pts. pdf-lib uses y from BOTTOM.
// Coordinates below are y_bottom = page_height - yMax_from_top

/**
 * How many earnings of its own a certificate can have (`{ label, amount, custom: true }`; story 5.3).
 * The template prints the eight usual names, with no room under them. With an extra one the whole
 * Earnings list is drawn again: its panel's own colour over the printed names, then the eight names
 * and the extras, one size, evenly spaced, ending clear of the Total bar. Eleven rows
 * are as many as stay readable there.
 */
export const MAX_EXTRA_EARNINGS = 3;
/** The longest name the form takes; one of wide letters that would reach the amount is cut. */
export const EXTRA_NAME_MAX = 28;
/** What the template prints, in its order (SALARY_EARNING_LABELS are the same). */
const PRINTED_NAMES = [
  'Basic Pay', 'House Rent Allowance', 'Special Allowance', 'Travel Allowance',
  'Performance Incentive', 'Overtime Pay', 'Variable Pay', 'Statutory Bonus',
];
// Points from the top of the page as it is seen. The template's page box starts 7.83 above 0, so
// what is put at a height is seen that much lower; the rest of this file has it in its numbers.
const PAGE_SHIFT = 7.83;
const LIST = { left: 68, right: 273, top: 442, bottom: 590.5 }; // inside the Earnings panel, above the Total bar (591.4)
const LIST_FIRST = 453.5; // the first row's baseline
const LIST_LAST = 583.5; // the lowest the last one's can be
const LIST_GAP = 16; // about the printed rows' own spacing, which nine rows still have

export async function generateSalaryCertificatePDF(data) {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');

  const templateBytes = await fetch('/Salary Certificate.pdf').then(r => r.arrayBuffer());
  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPages()[0];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_H = 842.25;
  const DARK = rgb(0.01, 0.18, 0.12);
  const HEADER_TEXT = rgb(0.89, 1, 0.89);

  const put = (text, x, yFromTop, opts = {}) => {
    const { size = 10.5, color = DARK, f = font, align = 'left', maxWidth = null } = opts;
    let str = String(text ?? '').trim();
    if (!str) return;
    if (maxWidth) {
      while (str.length > 3 && f.widthOfTextAtSize(str, size) > maxWidth) {
        str = str.slice(0, -1);
      }
      if (str !== String(text ?? '').trim()) str = `${str.slice(0, -3)}...`;
    }
    let drawX = x;
    if (align === 'right') drawX = x - f.widthOfTextAtSize(str, size);
    if (align === 'center') drawX = x - (f.widthOfTextAtSize(str, size) / 2);
    page.drawText(str, { x: drawX, y: PAGE_H - yFromTop, size, font: f, color });
  };

  const fmtSalary = (value) => fmtReceipt(value, { decimals: false });
  const earnings = data.earnings || [];
  const deductions = data.deductions || [];
  const totalEarnings = earnings.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
  const totalDeductions = deductions.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
  const netPayable = totalEarnings - totalDeductions;

  put(data.payslipId, 428.7, 250, { size: 9.4, color: HEADER_TEXT, maxWidth: 96 });
  put(data.salaryDate || payoutReceiptDateStr(), 428.7, 271, { size: 9.4, color: HEADER_TEXT, maxWidth: 88 });

  put(data.employeeName, 130, 323, { size: 9.2, maxWidth: 157 });
  put(data.employeeLocation, 142, 341, { size: 9.2, maxWidth: 145 });
  put(data.employeeId, 112, 359, { size: 9.2, maxWidth: 100 });
  put(data.employeeContact, 138, 377, { size: 9.2, maxWidth: 149 });

  put(data.salaryPeriod, 369, 323, { size: 9.2, maxWidth: 137 });
  put(data.designation, 391, 341, { size: 9.2, maxWidth: 115 });
  put(data.workingDays, 373, 359, { size: 9.2, maxWidth: 45 });
  put(data.paymentMode, 391, 377, { size: 9.2, maxWidth: 115 });

  const rowYs = [451, 468, 485, 502, 519, 536, 553, 570];
  const usual = earnings.filter((row) => !row.custom).slice(0, 8);
  // One added in the form and left empty is no earning.
  const extras = earnings
    .filter((row) => row.custom && (String(row.label ?? '').trim() || parseFloat(row.amount)))
    .slice(0, MAX_EXTRA_EARNINGS);
  if (!extras.length) {
    usual.forEach((row, idx) => {
      put(row.amount === '' ? '' : fmtSalary(row.amount), 260, rowYs[idx], { size: 9.5, align: 'right' });
    });
  } else {
    page.drawRectangle({
      x: LIST.left, y: PAGE_H - (LIST.bottom - PAGE_SHIFT), width: LIST.right - LIST.left, height: LIST.bottom - LIST.top, color: rgb(0.902, 0.9922, 0.8588),
    });
    const rows = [...PRINTED_NAMES.map((label, idx) => ({ label, amount: usual[idx]?.amount ?? '' })), ...extras];
    const gap = Math.min(LIST_GAP, (LIST_LAST - LIST_FIRST) / (rows.length - 1));
    rows.forEach((row, idx) => {
      const y = LIST_FIRST - PAGE_SHIFT + gap * idx;
      const amount = row.amount === '' ? '' : fmtSalary(row.amount);
      put(row.label, 74.2, y, { size: 9, maxWidth: 260 - 74.2 - font.widthOfTextAtSize(amount, 9) - 8 });
      put(amount, 260, y, { size: 9, align: 'right' });
    });
  }
  deductions.slice(0, 7).forEach((row, idx) => {
    put(row.amount === '' ? '' : fmtSalary(row.amount), 491, rowYs[idx], { size: 9.5, align: 'right' });
  });

  put(fmtSalary(totalEarnings), 260, 603, { size: 10, f: boldFont, align: 'right' });
  put(fmtSalary(totalDeductions), 491, 603, { size: 10, f: boldFont, align: 'right' });
  put(fmtSalary(totalEarnings), 491, 637, { size: 10, align: 'right' });
  put(fmtSalary(totalDeductions), 491, 654, { size: 10, align: 'right' });
  put(fmtSalary(netPayable), 491, 672, { size: 10.5, f: boldFont, align: 'right' });

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

