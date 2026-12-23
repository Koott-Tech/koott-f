/**
 * The payout screens' figures and the rules of Mark as paid (story 5.5, criteria
 * 4 and 8). Kept out of the page so each rule can be tested on its own.
 *
 * Due = `payout_status` 'pending': completed sessions and no-shows. 'not_due' is
 * still to be held.
 */
import { formatIstCalendarYmd } from '@/lib/istCalendarDates';
import { fmtReceipt, receiptAmounts } from '@/lib/payoutReceipt';
import { hasDateRangeBounds } from '@/lib/dateRangeBounds';

/** "All" in the picker has no dates: from before the first session to two years ahead, so sessions still to be held show as not due. */
const ALL_FROM = '2020-01-01';
const twoYearsAhead = (ymd) => `${Number(ymd.slice(0, 4)) + 2}-12-31`;

/** The picker's range as the API's dates, with the month and year the API before story 5.5 reads instead. */
export function payoutPeriod(range, now = new Date()) {
  const today = formatIstCalendarYmd(now);
  const bounded = hasDateRangeBounds(range);
  const dateFrom = bounded ? formatIstCalendarYmd(range.from) : null;
  const dateTo = bounded ? formatIstCalendarYmd(range.to) : null;
  const [year, month] = (dateFrom || today).split('-').map(Number);
  return {
    dateFrom, dateTo, month, year,
    pendingFrom: dateFrom || ALL_FROM,
    pendingTo: dateTo || twoYearsAhead(today),
  };
}

/** The query of a tab's list, or of one therapist opened in it (with their sessions). */
export function payoutQuery(tab, period, psychologistId) {
  const scope = psychologistId ? { psychologistId } : { listOnly: 'true' };
  if (tab === 'completed') {
    return {
      status: 'completed',
      ...(period.dateFrom && period.dateTo ? { dateFrom: period.dateFrom, dateTo: period.dateTo } : {}),
      ...scope,
    };
  }
  return {
    month: period.month,
    year: period.year,
    dateFrom: period.pendingFrom,
    dateTo: period.pendingTo,
    ...scope,
  };
}

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
/** To the paisa, and never −0 (which would print as "-0.00"). */
export const paise = (n) => Math.round(n * 100) / 100 || 0;

/** What a row pays, or null when the answer has no amount (the old API's pending list): never ₹0 for "unknown". */
export function payoutAmount(row, tab) {
  if (!row) return null;
  return num(tab === 'pending' ? row.pending_payout_amount ?? row.total_doctor_wallet : row.total_doctor_wallet);
}

/** A row's sessions that belong to its amount: the due ones on Pending, the paid ones on Completed. */
const amountSessions = (row, tab) => num(tab === 'pending' ? row?.completed_sessions ?? row?.total_sessions : row?.total_sessions);

const sumOrNull = (values) => (values.some((v) => v == null) ? null : paise(values.reduce((a, b) => a + b, 0)));

/** A tab's badge and cards. `rows` null = not loaded: every figure is null. */
export function payoutTotals(rows, tab) {
  if (!rows) return { count: null, amount: null, sessions: null };
  return {
    count: rows.length,
    amount: sumOrNull(rows.map((r) => payoutAmount(r, tab))),
    sessions: sumOrNull(rows.map((r) => amountSessions(r, tab))),
  };
}

const sessionIdOf = (s) => s?.session_id || s?.id || null;
export const therapistAmount = (s) => Number(s?.doctor_wallet ?? s?.doctor_amount ?? 0) || 0;

/** Exactly what Mark as paid will settle: the due sessions, their ids, and their count and amount. */
export function sessionsToPay(row) {
  const seen = new Set();
  const sessions = (row?.session_details || []).filter((s) => {
    const id = sessionIdOf(s);
    if (!id || seen.has(id) || String(s.payout_status || '').toLowerCase() !== 'pending') return false;
    seen.add(id);
    return true;
  });
  return {
    sessions,
    sessionIds: sessions.map(sessionIdOf),
    count: sessions.length,
    amount: paise(sessions.reduce((sum, s) => sum + therapistAmount(s), 0)),
  };
}

export function markPaidBody({ psychologistId, toPay, period, receiptNo }) {
  return {
    psychologist_id: psychologistId,
    sessionIds: toPay.sessionIds,
    dateFrom: period.dateFrom,
    dateTo: period.dateTo,
    month: period.month,
    year: period.year,
    ...(receiptNo ? { receipt_no: receiptNo } : {}),
  };
}

/** Can a pending row be marked at all? Its amount may be unknown (old API), the dialog then reads it. */
export function canMarkPaid(row) {
  if (typeof row?.can_mark_paid === 'boolean') return row.can_mark_paid;
  return (payoutAmount(row, 'pending') || 0) > 0;
}

/**
 * It may have worked all the same: no answer, a time-out, a gateway's own error (502, 504), or an
 * answer that can't be read. koott-b's own refusal always says `success: false`.
 */
export const noClearAnswer = (error) => error?.body?.success !== false
  && (!error?.status || error.status === 408 || error.status >= 500 || error.code === 'invalid_json');

/**
 * What the page does when marking did not work. `dialog`:
 *   'keep'    nothing changed: the dialog stays for another try;
 *   'reread'  the sessions changed: the dialog stays and reads them again;
 *   'close'   the dialog goes, both lists are read again first.
 * `reload`: read both lists again. `unknown`: it may have been saved all the same.
 */
export function markPaidRefusal(error) {
  const status = error?.status;
  const code = error?.code;
  const message = error?.message || 'Failed to mark payout as paid. Please try again.';
  if (code === 'PAYOUT_BUSY') return { message, dialog: 'keep', reload: false };
  if (code === 'PAYOUT_CHANGED') return { message, dialog: 'reread', reload: true };
  if (code === 'DATABASE_UPDATE_NEEDED' || status === 400 || status === 401 || status === 403) return { message, dialog: 'keep', reload: false };
  if (noClearAnswer(error)) {
    return {
      message: 'No answer came back, so the payout may or may not have been saved. Check the Completed tab before you try again.',
      dialog: 'close',
      reload: true,
      unknown: true,
    };
  }
  // ALREADY_PAID, NOTHING_TO_PAY, a 500, and anything unknown.
  return { message, dialog: 'close', reload: true };
}

const inPaise = (n) => { const v = num(n); return v == null ? null : Math.round(v * 100); };

/** The figures a receipt states: how many sessions it is for, and its three amounts. */
export function receiptFigures({ count, amount, tdsPercent = 10 }) {
  const { subtotal, tds, total } = receiptAmounts([{ amount }], tdsPercent);
  return { session_count: count, total_doctor_wallet: subtotal, tds_amount: tds, net_payout: total };
}

const figure = (n) => (n == null || n === '' ? 'not given' : `₹${fmtReceipt(n)}`);
/** Such figures as text, ours or koott-b's. A count or an amount before TDS that is missing is left out. */
export const figuresInWords = (f) => [
  f?.session_count != null && `${f.session_count} ${Number(f.session_count) === 1 ? 'session' : 'sessions'}`,
  f?.total_doctor_wallet != null && `${figure(f.total_doctor_wallet)} before TDS`,
  `TDS ${figure(f?.tds_amount)}`,
  `paid ${figure(f?.net_payout)}`,
].filter(Boolean).join(', ');

/**
 * Does Mark as paid's answer say what the receipt says? In whole paise. TDS and the amount paid must
 * be there. The API before story 5.5 does not send the count and the amount before TDS: they count
 * only when they are there.
 */
export function receiptMatches(figures, saved) {
  const same = (key) => inPaise(saved?.[key]) != null && inPaise(saved[key]) === inPaise(figures[key]);
  return same('tds_amount') && same('net_payout')
    && ['session_count', 'total_doctor_wallet'].every((key) => saved[key] == null || same(key));
}

/**
 * After Mark as paid without a receipt: '' when koott-b saved what the dialog showed, else what to
 * say. TDS and the amount paid must be the dialog's; a count that is missing is only not repeated.
 */
export function savedDiffers(toPay, saved) {
  const shown = receiptFigures({ count: toPay.count, amount: toPay.amount });
  const paid = 'The payout is marked as paid; do not mark it again.';
  if (!receiptMatches(shown, saved)) return `${paid} What was saved differs from the dialog. In the dialog: ${figuresInWords(shown)}. Saved: ${figuresInWords(saved)}.`;
  return '';
}

/**
 * What is wrong with a row's three typed amounts, or '' when they can be saved. Koott's share may be
 * below 0 (a package sold for less than its therapist's rate) but not above the session's amount:
 * the therapist would be left below ₹0.
 */
export function amountsProblem({ session_amount, doctor_amount, company_amount }) {
  const [amount, therapist, share] = [session_amount, doctor_amount, company_amount].map(num);
  if (amount == null || amount < 0 || therapist == null || share == null) return 'Enter valid amount values before saving';
  if (share > amount) return `Commission cannot exceed session amount (₹${amount})`;
  return paise(amount - share) === paise(therapist) ? '' : 'The therapist’s amount and Koott’s share must add up to the session amount.';
}

const CLOSED = { cancelled: 'cancelled', canceled: 'cancelled', refunded: 'refunded' };

/**
 * What an edited finance row sends to PUT /finance/sessions/:id/commission: { body }, or { problem }
 * when nothing may be sent, or neither when there is nothing for that address (a change of only the
 * session's status). `typed` and `loaded` are { session_amount, doctor_amount, company_amount };
 * `payoutStatus` and `sequence` only when they were changed.
 *
 * koott-b works the therapist's amount out as session amount less Koott's share, so the session
 * amount always goes along: left out, today's API takes the stored price, ₹0 on a package's
 * follow-up. `doctor_wallet` is what the person saw typed; koott-b refuses when it is not that.
 * A row whose amounts do not add up can't be saved as shown: a cancelled or refunded session (price,
 * ₹0, ₹0), and in today's API a package's first session with the whole price.
 */
export function commissionEdit(typed, loaded, { status, payoutStatus, sequence } = {}) {
  const [amount, therapist, share] = ['session_amount', 'doctor_amount', 'company_amount'].map((key) => num(loaded[key]));
  // An emptied box is a change too.
  const moneyChanged = ['session_amount', 'doctor_amount', 'company_amount'].some((key) => num(typed[key]) !== num(loaded[key]));
  if (!moneyChanged && !payoutStatus && !sequence) return {};

  const closed = CLOSED[String(status || '').toLowerCase()];
  if (closed && (moneyChanged || sequence || payoutStatus === 'paid')) {
    return { problem: `This session is ${closed}, so nothing is paid for it. Change its status first.` };
  }
  const unknown = therapist == null || share == null; // no split to check yet
  if (!closed && !unknown && paise(amount - share) !== paise(therapist)) {
    return { problem: 'The amounts of this session don’t add up, so they can’t be changed here.' };
  }
  const problem = moneyChanged && amountsProblem(typed);
  if (problem) return { problem };
  return {
    body: {
      commission_amount: num(typed.company_amount),
      session_amount: num(typed.session_amount),
      ...(moneyChanged ? { doctor_wallet: num(typed.doctor_amount) } : {}),
      ...(payoutStatus ? { payout_status: payoutStatus } : {}),
      ...(sequence ? { session_sequence: sequence } : {}),
    },
  };
}
