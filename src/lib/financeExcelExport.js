import writeXlsxFile from 'write-excel-file/browser';
import { sessionTypeText } from '@/lib/sessionTypeText';
import { sessionShares, WAITS_LABEL, waitsForRate } from '@/lib/payouts';

/*
 * The finance Excel exports, written with write-excel-file (story 13.7; it
 * replaced xlsx 0.18.5). The files keep what xlsx wrote: the same sheets,
 * headers, cell values and types, and column widths
 * (lib/__tests__/financeExcelExport.test.js compares them).
 */

const safeSheetName = (name) => String(name || 'Sheet')
  .replace(/[:\\/?*[\]]/g, ' ')
  .trim()
  .slice(0, 31) || 'Sheet';

const safeFilePart = (value) => String(value || 'export')
  .trim()
  .replace(/[^a-z0-9]+/gi, '-')
  .replace(/^-+|-+$/g, '')
  .toLowerCase() || 'export';

const labelFromMap = (map, key, fallback = '—') => {
  const normalized = String(key || '').toLowerCase();
  return map?.[normalized]?.label || String(key || fallback).replace(/_/g, ' ');
};

const autosizeColumns = (rows) => {
  if (!rows.length) return [];
  const headers = Object.keys(rows[0]);
  return headers.map((header) => {
    const maxLength = rows.reduce((max, row) => {
      const value = row?.[header] == null ? '' : String(row[header]);
      return Math.max(max, value.length);
    }, header.length);
    return { wch: Math.min(Math.max(maxLength + 2, 10), 42) };
  });
};

const formatBookedDate = (value) => {
  if (!value) return '';
  try {
    return new Date(value).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return value;
  }
};

// A width in characters as xlsx wrote it into the file: the character count
// plus 5 px of cell padding at a 6 px digit width, rounded to 1/256.
const fileWidth = (wch) => Math.round(((wch * 6 + 5) / 6) * 256) / 256;

// One sheet from row objects, as xlsx's json_to_sheet laid it out: a header row
// of every key in first-seen order, then one row per object.
const sheetFromObjects = (name, rows, widths) => {
  const headers = [];
  rows.forEach((row) => {
    Object.keys(row).forEach((key) => {
      if (!headers.includes(key)) headers.push(key);
    });
  });
  return {
    sheet: safeSheetName(name),
    data: headers.length ? [headers, ...rows.map((row) => headers.map((key) => row[key] ?? null))] : [],
    columns: widths.map(({ wch }) => ({ width: fileWidth(wch) })),
  };
};

// Written on the main thread, as xlsx did: the files are small, and a worker
// would need a blob: worker-src once the site has a Content-Security-Policy.
const writeFile = (sheets, filename) => writeXlsxFile(sheets, { worker: false }).toFile(filename);

const sheetWithNote = (name, rows) => {
  const sheetRows = rows.length ? rows : [{ Note: 'No rows for this export' }];
  return sheetFromObjects(name, sheetRows, autosizeColumns(sheetRows));
};

// /finance "Export to Excel": column widths in characters, in column order.
const SESSIONS_COLUMN_WIDTHS = [
  15, // Session ID
  12, // Date
  12, // Time
  20, // Client Name
  25, // Psychologist
  15, // Session Type
  12, // Status
  12, // Amount
  18, // Koott's share (upcoming)
  15, // Koott's share (paid)
  15, // Payment ID
];
// These two names differ only at the end, which a column of the width above would cut off.
const WIDTH_BY_NAME = { "Koott's share (upcoming) (₹)": 28, "Koott's share (paid) (₹)": 24 };

/** /finance "Export to Excel": one Sessions sheet of the rows the page built. */
export function exportFinanceSessionsToExcel(rows, filename) {
  const names = Object.keys(rows[0] ?? {});
  return writeFile(
    [sheetFromObjects('Sessions', rows, SESSIONS_COLUMN_WIDTHS.map((wch, i) => ({ wch: WIDTH_BY_NAME[names[i]] ?? wch })))],
    filename,
  );
}

export function exportFinanceRowsToExcel({
  rows,
  doctorName,
  filePrefix,
  dateFrom,
  dateTo,
  sourceStyleFor,
  payoutStyles,
  summary,
  totals,
  statusLabelFor,
}) {
  const normalizedRows = (rows || []).map((row, index) => {
    const isProfileRow = Object.prototype.hasOwnProperty.call(row, 'doctor_amount');
    const source = sourceStyleFor?.(row.source);
    const payoutStatus = row.payout_status || row.payoutStatus || 'not_due';
    return {
      'Sl. No.': index + 1,
      Date: row.session_date || '',
      Time: row.session_time || '',
      Client: row.client_name || '',
      'Client Email': row.client_email || '',
      Type: sessionTypeText(row),
      'First / Follow-up': row.session_sequence_label || (row.is_first_session || row.is_package_first_for_client ? 'First' : 'Follow-up'),
      Source: source?.label || row.source || '',
      'Payment Proof': row.payment_proof_url || '',
      // Use the SAME label the popup shows (a past-due "booked" session reads as "pending"),
      // otherwise the sheet disagreed with the screen it was exported from.
      'Session Status': String((statusLabelFor ? statusLabelFor(row) : row.status) || '').replace(/_/g, ' '),
      'Session Amount': Number(row.session_amount || 0),
      // Resolve by presence, not by row "shape": a row patched after an inline edit carries
      // BOTH field names, and the old isProfileRow guess could then read a different field
      // than the popup did — which is how the sheet ended up with different doctor amounts.
      'Doctor Commission': sessionShares(row).therapist ?? '—',
      'Company Commission': sessionShares(row).company ?? '—',
      'Booked Date': formatBookedDate(row.booked_at || row.booking_created_at || row.created_at),
      'Payout Status': [labelFromMap(payoutStyles, payoutStatus, payoutStatus), waitsForRate(row) && WAITS_LABEL].filter(Boolean).join(' · '),
      'Order ID': row.order_id || '',
      'Session ID': row.session_id || row.id || '',
    };
  });

  const summaryRows = [
    { Field: 'Doctor', Value: doctorName || 'Therapist' },
    { Field: 'Date From', Value: dateFrom || 'All' },
    { Field: 'Date To', Value: dateTo || 'All' },
    { Field: 'Rows Exported', Value: normalizedRows.length },
  ];
  Object.entries(summary || {}).forEach(([key, value]) => {
    summaryRows.push({
      Field: String(key).replace(/_/g, ' '),
      Value: typeof value === 'number' ? Number(value) : value,
    });
  });
  if (totals) {
    summaryRows.push(
      { Field: 'Total Session Amount', Value: Number(totals.amount || 0) },
      { Field: 'Total Doctor Commission', Value: totals.doctor === null ? '—' : Number(totals.doctor || 0) },
      { Field: 'Total Company Commission', Value: totals.company === null ? '—' : Number(totals.company || 0) },
    );
  }

  const rangePart = [dateFrom, dateTo].filter(Boolean).join('_to_') || 'all-dates';
  const filename = `${safeFilePart(filePrefix || doctorName || 'finance')}-${safeFilePart(rangePart)}.xlsx`;
  return writeFile([sheetWithNote('Summary', summaryRows), sheetWithNote('Sessions', normalizedRows)], filename);
}
