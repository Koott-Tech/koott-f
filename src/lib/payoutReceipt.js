/**
 * Payout receipt (freelancer / therapist): numbers, rows from a therapist's sessions, and the
 * PDF on the Koott letterhead. Shared by Finance → Receipts and Finance → Payouts (mark as
 * paid with receipt), so both produce the same receipt. Moved here unchanged from the
 * Receipts page.
 */

// ─── helpers ────────────────────────────────────────────────────────────────

export function fmtReceipt(n, { decimals = true } = {}) {
  const num = parseFloat(n) || 0;
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
}

/**
 * A receipt's three amounts, in whole paise: TDS rounded to the paisa, and what is left is paid.
 * The check against what koott-b saved, the previews and the PDF all use this one.
 */
export function receiptAmounts(rows, tdsPercent) {
  const subtotal = Math.round((rows || []).reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0) * 100);
  const typed = parseFloat(tdsPercent);
  const pct = Number.isFinite(typed) ? typed : 10;
  const tds = Math.round((subtotal * pct) / 100);
  return { subtotal: subtotal / 100, tdsPercent: pct, tds: tds / 100, total: (subtotal - tds) / 100 };
}

export function payoutReceiptDateStr(date = new Date()) {
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function generateReceiptNo(template) {
  const prefix = template === 'salaryCertificate' ? 'KSC' : 'KTP';
  const storageKey = 'koott_receipt_short_number_state';
  const fallback = () => `${prefix}${String(Math.floor(1000 + Math.random() * 9000)).padStart(4, '0')}`;

  if (typeof localStorage === 'undefined') return fallback();

  try {
    const state = JSON.parse(localStorage.getItem(storageKey) || '{}');
    const counters = state.counters && typeof state.counters === 'object' ? state.counters : {};
    const used = Array.isArray(state.used) ? state.used : [];
    let nextNumber = Math.max(parseInt(counters[prefix] || '122', 10) + 1, 1);
    let receiptNo = `${prefix}${String(nextNumber).padStart(4, '0')}`;

    while (used.includes(receiptNo)) {
      nextNumber += 1;
      receiptNo = `${prefix}${String(nextNumber).padStart(4, '0')}`;
    }

    const nextState = {
      counters: { ...counters, [prefix]: nextNumber },
      used: [receiptNo, ...used].slice(0, 500),
    };
    localStorage.setItem(storageKey, JSON.stringify(nextState));
    return receiptNo;
  } catch (e) {
    console.error('Error generating receipt number', e);
    return fallback();
  }
}

export function compactReceiptNo(value, template = 'payoutReceipt') {
  const prefix = template === 'salaryCertificate' ? 'KSC' : 'KTP';
  const cleaned = String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  if (/^(KTP|KSC)\d{1,6}$/.test(cleaned)) return cleaned;
  const digits = cleaned.replace(/\D/g, '').slice(-6);
  if (digits) return `${prefix}${digits.padStart(4, '0')}`;
  return `${prefix}${cleaned.replace(/^(KTP|KSC)/, '').slice(0, 6)}`;
}

export function safeFilePart(value = 'receipt') {
  return String(value || 'receipt')
    .trim()
    .replace(/[^\w.\-() ]+/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 80) || 'receipt';
}

export function pdfBytesToBase64(pdfBytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < pdfBytes.length; i += chunkSize) {
    const chunk = pdfBytes.slice(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function doctorDisplayName(doctor) {
  const name = [doctor?.first_name, doctor?.last_name].filter(Boolean).join(' ').trim();
  return name || doctor?.name || doctor?.email || 'Doctor';
}

export function normalizeDoctorRecipient(doctor) {
  return {
    id: `doctor:${doctor.id || doctor.email}`,
    psychologistId: doctor.id || '',
    type: 'doctor',
    name: doctorDisplayName(doctor),
    email: doctor.email || '',
    designation: doctor.designation || doctor.title || 'Consultant Psychologist',
    location: doctor.location || doctor.city || 'Calicut, India',
  };
}

/**
 * The first and last day of the receipt's month. Written from the month itself: turned into
 * UTC (toISOString), midnight in India is the day before, and both days came out one early.
 */
export function monthRangeFromDateRaw(dateRaw) {
  const { month, year } = monthYearFromDateRaw(dateRaw);
  const inMonth = `${year}-${String(month).padStart(2, '0')}`;
  return { dateFrom: `${inMonth}-01`, dateTo: `${inMonth}-${new Date(year, month, 0).getDate()}` };
}

export function monthYearFromDateRaw(dateRaw) {
  const d = dateRaw ? new Date(dateRaw) : new Date();
  const safe = isNaN(d) ? new Date() : d;
  return {
    month: safe.getMonth() + 1,
    year: safe.getFullYear(),
  };
}

export function classifySessionForReceipt(row) {
  const raw = `${row?.session_type || ''} ${row?.package_label || ''}`.toLowerCase();
  const isPackage = !!row?.is_package || raw.includes('package');
  const isCouple = !!row?.is_couple || raw.includes('couple') || raw.includes('cpl');
  const isFollowText = raw.includes('follow') || raw.includes('follow-up') || raw.includes('followup');

  if (isPackage) {
    const isPackageFollowUp = row?.is_package_first_for_client === false ||
      (parseInt(row?.package_session_number, 10) || 1) > 1 ||
      isFollowText;
    return {
      payoutType: isPackageFollowUp ? 'Package Follow Up' : 'Package First Session',
      salaryType: isPackageFollowUp ? 'Package Follow Up' : 'Package First Session',
    };
  }

  if (isCouple) {
    const isFollowUp = row?.is_first_session === false || isFollowText;
    return {
      payoutType: isFollowUp ? 'Couple Follow Up' : 'Couple First Session',
      salaryType: isFollowUp ? 'Couple Follow Up' : 'Couple First Session',
    };
  }

  const isFollowUp = row?.is_first_session === false || isFollowText;
  return {
    payoutType: isFollowUp ? 'Individual Follow Up' : 'Individual First Session',
    salaryType: isFollowUp ? 'Individual Follow Up' : 'Individual First Session',
  };
}

const RECEIPT_ROW_ORDER = [
  'Individual First Session',
  'Individual Follow Up',
  'Couple First Session',
  'Couple Follow Up',
  'Package First Session',
  'Package Follow Up',
];

/** Sessions grouped by type and rate, in the receipt's order. */
function groupReceiptSessions(sessions, { labelOf, priceOf }) {
  const grouped = new Map();
  sessions.forEach(row => {
    const label = labelOf(classifySessionForReceipt(row));
    const unitPrice = priceOf(row);
    const key = `${label}:${unitPrice}`;
    const current = grouped.get(key) || { label, count: 0, unitPrice, amount: 0 };
    current.count += 1;
    current.amount += unitPrice;
    grouped.set(key, current);
  });
  return [...grouped.values()].sort((a, b) =>
    RECEIPT_ROW_ORDER.indexOf(a.label) - RECEIPT_ROW_ORDER.indexOf(b.label) || b.unitPrice - a.unitPrice);
}

/**
 * The letterhead has room for six rows. More than that become one row a type (six
 * types at most), with no single rate, so no session drops out of the total.
 */
function fitReceiptRows(rows) {
  if (rows.length <= 6) return rows;
  const byType = new Map();
  rows.forEach(row => {
    const current = byType.get(row.label);
    if (!current) byType.set(row.label, { ...row });
    else Object.assign(current, { count: current.count + row.count, amount: current.amount + row.amount, unitPrice: '' });
  });
  return [...byType.values()];
}

/** The receipt's rows for exactly these payout sessions (the ones Mark as paid sends). */
export function buildReceiptRowsFromSessions(sessions) {
  const rows = groupReceiptSessions(sessions || [], {
    labelOf: (type) => type.payoutType,
    priceOf: (row) => parseFloat(row?.doctor_wallet ?? row?.doctor_amount ?? 0) || 0,
  }); // a ₹0 session has its row too: the numbers add up to the sessions that are paid
  return fitReceiptRows(rows).map(row => ({
    type: row.label,
    number: String(row.count),
    unitPrice: String(row.unitPrice),
    amount: String(Math.round(row.amount * 100) / 100),
  }));
}

export function buildReceiptRowsFromProfile(profile, template) {
  const payoutPendingTotal = Math.round(parseFloat(profile?.summary?.payout_pending || 0) || 0);
  const completed = (profile?.sessions || []).filter(row => {
    const status = String(row?.status || '').toLowerCase();
    const payoutStatus = String(row?.payout_status || '').toLowerCase();
    const doctorAmount = parseFloat(row?.doctor_amount || 0) || 0;
    // A no-show is paid too (story 5.5): the API says it is due with payout_status.
    const paysOut = status === 'completed' || (template === 'payoutReceipt' && ['no_show', 'noshow'].includes(status));
    return paysOut && payoutStatus === 'pending' && doctorAmount > 0;
  });
  const completedSubtotal = completed.reduce((sum, row) => sum + Math.round(parseFloat(row?.doctor_amount || 0) || 0), 0);
  let receiptSessions = completed;

  if (template === 'payoutReceipt' && payoutPendingTotal > 0 && completedSubtotal > payoutPendingTotal) {
    const overflow = completedSubtotal - payoutPendingTotal;
    const sums = new Map([[0, []]]);
    for (let idx = 0; idx < completed.length; idx += 1) {
      const amount = Math.round(parseFloat(completed[idx]?.doctor_amount || 0) || 0);
      const existing = [...sums.entries()];
      for (const [sum, indices] of existing) {
        const nextSum = sum + amount;
        if (nextSum > overflow || sums.has(nextSum)) continue;
        sums.set(nextSum, [...indices, idx]);
      }
      if (sums.has(overflow)) break;
    }
    const exclude = new Set(sums.get(overflow) || []);
    if (exclude.size > 0) {
      receiptSessions = completed.filter((_, idx) => !exclude.has(idx));
    }
  }

  const rows = groupReceiptSessions(receiptSessions, {
    labelOf: (type) => (template === 'payoutReceipt' ? type.payoutType : type.salaryType),
    priceOf: (row) => Math.round(parseFloat(row?.doctor_amount || 0) || 0),
  });

  if (template === 'payoutReceipt') {
    return fitReceiptRows(rows).map(row => ({
      type: row.label,
      number: String(row.count),
      unitPrice: String(row.unitPrice),
      amount: String(row.amount),
    }));
  }

  return rows.slice(0, 4).map(row => ({
    type: row.label,
    sessions: String(row.count),
    ratePerSession: String(row.unitPrice),
    amount: String(row.amount),
  }));
}

export function capPayoutReceiptRows(rows, capAmount) {
  const cap = Math.round(parseFloat(capAmount || 0) || 0);
  if (!cap || cap <= 0) return rows;

  let remaining = cap;
  return (rows || []).flatMap(row => {
    const amount = Math.round(parseFloat(row.amount || 0) || 0);
    if (!amount || remaining <= 0) return [];
    if (amount <= remaining) {
      remaining -= amount;
      return [row];
    }

    const unitPrice = Math.round(parseFloat(row.unitPrice || 0) || 0);
    const cappedAmount = remaining;
    remaining = 0;
    return [{
      ...row,
      number: unitPrice > 0 ? String(Math.max(1, Math.round(cappedAmount / unitPrice))) : row.number,
      amount: String(cappedAmount),
    }];
  });
}



export const DEFAULT_PAYOUT_RECEIPT_ROWS = [
  { type: 'Individual First Session', number: '1', unitPrice: '1250', amount: '1250' },
  { type: 'Individual Follow Up', number: '2', unitPrice: '900', amount: '1800' },
  { type: '', number: '', unitPrice: '', amount: '' },
  { type: '', number: '', unitPrice: '', amount: '' },
];

export const DEFAULT_PAYOUT_RECEIPT_TYPES = [
  'Individual First Session',
  'Individual Follow Up',
  'Couple First Session',
  'Couple Follow Up',
  'Package First Session',
  'Package Follow Up',
];

export const createDefaultPayoutReceiptData = () => ({
  receiptNo: '',
  dateRaw: new Date().toISOString().split('T')[0],
  date: payoutReceiptDateStr(),
  name: '',
  designation: 'Consultant Psychologist',
  location: 'Calicut, India',
  email: '',
  recipientEmail: '',
  tdsPercent: '10',
  payoutPendingCap: '',
  rows: DEFAULT_PAYOUT_RECEIPT_ROWS.map(r => ({ ...r })),
});

export async function generatePayoutReceiptPDF(data) {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');

  const templateBytes = await fetch('/Koott Letterhead - 2026 .pdf').then(r => r.arrayBuffer());
  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPages()[0];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_H = 842.25;
  const DARK = rgb(0.01, 0.22, 0.16);
  const WHITE = rgb(1, 1, 1);
  const HEADER_HEADING_COLOR = rgb(0.89, 1, 0.89);

  const put = (text, x, yFromTop, opts = {}) => {
    const { size = 12, color = DARK, f = font, align = 'left', maxWidth = null } = opts;
    let str = String(text || '').trim();
    if (!str) return;
    if (maxWidth) {
      while (str.length > 3 && f.widthOfTextAtSize(str, size) > maxWidth) {
        str = str.slice(0, -1);
      }
      if (str !== String(text || '').trim()) str = `${str.slice(0, -3)}...`;
    }
    let drawX = x;
    if (align === 'right') {
      drawX = x - f.widthOfTextAtSize(str, size);
    } else if (align === 'center') {
      drawX = x - (f.widthOfTextAtSize(str, size) / 2);
    }
    page.drawText(str, {
      x: drawX,
      y: PAGE_H - yFromTop,
      size,
      font: f,
      color,
    });
  };

  const rows = (data.rows || []).filter(row =>
    String(row.type || '').trim() ||
    String(row.number || '').trim() ||
    String(row.unitPrice || '').trim() ||
    String(row.amount || '').trim()
  );

  const { subtotal, tds, total } = receiptAmounts(rows, data.tdsPercent);

  // Therapist details block
  put(data.name, 78, 268, { size: 13.5, color: HEADER_HEADING_COLOR, maxWidth: 275 });
  put(data.designation, 78, 289, { size: 13, color: HEADER_HEADING_COLOR, maxWidth: 275 });
  put(data.location, 78, 310, { size: 13, color: HEADER_HEADING_COLOR, maxWidth: 275 });
  put(data.email, 78, 337, { size: 12, color: WHITE, maxWidth: 285 });
  put(compactReceiptNo(data.receiptNo, 'payoutReceipt') || data.receiptNo, 435, 261, { size: 10.5, color: HEADER_HEADING_COLOR, maxWidth: 96 });
  put(data.date || payoutReceiptDateStr(), 435, 282, { size: 12.5, color: HEADER_HEADING_COLOR, maxWidth: 100 });

  // Session table
  const given = (value) => String(value ?? '').trim() !== '';
  const denseRows = rows.length > 4;
  const rowYs = denseRows ? [428, 449, 470, 491, 512, 533] : [428, 454, 481, 508, 535, 562];
  rows.slice(0, rowYs.length).forEach((row, idx) => {
    const y = rowYs[idx];
    const number = parseFloat(row.number) || 0;
    const unitPrice = parseFloat(row.unitPrice) || 0;
    const amount = parseFloat(row.amount) || 0;
    put(row.type, 72, y, { size: denseRows ? 10.8 : 12.5, maxWidth: 190 });
    put(number ? fmtReceipt(number, { decimals: false }) : '', 295, y, { size: denseRows ? 10.8 : 12.5, align: 'center' });
    put(given(row.unitPrice) ? fmtReceipt(unitPrice, { decimals: false }) : '', 416, y, { size: denseRows ? 10.8 : 12.5, align: 'right' });
    put(given(row.amount) ? fmtReceipt(amount, { decimals: false }) : '', 522, y, { size: denseRows ? 10.8 : 12.5, align: 'right' });
  });

  // Totals block
  put(fmtReceipt(subtotal), 522, 545, { size: 12.5, align: 'right' });
  put(fmtReceipt(tds), 522, 572, { size: 12.5, align: 'right' });
  put(fmtReceipt(total), 522, 616, { size: 13.5, f: boldFont, align: 'right' });

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

/** Subtotal, TDS and amount paid — the same sums the receipt PDF prints. */
export function payoutReceiptTotals(data) {
  const rows = (data?.rows || []).filter((row) => String(row.type || '').trim() || String(row.amount || '').trim());
  return { rows, ...receiptAmounts(rows, data?.tdsPercent) };
}

/**
 * Receipt for one therapist's payout: the sessions being marked as paid, grouped
 * by type and rate. They are the same sessions the page sends, so the receipt's
 * subtotal is the amount in the dialog (story 5.5). financeApi is passed in so
 * this file has no app imports.
 */
export async function buildPayoutReceipt({ financeApi, psychologistId, sessions, doctor, receiptNo }) {
  // Only fills in the address; without it finance types one before sending.
  const doctorsRes = doctor?.email ? null : await financeApi.getPsychologists().catch(() => null);
  const list = doctorsRes?.data?.psychologists || doctorsRes?.data || [];
  const found = Array.isArray(list) ? list.find((d) => d.id === psychologistId) : null;
  const recipient = normalizeDoctorRecipient({ ...(found || {}), ...(doctor || {}), id: psychologistId });
  const rows = buildReceiptRowsFromSessions(sessions);
  return {
    ...createDefaultPayoutReceiptData(),
    name: recipient.name,
    email: recipient.email,
    recipientEmail: recipient.email,
    designation: recipient.designation,
    location: recipient.location,
    rows,
    receiptNo: receiptNo || generateReceiptNo('payoutReceipt'),
  };
}
