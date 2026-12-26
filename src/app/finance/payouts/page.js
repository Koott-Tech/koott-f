'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { RiCloseLine, RiDeleteBinLine, RiDownloadLine, RiFileTextLine, RiLoader4Line, RiMore2Fill, RiPencilLine, RiSave3Line, RiSearchLine, RiWallet3Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { useRouter } from 'next/navigation';
import { Eye, Check, User, Loader2, CheckCircle } from 'lucide-react';
import PayoutReceiptPreview from '@/components/finance/PayoutReceiptPreview';
import { generateReceiptNo } from '@/lib/payoutReceipt';
import { financeApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import DateRangePicker from '@/components/admin/kit/RangePresetPicker';
import { istCalendarMonthBounds } from '@/lib/istCalendarDates';
import { amountBoxes, commissionEdit, canMarkPaid, heldWithoutRate, knownSum, laterWithoutRate, markPaidBody, markPaidRefusal, payoutAmount, payoutPeriod, payoutQuery, payoutTotals, savedDiffers, sessionShares, sessionsToPay, shownTotals, typeAmount, waitingInWords, waitsForRate } from '@/lib/payouts';
import { WaitingNote, WaitsLabel } from '@/components/finance/WaitsForRate';
import { sayPriceBack } from '@/lib/priceBack';
import { sessionChanged } from '@/lib/sessionEdit';
import RateReason from '@/components/finance/RateReason';
import { sessionTypeText } from '@/lib/sessionTypeText';
import LoadError from '@/components/finance/LoadError';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/admin/kit/RowMenu';
import { CARD, FIELD, FIELD_SM, FinancePage, PageSpinner, TABLE, TableScroll } from '@/components/finance/financeUi';
import { Tabs, TabList, Tab } from '@/components/board/base/tabs/tabs';
import { EmptyState, StatCard } from '@/components/admin/kit';

const inr = (n) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A share that is not known is a dash, never ₹0.00. */
const share = (n) => (n == null ? '—' : inr(n));

/** An amount in a card or a row; a dash when it is not known, never ₹0. */
const rupees = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);

const fmtDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return d;
  }
};

const fmtTime = (t) => {
  if (!t) return '';
  const [hh, mm] = String(t).split(':');
  const h = parseInt(hh, 10);
  if (Number.isNaN(h)) return t;
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 === 0 ? 12 : h % 12}:${mm || '00'} ${ampm}`;
};

const fmtBookedDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return d;
  }
};

/**
 * Status to SHOW. A session whose scheduled time has passed but that the therapist hasn't
 * marked completed reads as "pending" (awaiting completion) rather than "booked" — the same
 * rule the admin bookings page applies, so both screens agree. Display-only.
 */
function displaySessionStatus(row) {
  const st = String(row?.status || '').toLowerCase();
  if (!['booked', 'scheduled', 'confirmed', 'rescheduled', 'reschedule_requested'].includes(st)) return st;
  const date = row?.session_date || row?.scheduled_date;
  if (!date) return st;
  const [y, m, d] = String(date).split('-').map(Number);
  const [hh = 0, mm = 0, ss = 0] = String(row?.session_time || row?.scheduled_time || '0:0:0').split(':').map(Number);
  if (!y || !m || !d) return st;
  const startMs = Date.UTC(y, m - 1, d, hh, mm, ss) - 5.5 * 3600 * 1000; // IST wall-clock → UTC
  return startMs <= Date.now() ? 'pending' : st;
}

const STATUS_STYLES = {
  completed: 'bg-accent-100 text-accent-700',
  pending: 'bg-status-yellow-background text-status-yellow-text',
  booked: 'bg-accent-100 text-accent-700',
  rescheduled: 'bg-background-tertiary-default text-text-secondary',
  no_show: 'bg-status-yellow-background text-status-yellow-text',
  noshow: 'bg-status-yellow-background text-status-yellow-text',
  cancelled: 'bg-status-rose-background text-status-rose-text',
  refunded: 'bg-status-rose-background text-text-destructive',
  on_hold: 'bg-background-tertiary-default text-text-secondary',
};

const PAYOUT_STYLES = {
  paid: { cls: 'bg-accent-100 text-accent-700', label: 'Paid' },
  pending: { cls: 'bg-status-yellow-background text-status-yellow-text', label: 'Pending' },
  not_due: { cls: 'bg-background-tertiary-default text-text-secondary', label: 'Not due' },
  void: { cls: 'bg-status-rose-background text-text-destructive', label: 'Void' },
};

const SOURCE_STYLES = {
  admin: { cls: 'bg-status-cyan-background text-status-cyan-text', label: 'Admin' },
  admin_manual: { cls: 'bg-status-cyan-background text-status-cyan-text', label: 'Admin' },
  razorpay: { cls: 'bg-accent-100 text-accent-700', label: 'Razorpay' },
  platform: { cls: 'bg-accent-100 text-accent-700', label: 'Razorpay' },
  koott: { cls: 'bg-accent-100 text-accent-700', label: 'Razorpay' },
};

const EDITABLE_SESSION_STATUSES = [
  { value: 'completed', label: 'Completed' },
  { value: 'booked', label: 'Booked' },
  // Some rows carry a literal 'pending' status. Without an option for it the <select> fell
  // back to its first entry ("Completed") when such a row was edited, so saving any other
  // field silently marked the session complete.
  { value: 'pending', label: 'Pending' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'reschedule_requested', label: 'Reschedule Requested' },
  { value: 'no_show', label: 'No Show' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
];

const sourceStyleFor = (source) => {
  const key = String(source || 'razorpay').toLowerCase();
  return SOURCE_STYLES[key] || {
    cls: key.includes('admin') ? SOURCE_STYLES.admin.cls : SOURCE_STYLES.razorpay.cls,
    label: key.includes('admin') ? 'Admin' : 'Razorpay',
  };
};

function FinanceToast({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="fixed right-4 top-4 z-[70] flex items-center gap-2 rounded-xl border border-accent-200 bg-background-full px-4 py-3 text-body-regular font-medium text-accent-700 shadow-lg" role="status">
      <CheckCircle className="h-4 w-4 text-accent-700" />
      <span>{message}</span>
      <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Close notification" onClick={onClose} />
    </div>
  );
}

const NOT_LOADED = { rows: null, loading: true, error: '' };
const LIST_NAME = { pending: 'Pending payouts', completed: 'Completed payouts' };
/** A therapist who is no longer in the open tab's list. */
const NOTHING_LEFT = {
  session_details: [], total_sessions: 0, profile_total_sessions: 0, completed_sessions: 0, pending_payout_amount: 0, total_doctor_wallet: 0,
  total_company_commission: 0, profile_company_earnings: 0, profile_payout_not_due: 0, waiting_sessions: 0, payout_state: 'not_due',
};

export default function FinancePayouts() {
  const { user, isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const everLoaded = useRef(false);
  // Each tab's list: rows null = not loaded, and then no figure of it is shown.
  const [lists, setLists] = useState({ pending: NOT_LOADED, completed: NOT_LOADED });
  const listSeq = useRef({ pending: 0, completed: 0 });
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const detailSeq = useRef(0);
  const [activeTab, setActiveTab] = useState('pending');
  // Mark as paid: the therapist, then their sessions as just read, which alone
  // decide the count, the amount and the ids that are sent.
  const [payoutToMark, setPayoutToMark] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false); // receipt step of Mark as Paid
  const [markDetail, setMarkDetail] = useState(null);
  const [markReadError, setMarkReadError] = useState('');
  const [markError, setMarkError] = useState('');
  const [marking, setMarking] = useState(false);
  const markingRef = useRef(false);
  const markSeq = useRef(0);
  const receiptNos = useRef({}); // one receipt number per payout (its therapist and sessions), however often it is tried
  const [receiptNo, setReceiptNo] = useState('');
  const [notice, setNotice] = useState('');
  const [editingDetailRowId, setEditingDetailRowId] = useState(null);
  const [detailEditValues, setDetailEditValues] = useState({ session_amount: '', doctor_amount: '', company_amount: '', status: '', payout_status: '', session_sequence: '' });
  const [savingDetailRowId, setSavingDetailRowId] = useState(null);
  const [deletingDetailRowId, setDeletingDetailRowId] = useState(null);
  const [doctorSearch, setDoctorSearch] = useState('');
  const [detailClientSearch, setDetailClientSearch] = useState('');
  const [financeToast, setFinanceToast] = useState('');

  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));
  const period = useMemo(() => payoutPeriod(dateRange), [dateRange]);
  // What is read after a wait is read for the range on screen then, not the one it started with.
  const periodRef = useRef(period);
  useEffect(() => { periodRef.current = period; }, [period]);
  const [markPeriod, setMarkPeriod] = useState(null); // the open dialog's own dates
  const toPay = useMemo(() => sessionsToPay(markDetail), [markDetail]);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) {
        router.push('/');
        return;
      }
      
      if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) {
        router.push('/');
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated, hasRole, router]);

  // Reload both lists when the date range changes. The last range's figures go first.
  useEffect(() => {
    if (!authLoading && (hasRole('finance') || hasRole('admin') || hasRole('superadmin')) && dateRange) {
      setNotice('');
      loadLists();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, authLoading]);

  useEffect(() => {
    if (!financeToast) return undefined;
    const timeout = setTimeout(() => setFinanceToast(''), 1800);
    return () => clearTimeout(timeout);
  }, [financeToast]);

  const readPayouts = async (tab, psychologistId, dates = periodRef.current) => {
    const query = payoutQuery(tab, dates, psychologistId);
    // `fresh`: never an answer that was asked for before a payout was saved.
    const res = tab === 'completed'
      ? await financeApi.getDoctorPayouts(query, { fresh: true })
      : await financeApi.getPendingPayouts(query, { fresh: true });
    return res.data?.payouts || [];
  };

  /** Read one tab's list. `keep`: leave the rows on screen meanwhile. Only the newest answer counts. */
  const loadList = async (tab, { keep = false } = {}) => {
    listSeq.current[tab] += 1;
    const seq = listSeq.current[tab];
    setLists((prev) => ({ ...prev, [tab]: { rows: keep ? prev[tab].rows : null, loading: true, error: '' } }));
    let next;
    try {
      next = { rows: await readPayouts(tab), loading: false, error: '' };
    } catch {
      next = { rows: null, loading: false, error: `${LIST_NAME[tab]} could not be loaded. Please try again.` };
    }
    if (listSeq.current[tab] === seq) setLists((prev) => ({ ...prev, [tab]: next }));
  };

  const loadLists = (options) => Promise.all([loadList('pending', options), loadList('completed', options)]);

  /** One therapist with their sessions, or null when the tab no longer has them. */
  const readTherapist = async (tab, psychologistId, dates) =>
    (await readPayouts(tab, psychologistId, dates)).find((p) => p.psychologist_id === psychologistId) || null;

  /** The open therapist's sessions, from the same address as the list, so the two agree. */
  const loadDetail = async (payout, { keep = false } = {}) => {
    detailSeq.current += 1;
    const seq = detailSeq.current;
    setDetailError('');
    setDetailLoading(!keep);
    if (!keep) setSelectedPayout({ ...payout, session_details: [] });
    try {
      const full = await readTherapist(activeTab, payout.psychologist_id);
      if (detailSeq.current !== seq) return;
      setSelectedPayout((prev) => (prev ? { ...prev, ...(full || NOTHING_LEFT) } : prev));
    } catch (err) {
      if (detailSeq.current !== seq) return;
      setSelectedPayout((prev) => (prev ? { ...prev, session_details: [] } : prev));
      setDetailError(`The sessions could not be loaded: ${err?.message || 'please try again.'}`);
    } finally {
      if (detailSeq.current === seq) setDetailLoading(false);
    }
  };

  const handleViewDetails = (payout) => {
    setDetailClientSearch('');
    if (payout?.psychologist_id) loadDetail(payout);
  };

  const closeDetail = () => {
    detailSeq.current += 1;
    setSelectedPayout(null);
    setDetailError('');
    setDetailClientSearch('');
  };

  const startEditDetailRow = (row) => {
    setEditingDetailRowId(row.session_id || row.id);
    setDetailEditValues({
      ...amountBoxes(row),
      status: String(row.status || 'booked').toLowerCase(),
      payout_status: String(row.payout_status || row.payment_status || 'pending').toLowerCase() === 'paid' ? 'paid' : 'pending',
      session_sequence: (row.session_sequence || (row.is_first_session || row.is_package_first_for_client ? 'first' : 'followup')),
    });
  };

  const cancelEditDetailRow = () => {
    setEditingDetailRowId(null);
    setDetailEditValues({ session_amount: '', doctor_amount: '', company_amount: '', status: '', payout_status: '', session_sequence: '' });
  };

  const updateDetailEditValue = (field, value) => {
    setDetailEditValues(typeAmount(detailEditValues, field, value));
  };

  const saveDetailRow = async (row) => {
    const rowId = row.session_id || row.id;
    if (!rowId) return;
    const originalPayoutStatus = String(row.payout_status || row.payment_status || 'pending').toLowerCase() === 'paid' ? 'paid' : 'pending';
    const nextPayoutStatus = detailEditValues.payout_status || originalPayoutStatus;
    const payoutStatusChanged = nextPayoutStatus !== originalPayoutStatus;
    const originalSequence = row.session_sequence || (row.is_first_session || row.is_package_first_for_client ? 'first' : 'followup');
    const sequenceChanged = detailEditValues.session_sequence && detailEditValues.session_sequence !== originalSequence;
    const { problem, body } = commissionEdit(detailEditValues, amountBoxes(row), {
      status: row.status,
      waitReason: row.wait_reason,
      payoutStatus: payoutStatusChanged ? nextPayoutStatus : undefined,
      sequence: sequenceChanged ? detailEditValues.session_sequence : undefined,
    });
    if (problem) {
      alert(problem);
      return;
    }
    const statusChanged = detailEditValues.status && detailEditValues.status !== String(row.status || 'booked').toLowerCase();
    if (!body && !statusChanged) { cancelEditDetailRow(); return; }

    let amountsSaved = false;
    try {
      setSavingDetailRowId(rowId);
      const response = body ? await financeApi.updateSessionCommission(rowId, body) : { success: true };
      // The response was previously never checked, so a rejected save still patched the table
      // and looked "saved" — until a refresh showed the old value. Fail loudly instead.
      if (!response?.success) {
        throw new Error(response?.message || response?.error || 'Server rejected the commission update');
      }
      amountsSaved = Boolean(body);
      if (statusChanged) {
        const statusRes = await financeApi.updateSession(rowId, { status: detailEditValues.status, status_was: row.status });
        if (statusRes && statusRes.success === false) throw new Error(statusRes.message || 'The status could not be changed.');
        sayPriceBack(statusRes?.data);
      }
      // The saved values at once, as koott-b answers them; the totals come with the read below.
      const { session_amount, commission_amount, doctor_wallet } = response.data || {};
      const saved = [session_amount, commission_amount, doctor_wallet].some((v) => v == null)
        ? {}
        : { session_amount: Number(session_amount), company_commission: Number(commission_amount), doctor_wallet: Number(doctor_wallet), rate_reason: null, waits_for_rate: false, wait_reason: null }; // the reason was for the old amount
      setSelectedPayout((prev) => (prev ? {
        ...prev,
        session_details: (prev.session_details || []).map((session) => ((session.session_id || session.id) !== rowId ? session : {
          ...session,
          ...saved,
          status: detailEditValues.status || session.status,
        })),
      } : prev));
      cancelEditDetailRow();
      if (!payoutStatusChanged) setFinanceToast('Session finance values updated');
      else {
        setFinanceToast(nextPayoutStatus === 'paid'
          ? 'Session marked as paid — moved to Completed'
          : 'Session moved back to Pending');
      }
      loadDetail(selectedPayout, { keep: true });
      loadLists({ keep: true });
    } catch (error) {
      console.error('Failed to update payout detail row:', error);
      const message = `${amountsSaved ? 'The amounts are saved, but not the status. ' : ''}${error?.message || 'Failed to update session finance values'}`;
      let reload = amountsSaved;
      if (!sessionChanged(error)) alert(message);
      else if (window.confirm(`${message}\n\nReload this session now?`)) {
        cancelEditDetailRow();
        reload = true;
      }
      if (reload) {
        loadDetail(selectedPayout, { keep: true });
        loadLists({ keep: true });
      }
    } finally {
      setSavingDetailRowId(null);
    }
  };

  const deleteDetailRow = async (row) => {
    const rowId = row.session_id || row.id;
    if (!rowId) return;

    const clientLabel = row.client_name ? ` for ${row.client_name}` : '';
    const confirmed = window.confirm(`Delete this session${clientLabel}? This cannot be undone from this screen.`);
    if (!confirmed) return;

    try {
      setDeletingDetailRowId(rowId);
      const response = await financeApi.deleteSession(rowId);
      if (response?.success === false) throw new Error(response.message || 'Failed to delete session');

      if (editingDetailRowId === rowId) cancelEditDetailRow();
      setSelectedPayout((prev) => (prev ? {
        ...prev,
        session_details: (prev.session_details || []).filter((session) => (session.session_id || session.id) !== rowId),
      } : prev));
      setFinanceToast('Session deleted');
      loadDetail(selectedPayout, { keep: true });
      loadLists({ keep: true });
    } catch (error) {
      console.error('Failed to delete payout detail row:', error);
      alert(error?.message || 'Failed to delete session');
      if (error?.code === 'SESSION_CHANGED') { // somebody else changed it: what is on screen is old
        loadDetail(selectedPayout, { keep: true });
        loadLists({ keep: true });
      }
    } finally {
      setDeletingDetailRowId(null);
    }
  };

  /** Read the therapist's sessions for the dialog. Nothing can be confirmed until they are in. */
  const readForMarking = async (payout, dates) => {
    markSeq.current += 1;
    const seq = markSeq.current;
    setMarkDetail(null);
    setMarkReadError('');
    try {
      const full = await readTherapist('pending', payout.psychologist_id, dates);
      if (markSeq.current === seq) setMarkDetail(full || NOTHING_LEFT);
    } catch (err) {
      if (markSeq.current === seq) setMarkReadError(`The sessions to pay could not be loaded: ${err?.message || 'please try again.'}`);
    }
  };

  const handleMarkAsPaidClick = (payout) => {
    setNotice('');
    setMarkError('');
    setPayoutToMark(payout);
    setMarkPeriod(period);
    setShowConfirmModal(true);
    readForMarking(payout, period);
  };

  const closeMarking = () => {
    markSeq.current += 1;
    setShowConfirmModal(false);
    setShowReceiptPreview(false);
    setPayoutToMark(null);
    setMarkDetail(null);
    setMarkReadError('');
    setMarkError('');
  };

  const handleCancelMarkAsPaid = () => { if (!markingRef.current) closeMarking(); };

  const openReceiptPreview = () => {
    const key = [payoutToMark.psychologist_id, ...toPay.sessionIds].join();
    receiptNos.current[key] = receiptNos.current[key] || generateReceiptNo('payoutReceipt');
    setReceiptNo(receiptNos.current[key]);
    setMarkError('');
    setShowConfirmModal(false);
    setShowReceiptPreview(true);
  };

  /** koott-b's figures. Unless they are the dialog's, they stay on the page, not in a passing message. */
  const markedAsPaid = (paid) => {
    const differs = savedDiffers(toPay, paid);
    closeMarking();
    if (differs) { setNotice(differs); return; }
    const count = paid.session_count;
    setFinanceToast(`Marked as paid: ${rupees(paid.total_doctor_wallet ?? toPay.amount)}${count == null ? '' : ` for ${count} ${count === 1 ? 'session' : 'sessions'}`}`);
  };

  /**
   * Settle exactly the sessions the dialog shows. The page stays on Pending. A
   * second tap while one is on its way sends nothing. With `forReceipt` the
   * receipt step is open: it is e-mailed only after this has worked, so on
   * success the step stays, and every failure says that nothing was e-mailed.
   */
  const runMarkAsPaid = async (forReceipt) => {
    if (markingRef.current || !payoutToMark || !toPay.count) return { ok: false, message: '' };
    markingRef.current = true;
    setMarking(true);
    setMarkError('');
    try {
      const response = await financeApi.markPayoutAsPaid(markPaidBody({
        psychologistId: payoutToMark.psychologist_id, toPay, period: markPeriod, receiptNo: forReceipt ? receiptNo : undefined,
      }));
      if (response?.success !== true) {
        throw Object.assign(new Error(response?.message || ''), { status: response ? 200 : 0, code: response?.code });
      }
      const paid = response.data || {};
      if (!forReceipt) markedAsPaid(paid);
      loadLists({ keep: true });
      return { ok: true, paid };
    } catch (err) {
      const refusal = markPaidRefusal(err);
      const number = refusal.unknown ? ` If it was saved, its receipt no. is ${receiptNo}.` : '';
      const message = forReceipt ? `${refusal.message} No receipt was emailed.${number}` : refusal.message;
      if (refusal.dialog === 'close') {
        closeMarking();
        setNotice(message);
      } else {
        setMarkError(message);
      }
      if (refusal.dialog === 'reread') {
        setShowReceiptPreview(false);
        setShowConfirmModal(true);
        readForMarking(payoutToMark, markPeriod);
      }
      if (refusal.reload) await loadLists();
      return { ok: false, message };
    } finally {
      markingRef.current = false;
      setMarking(false);
    }
  };

  /** Marked as paid, but its receipt is not sent and this step cannot (or need not) send it. */
  const endWithoutReceipt = (message) => {
    closeMarking();
    setNotice(message);
  };

  const getPayoutState = (payout, tab = activeTab) => {
    if (tab === 'completed') return 'paid';
    const explicitState = String(payout?.payout_state || payout?.payment_status || '').toLowerCase();
    return explicitState || (canMarkPaid(payout) ? 'pending' : 'not_due');
  };

  /** A therapist's payout as the list and the window word it. */
  const payoutBadge = (payout) => {
    const state = getPayoutState(payout);
    const style = PAYOUT_STYLES[state] || PAYOUT_STYLES.pending;
    return { cls: style.cls, label: state === 'pending' ? 'Pending Payout' : style.label };
  };

  // Full-page spinner only for the first load; filter / tab changes keep the page on screen.
  const { rows: listRows, loading: listLoading, error } = lists[activeTab];
  if (!listLoading) everLoaded.current = true;
  if (authLoading || (listLoading && !everLoaded.current)) {
    return (
      <FinancePage title="Payouts & Payments">
        <PageSpinner />
      </FinancePage>
    );
  }

  const doctorPayouts = listRows || [];
  const pendingTotals = payoutTotals(lists.pending.rows, 'pending');
  const completedTotals = payoutTotals(lists.completed.rows, 'completed');
  const otherTab = activeTab === 'pending' ? 'completed' : 'pending';
  const isPendingFastList = activeTab === 'pending';
  const doctorSearchTerm = doctorSearch.trim().toLowerCase();
  const visibleDoctorPayouts = doctorSearchTerm
    ? doctorPayouts.filter((payout) => {
      const doctorName = [
        payout.psychologist?.first_name,
        payout.psychologist?.last_name,
      ].filter(Boolean).join(' ').toLowerCase();
      const doctorEmail = String(payout.psychologist?.email || '').toLowerCase();
      return doctorName.includes(doctorSearchTerm) || doctorEmail.includes(doctorSearchTerm);
    })
    : doctorPayouts;
  // Every session of the open therapist belongs to this tab: the address answers the
  // unpaid ones (due and not yet due) for Pending, the paid ones for Completed.
  const selectedDetailRows = (selectedPayout?.session_details || []).map((session) => ({
    ...session,
    payout_status: String(session.payout_status || (activeTab === 'pending' ? 'pending' : 'paid')).toLowerCase(),
  }));
  const detailClientSearchTerm = detailClientSearch.trim().toLowerCase();
  const visibleSelectedDetailRows = detailClientSearchTerm
    ? selectedDetailRows.filter((session) => {
      const clientName = String(session.client_name || '').toLowerCase();
      const clientEmail = String(session.client_email || '').toLowerCase();
      return clientName.includes(detailClientSearchTerm) || clientEmail.includes(detailClientSearchTerm);
    })
    : [...selectedDetailRows];
  // Order the breakdown chronologically — the payout endpoints return rows grouped by the
  // query that produced them (completed, then not-due), which read as random dates on screen.
  visibleSelectedDetailRows.sort((a, b) => {
    const da = String(a.session_date || a.scheduled_date || '');
    const db = String(b.session_date || b.scheduled_date || '');
    if (da !== db) return da < db ? -1 : 1;
    return String(a.scheduled_time || '').localeCompare(String(b.scheduled_time || ''));
  });
  const selectedDetailCount = visibleSelectedDetailRows.length;
  const detailReady = !detailLoading && !detailError;
  const selectedSummaryTotalSessions = selectedPayout?.profile_total_sessions ?? selectedPayout?.total_sessions ?? '—';
  // koott-b leaves a session without a rate out of these sums. ₹0 for that reason is not known, and not ₹0.
  // Until the sessions are read nobody can tell; an older koott-b has no `waiting_sessions`, and nothing waits.
  const sumOf = (value, sessions) => (!detailReady && selectedPayout?.waiting_sessions != null && Number(value) === 0 ? null : knownSum(value, sessions));
  const selectedSummaryCompanyEarnings = sumOf(selectedPayout?.profile_company_earnings ?? selectedPayout?.total_company_commission, selectedDetailRows);
  const selectedSummaryPayout = sumOf(payoutAmount(selectedPayout, activeTab), heldWithoutRate(selectedDetailRows));
  const selectedSummaryNotDue = sumOf(selectedPayout?.profile_payout_not_due, laterWithoutRate(selectedDetailRows));
  /**
   * Completed / pending counts for the summary, derived from the SAME rows the table below
   * renders and via the SAME display rule it uses — so the header can never disagree with the
   * list underneath it. (A backend counter would be a second source of truth for the same
   * number, which is exactly how these screens drift apart.)
   */
  const selectedStatusCounts = selectedDetailRows.reduce((acc, session) => {
    const rawStatus = session.status || (activeTab === 'pending' ? 'completed' : 'paid');
    const shown = String(displaySessionStatus({ ...session, status: rawStatus }) || rawStatus).toLowerCase();
    if (shown === 'completed') acc.completed += 1;
    else if (shown === 'pending') acc.pending += 1;
    else if (shown === 'no_show' || shown === 'noshow') acc.noShow += 1;
    return acc;
  }, { completed: 0, pending: 0, noShow: 0 });
  const selectedDetailTotals = shownTotals(visibleSelectedDetailRows);
  const selectedDoctorName = [
    selectedPayout?.psychologist?.first_name,
    selectedPayout?.psychologist?.last_name,
  ].filter(Boolean).join(' ').trim() || 'Therapist';

  const handleDownloadPayoutExcel = async () => {
    if (!visibleSelectedDetailRows.length) return;
    const { dateFrom, dateTo } = period;
    /** As on screen: a dash where a rate is missing; 0 as before where koott-b sent nothing. */
    const sheetSum = (n) => (n == null && selectedDetailRows.some(waitsForRate) ? '—' : Number(n || 0));
    // Loaded on the click, so write-excel-file is not in the page's first JavaScript.
    const { exportFinanceRowsToExcel } = await import('@/lib/financeExcelExport');
    exportFinanceRowsToExcel({
      rows: visibleSelectedDetailRows,
      doctorName: selectedDoctorName,
      filePrefix: `${selectedDoctorName}-payout-details`,
      dateFrom,
      dateTo,
      sourceStyleFor,
      statusLabelFor: displaySessionStatus,
      payoutStyles: PAYOUT_STYLES,
      summary: {
        status: payoutBadge(selectedPayout).label,
        total_sessions: selectedSummaryTotalSessions,
        // Same derived counts the popup shows, so the export can't disagree with the screen.
        completed_sessions: selectedStatusCounts.completed,
        pending_sessions: selectedStatusCounts.pending,
        ...(selectedStatusCounts.noShow ? { no_show_sessions: selectedStatusCounts.noShow } : {}),
        company_earnings: sheetSum(selectedSummaryCompanyEarnings),
        ...(selectedPayout?.waiting_sessions > 0 ? { waiting_sessions: waitingInWords(selectedPayout.waiting_sessions, selectedDetailRows) } : {}),
        ...(activeTab === 'pending'
          ? { pending_payout: sheetSum(selectedSummaryPayout), not_due_payout: sheetSum(selectedSummaryNotDue) }
          : { paid_payout: Number(selectedSummaryPayout || 0) }),
      },
      totals: selectedDetailTotals,
    });
  };

  return (
    <FinancePage maxWidth="max-w-7xl" title="Payouts & Payments" description="What each therapist is owed for the range, and what has been paid.">
      <FinanceToast message={financeToast} onClose={() => setFinanceToast('')} />

        {/* Date Range Filter */}
        <div className={`${CARD} p-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body-medium text-text-secondary">Date range</span>
            <DateRangePicker
              selectedRange={dateRange}
              onSelect={setDateRange}
            />
          </div>
        </div>

        {/* Tabs */}
        <Tabs selectedKey={activeTab} onSelectionChange={(k) => setActiveTab(String(k))}>
          <TabList aria-label="Payouts" className="overflow-x-auto">
            <Tab id="pending" count={pendingTotals.count}>Pending payouts</Tab>
            <Tab id="completed" count={completedTotals.count}>Completed payouts</Tab>
          </TabList>
        </Tabs>

        {/* Summary Cards */}
        {!isPendingFastList && <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Pending payout" value={rupees(pendingTotals.amount)} valueClassName="text-status-orange-text" className={activeTab === 'pending' ? 'ring-2 ring-inset ring-status-orange-background' : ''} />
          <StatCard label="Completed payout" value={rupees(completedTotals.amount)} valueClassName="text-accent-700" className={activeTab === 'completed' ? 'ring-2 ring-inset ring-accent-200' : ''} />
          <StatCard label="Pending sessions" value={pendingTotals.sessions ?? '—'} />
          <StatCard label="Paid sessions" value={completedTotals.sessions ?? '—'} />
        </div>}

        {notice && (
          <div role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {notice}
          </div>
        )}
        {lists[otherTab].error && <LoadError message={lists[otherTab].error} onRetry={() => loadList(otherTab)} />}

        {error ? (
          <LoadError message={error} onRetry={() => loadList(activeTab)} />
        ) : !listRows ? (
          <PageSpinner />
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {doctorPayouts.length > 0 ? (
              <div className={`${CARD} overflow-hidden`}>
                <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-body-semibold text-text-primary">
                      {activeTab === 'pending' ? 'Pending payout therapists' : 'Completed payout therapists'}
                    </div>
                    <p className="text-caption-1-regular text-text-secondary">
                      Showing {visibleDoctorPayouts.length} of {doctorPayouts.length}
                    </p>
                  </div>
                  <div className="relative w-full sm:w-80">
                    <input
                      type="search"
                      aria-label="Search therapists"
                      value={doctorSearch}
                      onChange={(e) => setDoctorSearch(e.target.value)}
                      placeholder="Search therapist name or email"
                      className={`${FIELD} w-full`}
                    />
                  </div>
                </div>
                <TableScroll>
                  <table className={TABLE}>
                    <thead>
                      <tr>
                        <th>Therapist</th>
                        {!isPendingFastList && (
                          <>
                            <th>Paid Sessions</th>
                            <th>Company Earnings</th>
                            <th>Therapist wallet</th>
                          </>
                        )}
                        <th>Status</th>
                        <th className="text-center!">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleDoctorPayouts.length === 0 ? (
                        <tr>
                          <td colSpan={isPendingFastList ? 3 : 6}>
                            <EmptyState icon={RiSearchLine} message="No therapists match this search." />
                          </td>
                        </tr>
                      ) : visibleDoctorPayouts.map((payout) => {
                        const badge = payoutBadge(payout);
                        return (
                        <tr key={payout.psychologist_id} className="hover:bg-background-secondary-hover">
                          <td className="whitespace-nowrap">
                            <div className="text-body-regular font-medium text-text-primary">
                              {payout.psychologist?.first_name} {payout.psychologist?.last_name}
                            </div>
                            <div className="mt-0.5 text-caption-1-regular text-text-secondary">{payout.psychologist?.email || '—'}</div>
                          </td>
                          {!isPendingFastList && (
                            <>
                              <td className="whitespace-nowrap text-text-primary">
                                {payout.total_sessions || 0}
                              </td>
                              <td className="whitespace-nowrap font-semibold text-text-primary">
                                {rupees(payout.total_company_commission)}
                              </td>
                              <td className="whitespace-nowrap font-semibold text-accent-700">
                                {rupees(payoutAmount(payout, activeTab))}
                              </td>
                            </>
                          )}
                          <td className="whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-caption-1-regular font-medium rounded-full ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <WaitingNote count={payout.waiting_sessions} />
                          </td>
                          <td className="whitespace-nowrap text-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onClick={() => handleViewDetails(payout)} className="cursor-pointer">
                                  <Eye className="h-4 w-4 mr-2" />
                                  View Details
                                </DropdownMenuItem>
                                {activeTab === 'pending' && getPayoutState(payout, 'pending') === 'pending' && canMarkPaid(payout) && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem 
                                      onClick={() => handleMarkAsPaidClick(payout)}
                                      className="cursor-pointer text-accent-700"
                                    >
                                      <Check className="h-4 w-4 mr-2" />
                                      Mark as Paid
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                      })}
                    </tbody>
                  </table>
                </TableScroll>
              </div>
            ) : (
              <div className={CARD}>
                <EmptyState icon={RiWallet3Line} message={`No ${activeTab} payouts found for the selected date range.`} />
              </div>
            )}
          </div>
        )}

        {/* Confirm Mark as Paid Modal */}
        {showConfirmModal && payoutToMark && (
          <div className="fixed inset-0 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-lg max-w-xl w-full shadow-xl">
              <div className="p-6 border-b border-separator-border">
                <div role="heading" aria-level="2" className="text-title-3-regular font-semibold text-text-primary">Confirm Mark as Paid</div>
              </div>
              <div className="p-6">
                <p className="text-text-secondary mb-4">
                  Are you sure you want to mark the payout as paid for{' '}
                  <span className="font-semibold">
                    {payoutToMark.psychologist?.first_name} {payoutToMark.psychologist?.last_name}
                  </span>?
                </p>
                <div className="bg-background-secondary-default rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-2 gap-4 text-body-regular">
                    <div>
                      <span className="text-text-secondary">Sessions to pay:</span>
                      <span className="ml-2 font-semibold text-text-primary">
                        {markDetail ? toPay.count : '…'}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-secondary">Pending Payout:</span>
                      <span className="ml-2 font-semibold text-accent-700">
                        {markDetail ? rupees(toPay.amount) : '…'}
                      </span>
                    </div>
                  </div>
                  {markDetail?.waiting_sessions > 0 && (
                    <p className="mt-3 text-body-regular text-text-secondary">Left out: {waitingInWords(markDetail.waiting_sessions, markDetail.session_details)}.</p>
                  )}
                </div>
                {markError && (
                  <div role="alert" className="mb-4 rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
                    {markError}
                  </div>
                )}
                {markReadError && <LoadError className="mb-4" message={markReadError} onRetry={() => readForMarking(payoutToMark, markPeriod)} />}
                <div className="flex flex-wrap gap-3 justify-end">
                  <Button variant="secondary"
                    onClick={handleCancelMarkAsPaid} disabled={marking}>
                    Cancel
                  </Button>
                  <Button variant="secondary" leadingIcon={RiFileTextLine}
                    onClick={openReceiptPreview}
                    disabled={!toPay.count || marking}>
                    Preview receipt &amp; send
                  </Button>
                  <Button
                    onClick={() => runMarkAsPaid()}
                    disabled={!toPay.count || marking}>
                    {marking || (!markDetail && !markReadError)
                      ? <><Loader2 className="h-4 w-4 animate-spin" />{marking ? 'Marking…' : 'Loading…'}</>
                      : <><Check className="h-4 w-4" />Mark as Paid</>}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mark as Paid → payout receipt: preview, then mark as paid + send */}
        {showReceiptPreview && payoutToMark && (
          <PayoutReceiptPreview
            payout={payoutToMark}
            sessions={toPay.sessions}
            period={markPeriod?.dateFrom && markPeriod.dateTo ? markPeriod : null}
            payoutAmount={toPay.amount}
            receiptNo={receiptNo}
            onBack={() => { setMarkError(''); setShowReceiptPreview(false); setShowConfirmModal(true); }}
            onClose={handleCancelMarkAsPaid}
            onMark={() => runMarkAsPaid(true)}
            onSent={markedAsPaid}
            onUnsent={endWithoutReceipt}
          />
        )}

        {/* Payout Details Modal */}
        {selectedPayout && (
          <div className="fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-xl shadow-xl max-w-[96vw] w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-separator-border">
                <div className="flex items-center justify-between">
                  <h2 className="text-title-3-semibold text-text-primary">Payout Details</h2>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" leadingIcon={RiDownloadLine}
                      onClick={handleDownloadPayoutExcel}
                      disabled={!visibleSelectedDetailRows.length || !detailReady}>
                      Excel
                    </Button>
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                      onClick={closeDetail} />
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-6">
                {/* Doctor Info */}
                <div>
                  <div className="text-body-regular font-medium text-text-secondary mb-2">Therapist</div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-accent-700 flex items-center justify-center text-text-white font-semibold">
                      {selectedPayout.psychologist?.first_name?.[0] || <User className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="font-semibold text-text-primary">
                        {selectedPayout.psychologist?.first_name} {selectedPayout.psychologist?.last_name}
                      </div>
                      <div className="text-body-regular text-text-secondary">{selectedPayout.psychologist?.email}</div>
                    </div>
                  </div>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">Total Sessions</label>
                    <p className="mt-1 text-title-3-regular font-semibold text-text-primary">{selectedSummaryTotalSessions}</p>
                    <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                      Completed: <span className="font-medium text-text-secondary">{detailReady ? selectedStatusCounts.completed : '—'}</span>
                      {' · '}
                      Pending: <span className="font-medium text-text-secondary">{detailReady ? selectedStatusCounts.pending : '—'}</span>
                      {detailReady && selectedStatusCounts.noShow > 0 && (
                        <>{' · '}No-show: <span className="font-medium text-text-secondary">{selectedStatusCounts.noShow}</span></>
                      )}
                    </p>
                  </div>
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">Company Earnings</label>
                    <p className="mt-1 text-title-3-regular font-semibold text-text-primary">
                      {rupees(selectedSummaryCompanyEarnings)}
                    </p>
                  </div>
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">
                      {activeTab === 'pending' ? 'Pending Payout' : 'Paid Payout'}
                    </label>
                    <p className="mt-1 text-title-3-regular font-semibold text-accent-700">
                      {rupees(selectedSummaryPayout)}
                    </p>
                    {activeTab === 'pending' && (
                      <p className="mt-0.5 text-caption-1-regular text-text-secondary">Not yet due: {rupees(selectedSummaryNotDue)}</p>
                    )}
                    <WaitingNote count={selectedPayout.waiting_sessions} sessions={selectedDetailRows} />
                  </div>
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">Status</label>
                    <p className="mt-1">
                      <span className={`inline-flex px-2 py-1 text-caption-1-regular font-medium rounded-full ${payoutBadge(selectedPayout).cls}`}>
                        {payoutBadge(selectedPayout).label}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Session Details */}
                {detailLoading ? (
                  <div className="py-10 text-center text-text-secondary">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading full session breakdown...
                  </div>
                ) : detailError ? (
                  <LoadError message={detailError} onRetry={() => loadDetail(selectedPayout)} />
                ) : null}

                {selectedDetailRows.length > 0 && (
                  <div>
                    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-body-regular font-semibold text-text-primary">
                        Session Details <span className="font-normal text-text-tertiary">({selectedDetailCount} shown)</span>
                      </div>
                      <div className="relative w-full sm:w-80">
                        <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
                        <input
                          type="search"
                          value={detailClientSearch}
                          onChange={(e) => setDetailClientSearch(e.target.value)}
                          placeholder="Search client name or email"
                          className={`${FIELD} w-full pl-9`}
                        />
                      </div>
                    </div>
                    <TableScroll>
                      <table className={TABLE}>
                        <thead>
                          <tr>
                            <th>Sl. No.</th>
                            <th>Date</th>
                            <th>Client</th>
                            <th>Type</th>
                            <th>First / Follow-up</th>
                            <th>Source</th>
                            <th>Status</th>
                            <th className="text-right!">Session Amount</th>
                            <th className="text-right!">Therapist</th>
                            <th className="text-right!">Company</th>
                            <th>Booked Date</th>
                            <th>Payout</th>
                            <th className="text-center!">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleSelectedDetailRows.length === 0 ? (
                            <tr>
                              <td colSpan={13} className="text-center text-text-secondary">
                                No client sessions match this search.
                              </td>
                            </tr>
                          ) : visibleSelectedDetailRows.map((session, idx) => {
                            const rawStatus = session.status || (activeTab === 'pending' ? 'completed' : 'paid');
                            // Show past-due "booked" as "pending", matching the admin dashboard.
                            const status = displaySessionStatus({ ...session, status: rawStatus }) || rawStatus;
                            const statusKey = String(status || '').toLowerCase();
                            const payoutStyle = PAYOUT_STYLES[session.payout_status] || PAYOUT_STYLES.not_due;
                            // Same resolution as the Excel export, so the two can never disagree.
                            const { therapist: doctorAmount, company: companyAmount } = sessionShares(session);
                            const source = sourceStyleFor(session.source);
                            const rowId = session.session_id || session.id || idx;
                            const isEditing = editingDetailRowId === rowId;
                            const isSaving = savingDetailRowId === rowId;
                            const isDeleting = deletingDetailRowId === rowId;
                            const rowTone = idx % 2 === 0 ? 'bg-background-full' : 'bg-background-tertiary-default/70';
                            return (
                              <tr key={rowId} className={`${rowTone} transition-colors hover:bg-status-cyan-background/80`}>
                                <td className="whitespace-nowrap text-text-secondary tabular-nums">{idx + 1}</td>
                                <td className="whitespace-nowrap">
                                  <div className="text-text-primary">{fmtDate(session.session_date)}</div>
                                  <div className="text-caption-1-regular text-text-tertiary">{fmtTime(session.session_time)}</div>
                                </td>
                                <td className="text-text-secondary max-w-[210px]" title={session.client_name}>
                                  <div className="truncate">{session.client_name || '—'}</div>
                                  <div className="mt-0.5 truncate text-caption-1-regular text-text-tertiary">
                                    {session.client_email || '—'}
                                  </div>
                                </td>
                                <td className="text-text-secondary capitalize">
                                  {sessionTypeText(session) || '-'}
                                  <RateReason session={session} />
                                </td>
                                <td className="text-text-secondary whitespace-nowrap">
                                  {isEditing ? (
                                    <select
                                      value={detailEditValues.session_sequence}
                                      onChange={(e) => setDetailEditValues(prev => ({ ...prev, session_sequence: e.target.value }))}
                                      className={`${FIELD_SM} w-28`}
                                      title="Changing this re-derives the therapist amount from the therapist's rate card"
                                    >
                                      <option value="first">First</option>
                                      <option value="followup">Follow-up</option>
                                    </select>
                                  ) : (
                                    session.session_sequence_label || (session.is_first_session || session.is_package_first_for_client ? 'First' : 'Follow-up')
                                  )}
                                </td>
                                <td>
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-regular font-medium ${source.cls}`}>
                                    {source.label}
                                  </span>
                                </td>
                                <td>
                                  {isEditing ? (
                                    <select
                                      value={detailEditValues.status}
                                      onChange={(e) => setDetailEditValues(prev => ({ ...prev, status: e.target.value }))}
                                      className={`${FIELD_SM} w-36`}
                                    >
                                      {EDITABLE_SESSION_STATUSES.map(option => (
                                        <option key={option.value} value={option.value}>{option.label}</option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-regular font-medium ${STATUS_STYLES[statusKey] || 'bg-background-tertiary-default text-text-secondary'}`}>
                                      {String(status || '-').replace(/_/g, ' ')}
                                    </span>
                                  )}
                                </td>
                                <td className="text-right text-text-secondary">
                                  {isEditing ? (
                                    <input
                                      type="number"
                                      value={detailEditValues.session_amount}
                                      onChange={(e) => updateDetailEditValue('session_amount', e.target.value)}
                                      className={`${FIELD_SM} w-24 text-right`}
                                    />
                                  ) : inr(session.session_amount)}
                                </td>
                                <td className="text-right font-semibold text-accent-700">
                                  {isEditing ? (
                                    <input
                                      type="number"
                                      value={detailEditValues.doctor_amount}
                                      onChange={(e) => updateDetailEditValue('doctor_amount', e.target.value)}
                                      className={`${FIELD_SM} w-24 text-right`}
                                    />
                                  ) : share(doctorAmount)}
                                </td>
                                <td className={`px-4 py-2.5 text-right ${Number(companyAmount) < 0 ? 'text-text-tertiary' : 'text-accent-700'}`}>
                                  {isEditing ? (
                                    <input
                                      type="number"
                                      value={detailEditValues.company_amount}
                                      onChange={(e) => updateDetailEditValue('company_amount', e.target.value)}
                                      className={`${FIELD_SM} w-24 text-right`}
                                    />
                                  ) : share(companyAmount)}
                                </td>
                                <td className="whitespace-nowrap text-text-secondary">
                                  {fmtBookedDate(session.booked_at || session.booking_created_at || session.created_at)}
                                </td>
                                <td>
                                  {isEditing ? (
                                    <select
                                      value={detailEditValues.payout_status}
                                      onChange={(e) => setDetailEditValues(prev => ({ ...prev, payout_status: e.target.value }))}
                                      className={`${FIELD_SM} w-28`}
                                      title="Setting Paid settles only this session"
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="paid">Paid</option>
                                    </select>
                                  ) : (
                                    <span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-regular font-medium ${payoutStyle.cls}`}>
                                      {payoutStyle.label}
                                    </span>
                                  )}
                                  <WaitsLabel session={session} />
                                </td>
                                <td className="text-center">
                                  {isEditing ? (
                                    <div className="flex justify-center gap-1">
                                      <Button variant="ghost" size="xs" iconOnly leadingIcon={isSaving ? RiLoader4Line : RiSave3Line} className={isSaving ? '[&>svg]:animate-spin' : ''} aria-label="Save" onClick={() => saveDetailRow(session)} disabled={isSaving || isDeleting} />
                                      <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Cancel" onClick={cancelEditDetailRow} disabled={isSaving || isDeleting} title="Cancel" />
                                    </div>
                                  ) : (
                                    <div className="flex justify-center gap-1">
                                      <Button variant="ghost" size="xs" iconOnly leadingIcon={RiPencilLine} aria-label="Edit finance values"
                                        onClick={() => startEditDetailRow(session)}
                                        disabled={isDeleting}
                                        title="Edit finance values" />
                                      <Button variant="ghost" size="xs" iconOnly leadingIcon={isDeleting ? RiLoader4Line : RiDeleteBinLine} className={isDeleting ? '[&>svg]:animate-spin' : 'text-text-destructive'} aria-label="Delete session"
                                        onClick={() => deleteDetailRow(session)}
                                        disabled={isDeleting} />
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        {visibleSelectedDetailRows.length > 0 && (
                          <tfoot className="bg-background-secondary-default font-semibold">
                            <tr>
                              <td colSpan={7} className="text-right font-semibold text-text-secondary">Totals shown</td>
                              <td className="text-right text-text-primary">{inr(selectedDetailTotals.amount)}</td>
                              <td className="text-right text-accent-700">{share(selectedDetailTotals.doctor)}</td>
                              <td className="text-right text-accent-700">{share(selectedDetailTotals.company)}</td>
                              <td colSpan={2} />
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </TableScroll>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </FinancePage>
  );
}
