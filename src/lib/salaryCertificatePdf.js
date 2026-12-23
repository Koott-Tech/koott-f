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
 * How many earnings of its own a certificate can have (`{ label, amount, custom: true }`; story
 * 5.3, production e56d3f4). The template prints the eight usual names; these go, name and amount,
 * in the space between the last of them (570) and the head of "Total Earnings" (594), where three
 * can still be read. Production drew them 17 points further left, outside the table, and lower.
 */
export const MAX_EXTRA_EARNINGS = 3;
const EXTRA_TOP = 569.5;
const EXTRA_BOTTOM = 591.7;
const NAME_X = 74; // where the printed names start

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
  earnings.filter((row) => !row.custom).slice(0, 8).forEach((row, idx) => {
    put(row.amount === '' ? '' : fmtSalary(row.amount), 260, rowYs[idx], { size: 9.5, align: 'right' });
  });
  const extras = earnings.filter((row) => row.custom).slice(0, MAX_EXTRA_EARNINGS);
  const gap = Math.min(11.2, (EXTRA_BOTTOM - EXTRA_TOP) / Math.max(1, extras.length));
  extras.forEach((row, idx) => {
    const y = EXTRA_TOP + gap * (idx + 1);
    const size = Math.min(9, gap - 0.4);
    put(row.label, NAME_X, y, { size, maxWidth: 140 });
    put(row.amount === '' ? '' : fmtSalary(row.amount), 260, y, { size, align: 'right' });
  });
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

