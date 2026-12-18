'use client';

import { useState, useEffect, useRef } from 'react';
import { RiCloseLine, RiDeleteBinLine, RiDownloadLine, RiFileTextLine, RiLoader4Line, RiMore2Fill, RiPencilLine, RiSave3Line, RiSearchLine, RiWallet3Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { useRouter } from 'next/navigation';
import { Eye, Check, User, Loader2, CheckCircle } from 'lucide-react';
import PayoutReceiptPreview from '@/components/finance/PayoutReceiptPreview';
import { financeApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import DateRangePicker from '@/components/admin/kit/RangePresetPicker';
import { hasDateRangeBounds } from '@/lib/dateRangeBounds';
import { formatIstCalendarYmd, istCalendarMonthBounds } from '@/lib/istCalendarDates';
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

/** Pending-payout month in Asia/Kolkata (same calendar as the finance range). */
function pendingPayoutIstMonthYear(from) {
  const ymd = formatIstCalendarYmd(from);
  if (!ymd) return { month: undefined, year: undefined };
  const [yStr, mStr] = ymd.split('-');
  return { year: parseInt(yStr, 10), month: parseInt(mStr, 10) };
}

const inr = (n) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

export default function FinancePayouts() {
  const { user, isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [doctorPayouts, setDoctorPayouts] = useState([]);
  const everLoaded = useRef(false);
  const [pendingPayoutRows, setPendingPayoutRows] = useState([]);
  const [completedPayoutRows, setCompletedPayoutRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [selectedPayoutProfile, setSelectedPayoutProfile] = useState(null);
  const [selectedPayoutProfileLoading, setSelectedPayoutProfileLoading] = useState(false);
  const [selectedPayoutProfileError, setSelectedPayoutProfileError] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const [markingAsPaid, setMarkingAsPaid] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false); // receipt step of Mark as Paid
  const [payoutToMark, setPayoutToMark] = useState(null);
  // True while the confirm dialog is fetching this doctor's real totals (Pending tab loads a
  // listOnly payload whose amounts are null).
  const [markDetailsLoading, setMarkDetailsLoading] = useState(false);
  const [pendingTabCount, setPendingTabCount] = useState(0);
  const [completedTabCount, setCompletedTabCount] = useState(0);
  const [pendingTabAmount, setPendingTabAmount] = useState(0);
  const [completedTabAmount, setCompletedTabAmount] = useState(0);
  const [editingDetailRowId, setEditingDetailRowId] = useState(null);
  const [detailEditValues, setDetailEditValues] = useState({ session_amount: '', doctor_amount: '', company_amount: '', status: '', payout_status: '', session_sequence: '' });
  const [savingDetailRowId, setSavingDetailRowId] = useState(null);
  const [deletingDetailRowId, setDeletingDetailRowId] = useState(null);
  const [loadedTabs, setLoadedTabs] = useState({ pending: false, completed: false });
  const [doctorSearch, setDoctorSearch] = useState('');
  const [detailClientSearch, setDetailClientSearch] = useState('');
  const [financeToast, setFinanceToast] = useState('');
  
  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));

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

  // Reload data when date range changes
  useEffect(() => {
    if (!authLoading && (hasRole('finance') || hasRole('admin') || hasRole('superadmin')) && dateRange) {
      setPendingPayoutRows([]);
      setCompletedPayoutRows([]);
      setDoctorPayouts([]);
      setPendingTabCount(0);
      setCompletedTabCount(0);
      setPendingTabAmount(0);
      setCompletedTabAmount(0);
      setLoadedTabs({ pending: false, completed: false });
      loadPayoutPageData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, authLoading]);

  useEffect(() => {
    setDoctorPayouts(activeTab === 'pending' ? pendingPayoutRows : completedPayoutRows);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, pendingPayoutRows, completedPayoutRows]);

  useEffect(() => {
    if (!financeToast) return undefined;
    const timeout = setTimeout(() => setFinanceToast(''), 1800);
    return () => clearTimeout(timeout);
  }, [financeToast]);

  const getDateParams = () => {
    let dateFrom = null;
    let dateTo = null;
    if (hasDateRangeBounds(dateRange)) {
      dateFrom = formatIstCalendarYmd(dateRange.from) || null;
      dateTo = formatIstCalendarYmd(dateRange.to) || null;
    }
    return { dateFrom, dateTo };
  };

  /**
   * Fetch one tab's rows and update its state. `isActive` also swaps the visible table.
   * Returns the rows so callers can await a specific tab.
   */
  const fetchTabRows = async (tab, { isActive = false } = {}) => {
    const { dateFrom, dateTo } = getDateParams();
    const pendingMy = pendingPayoutIstMonthYear(dateRange?.from);

    if (tab === 'completed') {
      const completedRes = await financeApi.getDoctorPayouts({ dateFrom, dateTo, status: 'completed' });
      const completedPayouts = completedRes?.data?.payouts || [];
      setCompletedPayoutRows(completedPayouts);
      if (isActive) setDoctorPayouts(completedPayouts);
      setCompletedTabCount(completedPayouts.length);
      setCompletedTabAmount(completedPayouts.reduce((sum, p) => sum + getPayoutDisplayAmount(p, 'completed'), 0));
      setLoadedTabs(prev => ({ ...prev, completed: true }));
      return completedPayouts;
    }

    const pendingRes = await financeApi.getPendingPayouts({
      month: pendingMy.month,
      year: pendingMy.year,
      includeDetails: 'false',
      listOnly: 'true',
    });
    const pendingPayouts = pendingRes?.data?.payouts || [];
    setPendingPayoutRows(pendingPayouts);
    if (isActive) setDoctorPayouts(pendingPayouts);
    setPendingTabCount(pendingPayouts.length);
    setPendingTabAmount(pendingPayouts.reduce((sum, p) => sum + getPayoutDisplayAmount(p, 'pending'), 0));
    setLoadedTabs(prev => ({ ...prev, pending: true }));
    return pendingPayouts;
  };

  const loadPayoutPageData = async (displayTab = activeTab, { silent = false } = {}) => {
    try {
      if (!silent) setIsLoading(true);
      setError(null);

      await fetchTabRows(displayTab, { isActive: true });

      // Prefetch the OTHER tab in the background so its "(n)" badge is correct straight away.
      // Previously only the active tab was fetched, so the inactive tab's count sat at 0 until
      // you clicked it (the date-change effect resets both counts to 0 first). Fire-and-forget:
      // it must never block the visible tab or surface an error over it.
      const otherTab = displayTab === 'completed' ? 'pending' : 'completed';
      fetchTabRows(otherTab).catch((err) => {
        console.error(`Background load of "${otherTab}" payouts failed:`, err);
      });
    } catch (err) {
      console.error('Failed to load payout page data:', err);
      setError('Failed to load payout data. Please try again.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setDoctorPayouts(tab === 'pending' ? pendingPayoutRows : completedPayoutRows);
    if (!loadedTabs[tab]) {
      loadPayoutPageData(tab);
    }
  };

  const handleViewDetails = async (payout) => {
    setSelectedPayout(payout);
    setSelectedPayoutProfile(null);
    setSelectedPayoutProfileError(null);
    setDetailClientSearch('');

    if (!payout?.psychologist_id) return;

    // Drive this popup from the SAME payout endpoint that feeds the table and the
    // Mark-as-Paid dialog. It used to load getDoctorFinanceProfile on a `scheduled` date
    // basis, while payouts are computed on COMPLETION date — so the two screens answered
    // different questions and disagreed for most doctors (e.g. Prijitha ₹99,600 vs ₹105,600).
    // Using the payout's own session_details makes them agree by construction.
    if ((payout.session_details || []).length) return;

    try {
      setSelectedPayoutProfileLoading(true);
      const pendingMy = pendingPayoutIstMonthYear(dateRange?.from);
      const { dateFrom, dateTo } = getDateParams();

      const response = activeTab === 'pending'
        ? await financeApi.getPendingPayouts({ month: pendingMy.month, year: pendingMy.year, psychologistId: payout.psychologist_id })
        : await financeApi.getDoctorPayouts({ dateFrom, dateTo, status: 'completed' });

      if (!response?.success) {
        throw new Error(response?.message || 'Failed to load full session breakdown');
      }
      const full = (response.data?.payouts || []).find((p) => p.psychologist_id === payout.psychologist_id);
      if (full) {
        setSelectedPayout((prev) => (prev && prev.psychologist_id === payout.psychologist_id ? { ...prev, ...full } : prev));
      }
    } catch (err) {
      console.error('Failed to load payout session breakdown:', err);
      setSelectedPayoutProfileError(err?.message || 'Failed to load full session breakdown');
    } finally {
      setSelectedPayoutProfileLoading(false);
    }
  };

  /**
   * Refresh the open breakdown from the SAME payout endpoint that produced it.
   * This used to reload getDoctorFinanceProfile (a scheduled-date view), which silently
   * swapped the popup onto a different dataset after every save — so the table, the header
   * and the Excel export could each show different doctor amounts.
   */
  const reloadSelectedPayoutProfile = async () => {
    if (!selectedPayout?.psychologist_id) return;
    const pendingMy = pendingPayoutIstMonthYear(dateRange?.from);
    const { dateFrom, dateTo } = getDateParams();
    const response = activeTab === 'pending'
      ? await financeApi.getPendingPayouts({ month: pendingMy.month, year: pendingMy.year, psychologistId: selectedPayout.psychologist_id })
      : await financeApi.getDoctorPayouts({ dateFrom, dateTo, status: 'completed' });
    if (!response?.success) {
      throw new Error(response?.message || 'Failed to reload payout details');
    }
    const full = (response.data?.payouts || []).find((p) => p.psychologist_id === selectedPayout.psychologist_id);
    if (full) {
      setSelectedPayoutProfile(null);           // never mix profile rows into this popup
      setSelectedPayout((prev) => (prev && prev.psychologist_id === full.psychologist_id ? { ...prev, ...full } : prev));
    }
  };

  const startEditDetailRow = (row) => {
    const rowId = row.session_id || row.id;
    const doctorAmount = row.doctor_amount ?? row.doctor_wallet ?? 0;
    const companyAmount = row.company_amount ?? row.company_commission ?? 0;
    setEditingDetailRowId(rowId);
    setDetailEditValues({
      session_amount: String(Number(row.session_amount || 0)),
      doctor_amount: String(Number(doctorAmount || 0)),
      company_amount: String(Number(companyAmount || 0)),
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
    const next = { ...detailEditValues, [field]: value };
    const sessionAmount = Number(field === 'session_amount' ? value : next.session_amount) || 0;
    if (field === 'doctor_amount') {
      next.company_amount = String(sessionAmount - (Number(value) || 0));
    } else if (field === 'company_amount' || field === 'session_amount') {
      next.doctor_amount = String(sessionAmount - (Number(next.company_amount) || 0));
    }
    setDetailEditValues(next);
  };

  const saveDetailRow = async (row) => {
    const rowId = row.session_id || row.id;
    const sessionAmount = Number(detailEditValues.session_amount);
    const companyAmount = Number(detailEditValues.company_amount);

    if (!rowId || !Number.isFinite(sessionAmount) || sessionAmount < 0 || !Number.isFinite(companyAmount)) {
      alert('Enter valid amount values before saving');
      return;
    }

    try {
      setSavingDetailRowId(rowId);
      const originalPayoutStatus = String(row.payout_status || row.payment_status || 'pending').toLowerCase() === 'paid' ? 'paid' : 'pending';
      const nextPayoutStatus = detailEditValues.payout_status || originalPayoutStatus;
      const payoutStatusChanged = nextPayoutStatus !== originalPayoutStatus;
      const originalSequence = row.session_sequence || (row.is_first_session || row.is_package_first_for_client ? 'first' : 'followup');
      const sequenceChanged = detailEditValues.session_sequence && detailEditValues.session_sequence !== originalSequence;
      const response = await financeApi.updateSessionCommission(
        rowId, companyAmount, sessionAmount,
        payoutStatusChanged ? nextPayoutStatus : undefined,
        sequenceChanged ? detailEditValues.session_sequence : undefined,
      );
      // The response was previously never checked, so a rejected save still patched the table
      // and looked "saved" — until a refresh showed the old value. Fail loudly instead.
      if (!response?.success) {
        throw new Error(response?.message || response?.error || 'Server rejected the commission update');
      }
      if (detailEditValues.status && detailEditValues.status !== String(row.status || '').toLowerCase()) {
        const statusRes = await financeApi.updateSession(rowId, { status: detailEditValues.status });
        if (statusRes && statusRes.success === false) {
          throw new Error(statusRes.message || 'Commission saved, but the status change failed');
        }
      }
      const updated = response?.data || {};
      const nextSessionAmount = Number(updated.session_amount ?? sessionAmount) || 0;
      const nextCompanyAmount = Number(updated.commission_amount ?? companyAmount) || 0;
      const nextDoctorAmount = Number(updated.doctor_wallet ?? (nextSessionAmount - nextCompanyAmount)) || 0;

      const patchSessionRows = (rows) => (rows || []).map((session) => {
        const currentRowId = session.session_id || session.id;
        if (currentRowId !== rowId) return session;
        return {
          ...session,
          session_amount: nextSessionAmount,
          doctor_amount: nextDoctorAmount,
          doctor_wallet: nextDoctorAmount,
          company_amount: nextCompanyAmount,
          company_commission: nextCompanyAmount,
          status: detailEditValues.status || session.status,
        };
      });

      const patchPayoutRows = (rows) => (rows || []).map((payout) => {
        if (payout.psychologist_id !== selectedPayout?.psychologist_id) return payout;
        let doctorDelta = 0;
        let companyDelta = 0;
        let touched = false;
        const sessionDetails = (payout.session_details || []).map((session) => {
          const currentRowId = session.session_id || session.id;
          if (currentRowId !== rowId) return session;
          const oldDoctor = Number(session.doctor_wallet ?? session.doctor_amount ?? 0) || 0;
          const oldCompany = Number(session.company_commission ?? session.company_amount ?? 0) || 0;
          doctorDelta = nextDoctorAmount - oldDoctor;
          companyDelta = nextCompanyAmount - oldCompany;
          touched = true;
          return {
            ...session,
            session_amount: nextSessionAmount,
            doctor_wallet: nextDoctorAmount,
            doctor_amount: nextDoctorAmount,
            company_commission: nextCompanyAmount,
            company_amount: nextCompanyAmount,
            status: detailEditValues.status || session.status,
          };
        });
        if (!touched) return payout;
        const totalDoctorWallet = Math.round(((Number(payout.total_doctor_wallet ?? payout.pending_payout_amount ?? 0) || 0) + doctorDelta) * 100) / 100;
        const totalCompanyCommission = Math.round(((Number(payout.total_company_commission ?? 0) || 0) + companyDelta) * 100) / 100;
        return {
          ...payout,
          session_details: sessionDetails,
          total_doctor_wallet: totalDoctorWallet,
          pending_payout_amount: activeTab === 'pending' ? totalDoctorWallet : payout.pending_payout_amount,
          net_payout: totalDoctorWallet,
          total_company_commission: totalCompanyCommission,
          total_commission: totalCompanyCommission,
          profile_company_earnings: totalCompanyCommission,
          profile_doctor_earnings: totalDoctorWallet,
          profile_gross_revenue: totalDoctorWallet + totalCompanyCommission,
        };
      });

      setSelectedPayoutProfile(prev => {
        if (!prev) return prev;
        const oldRow = (prev.sessions || []).find((session) => (session.session_id || session.id) === rowId);
        const oldDoctor = Number(oldRow?.doctor_amount ?? oldRow?.doctor_wallet ?? 0) || 0;
        const oldCompany = Number(oldRow?.company_amount ?? oldRow?.company_commission ?? 0) || 0;
        const doctorDelta = nextDoctorAmount - oldDoctor;
        const companyDelta = nextCompanyAmount - oldCompany;
        return {
          ...prev,
          sessions: patchSessionRows(prev.sessions),
          summary: prev.summary ? {
            ...prev.summary,
            doctor_earnings: Math.round(((Number(prev.summary.doctor_earnings || 0) || 0) + doctorDelta) * 100) / 100,
            company_earnings: Math.round(((Number(prev.summary.company_earnings || 0) || 0) + companyDelta) * 100) / 100,
            payout_pending: Math.round(((Number(prev.summary.payout_pending || 0) || 0) + doctorDelta) * 100) / 100,
          } : prev.summary,
        };
      });
      setSelectedPayout(prev => {
        if (!prev) return prev;
        return patchPayoutRows([prev])[0];
      });
      setPendingPayoutRows(prev => {
        const next = patchPayoutRows(prev);
        setPendingTabAmount(next.reduce((sum, p) => sum + getPayoutDisplayAmount(p, 'pending'), 0));
        return next;
      });
      setCompletedPayoutRows(prev => {
        const next = patchPayoutRows(prev);
        setCompletedTabAmount(next.reduce((sum, p) => sum + getPayoutDisplayAmount(p, 'completed'), 0));
        return next;
      });
      setDoctorPayouts(prev => patchPayoutRows(prev));
      cancelEditDetailRow();

      if (payoutStatusChanged) {
        // The session has moved between Pending and Completed. Local patching can only edit a
        // row in place, so re-fetch both tabs (and this doctor's breakdown) from the server —
        // otherwise the row lingers in the tab it just left.
        setFinanceToast(nextPayoutStatus === 'paid'
          ? 'Session marked as paid — moved to Completed'
          : 'Session moved back to Pending');
        setSelectedPayout(prev => (prev ? { ...prev, session_details: [] } : prev));
        await Promise.all([
          fetchTabRows('pending', { isActive: activeTab === 'pending' }),
          fetchTabRows('completed', { isActive: activeTab === 'completed' }),
        ]).catch((err) => console.error('Tab reload after payout-status change failed:', err));
        if (selectedPayout?.psychologist_id) {
          await handleViewDetails({ psychologist_id: selectedPayout.psychologist_id, psychologist: selectedPayout.psychologist })
            .catch((err) => console.error('Breakdown reload failed:', err));
        }
        return;
      }

      setFinanceToast('Session finance values updated');
      reloadSelectedPayoutProfile().catch((err) => console.error('Background payout profile reload failed:', err));
      loadPayoutPageData(activeTab, { silent: true }).catch((err) => console.error('Background payout list reload failed:', err));
    } catch (error) {
      console.error('Failed to update payout detail row:', error);
      alert(error?.message || 'Failed to update session finance values');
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
      await financeApi.deleteSession(rowId);

      const removeRow = (rows) => (rows || []).filter((session) => (session.session_id || session.id) !== rowId);
      const removeFromPayoutRows = (rows) => (rows || []).map((payout) => {
        if (payout.psychologist_id !== selectedPayout?.psychologist_id) return payout;
        return {
          ...payout,
          session_details: removeRow(payout.session_details),
          total_sessions: Math.max(0, Number(payout.total_sessions || 0) - 1),
        };
      });

      setSelectedPayoutProfile(prev => prev ? { ...prev, sessions: removeRow(prev.sessions) } : prev);
      setSelectedPayout(prev => prev ? {
        ...prev,
        session_details: removeRow(prev.session_details),
        total_sessions: Math.max(0, Number(prev.total_sessions || 0) - 1),
      } : prev);
      setPendingPayoutRows(prev => removeFromPayoutRows(prev));
      setCompletedPayoutRows(prev => removeFromPayoutRows(prev));
      setDoctorPayouts(prev => removeFromPayoutRows(prev));
      if (editingDetailRowId === rowId) cancelEditDetailRow();

      setFinanceToast('Session deleted');
      reloadSelectedPayoutProfile().catch((err) => console.error('Background payout profile reload failed:', err));
      loadPayoutPageData(activeTab, { silent: true }).catch((err) => console.error('Background payout list reload failed:', err));
    } catch (error) {
      console.error('Failed to delete payout detail row:', error);
      alert(error?.message || 'Failed to delete session');
    } finally {
      setDeletingDetailRowId(null);
    }
  };

  const handleMarkAsPaidClick = async (payout) => {
    setPayoutToMark(payout);
    setShowConfirmModal(true);

    // The Pending tab loads a lightweight list (listOnly=true), where the backend returns
    // every amount as null for speed. The table hides those columns, but this dialog shows
    // them — so they rendered as "0 sessions / ₹0". It also leaves session_details empty,
    // which the confirm step needs. Pull the real figures for this one doctor on open.
    const needsDetails = payout && (payout.total_sessions == null || !(payout.session_details || []).length);
    if (activeTab !== 'pending' || !needsDetails) return;

    try {
      setMarkDetailsLoading(true);
      const pendingMy = pendingPayoutIstMonthYear(dateRange?.from);
      // psychologistId scopes the backend scan to this one therapist (~78% faster than
      // computing the whole roster just to fill this dialog).
      const res = await financeApi.getPendingPayouts({ month: pendingMy.month, year: pendingMy.year, psychologistId: payout.psychologist_id });
      const full = (res?.data?.payouts || []).find((p) => p.psychologist_id === payout.psychologist_id);
      if (full) setPayoutToMark((prev) => (prev && prev.psychologist_id === payout.psychologist_id ? { ...prev, ...full } : prev));
    } catch (err) {
      console.error('Failed to load payout details for confirmation:', err);
    } finally {
      setMarkDetailsLoading(false);
    }
  };

  const handleConfirmMarkAsPaid = async () => { await runMarkAsPaid(); };

  // extra: { tds_percent, receipt_no } when a payout receipt was sent first.
  const runMarkAsPaid = async (extra = {}) => {
    if (!payoutToMark) return false;
    let ok = false;

    try {
      setShowConfirmModal(false);
      setMarkingAsPaid(payoutToMark.psychologist_id);
      
      // Format dates for API
      let dateFrom = null;
      let dateTo = null;
      if (hasDateRangeBounds(dateRange)) {
        dateFrom = formatIstCalendarYmd(dateRange.from) || null;
        dateTo = formatIstCalendarYmd(dateRange.to) || null;
      }

      // month/year is sent as a fallback: the backend needs sessionIds OR dateFrom/dateTo OR
      // month/year. On the Pending tab session_details can be empty (listOnly payload), and
      // if no date range is picked dateFrom/dateTo are null too — without this the request
      // failed with "Either sessionIds, month/year, or dateFrom/dateTo are required".
      const pendingMy = pendingPayoutIstMonthYear(dateRange?.from);

      const response = await financeApi.markPayoutAsPaid({
        psychologist_id: payoutToMark.psychologist_id,
        sessionIds: (payoutToMark.session_details || [])
          .filter((session) => (session.payout_status || session.payment_status || 'pending') === 'pending')
          .map((session) => session.session_id)
          .filter(Boolean),
        dateFrom,
        dateTo,
        month: pendingMy.month,
        year: pendingMy.year,
        ...extra,
      });

      if (response.success) {
        ok = true;
        setShowReceiptPreview(false);
        // Switch first, then load completed payouts explicitly to avoid stale-tab fetches.
        setActiveTab('completed');
        await loadPayoutPageData('completed');
      } else if (!extra.receipt_no) {
        alert(response.message || 'Failed to mark payout as paid');
      }
    } catch (err) {
      console.error('Failed to mark payout as paid:', err);
      if (!extra.receipt_no) alert(err?.message || 'Failed to mark payout as paid. Please try again.');
    } finally {
      setMarkingAsPaid(null);
      // Keep the receipt popup (and its payout) open on failure so it can say what happened.
      if (ok || !extra.receipt_no) setPayoutToMark(null);
    }
    return ok;
  };

  const handleCancelMarkAsPaid = () => {
    setShowConfirmModal(false);
    setShowReceiptPreview(false);
    setPayoutToMark(null);
  };

  const getPayoutDisplayAmount = (payout, tab = activeTab) => {
    if (!payout) return 0;
    if (tab === 'pending') {
      return parseFloat(
        payout.pending_payout_amount ??
        payout.total_doctor_wallet ??
        payout.net_payout ??
        0
      ) || 0;
    }
    return parseFloat(
      payout.total_doctor_wallet ??
      payout.net_payout ??
      payout.pending_payout_amount ??
      0
    ) || 0;
  };

  const getPayoutState = (payout, tab = activeTab) => {
    if (tab === 'completed') return 'paid';
    const explicitState = String(payout?.payout_state || payout?.payment_status || '').toLowerCase();
    if (explicitState) return explicitState;
    return getPayoutDisplayAmount(payout, tab) > 0 ? 'pending' : 'not_due';
  };

  const canMarkPayoutAsPaid = (payout) =>
    activeTab === 'pending' &&
    getPayoutState(payout, 'pending') === 'pending' &&
    (payout?.can_mark_paid === true || getPayoutDisplayAmount(payout, 'pending') > 0);

  // Full-page spinner only for the first load; filter / tab changes keep the page on screen.
  if (!isLoading) everLoaded.current = true;
  if (authLoading || (isLoading && !everLoaded.current)) {
    return (
      <FinancePage title="Payouts & Payments">
        <PageSpinner />
      </FinancePage>
    );
  }

  const pendingTotal = pendingTabAmount;
  const completedTotal = completedTabAmount;
  const pendingSessions = pendingPayoutRows.reduce((sum, payout) => sum + (Number(payout.total_sessions) || 0), 0);
  const completedSessions = completedPayoutRows.reduce((sum, payout) => sum + (Number(payout.total_sessions) || 0), 0);
  const totalSessions = activeTab === 'pending' 
    ? pendingSessions
    : completedSessions;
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
  const selectedProfileSessions = selectedPayoutProfile?.sessions || null;
  const selectedProfileSummary = selectedPayoutProfile?.summary || null;
  const selectedDetailRowsAll = selectedProfileSessions || selectedPayout?.session_details || [];
  // Each tab's breakdown must show only ITS OWN rows. The profile endpoint returns every
  // session in the range — paid, unpaid and 'void' (cancelled/refunded) alike — so without
  // this both popups showed the same full list:
  //   • Pending tab   → only what is STILL OWED  ('pending' / 'not_due')
  //   • Completed tab → only what was ACTUALLY PAID ('paid')
  // 'void' rows are excluded from both: a cancelled session is owed to nobody and was never
  // paid, and including it made the list stop footing to the amount in the header.
  const selectedDetailRows = selectedDetailRowsAll.filter((session) => {
    const raw = session.payout_status ?? session.payment_status;
    // Payout rows carry no status field — the endpoint already scoped them to this tab
    // (pending returns only unpaid, completed only paid), so keep them as-is.
    if (raw == null || raw === '') return true;
    const st = String(raw).toLowerCase();
    return activeTab === 'pending' ? (st === 'pending' || st === 'not_due') : st === 'paid';
  });
  const detailClientSearchTerm = detailClientSearch.trim().toLowerCase();
  const visibleSelectedDetailRows = detailClientSearchTerm
    ? selectedDetailRows.filter((session) => {
      const clientName = String(session.client_name || '').toLowerCase();
      const clientEmail = String(session.client_email || '').toLowerCase();
      return clientName.includes(detailClientSearchTerm) || clientEmail.includes(detailClientSearchTerm);
    })
    : selectedDetailRows;
  // Order the breakdown chronologically — the payout endpoints return rows grouped by the
  // query that produced them (completed, then not-due), which read as random dates on screen.
  visibleSelectedDetailRows.sort((a, b) => {
    const da = String(a.session_date || a.scheduled_date || '');
    const db = String(b.session_date || b.scheduled_date || '');
    if (da !== db) return da < db ? -1 : 1;
    return String(a.scheduled_time || '').localeCompare(String(b.scheduled_time || ''));
  });
  const selectedDetailCount = visibleSelectedDetailRows.length;
  const isUsingProfileRows = Array.isArray(selectedProfileSessions);
  const selectedSummaryTotalSessions = selectedProfileSummary?.total_sessions ?? selectedPayout?.profile_total_sessions ?? selectedPayout?.total_sessions ?? 0;
  const selectedSummaryCompletedSessions = selectedProfileSummary?.completed_sessions ?? selectedPayout?.completed_sessions ?? selectedPayout?.total_sessions ?? 0;
  const selectedSummaryCompanyEarnings = selectedProfileSummary?.company_earnings ?? selectedPayout?.profile_company_earnings ?? selectedPayout?.total_company_commission ?? 0;
  const selectedSummaryPendingPayout = selectedProfileSummary?.payout_pending ?? getPayoutDisplayAmount(selectedPayout, activeTab);
  const selectedSummaryNotDue = selectedProfileSummary?.payout_not_due ?? selectedPayout?.profile_payout_not_due ?? 0;
  /**
   * Completed / pending counts for the summary, derived from the SAME rows the table below
   * renders and via the SAME display rule it uses — so the header can never disagree with the
   * list underneath it. (A backend counter would be a second source of truth for the same
   * number, which is exactly how these screens drift apart.)
   */
  const selectedStatusCounts = selectedDetailRowsAll.reduce((acc, session) => {
    const rawStatus = session.status || (activeTab === 'pending' ? 'completed' : 'paid');
    const shown = String(displaySessionStatus({ ...session, status: rawStatus }) || rawStatus).toLowerCase();
    if (shown === 'completed') acc.completed += 1;
    else if (shown === 'pending') acc.pending += 1;
    return acc;
  }, { completed: 0, pending: 0 });
  // On the Completed tab the headline figure is what was PAID, not what is pending — showing
  // "Pending Payout ₹6,750" above a list of ₹1,43,000 of settled sessions made no sense.
  const selectedSummaryPaidPayout = selectedProfileSummary?.payout_paid
    ?? selectedPayout?.profile_payout_paid
    ?? getPayoutDisplayAmount(selectedPayout, 'completed');
  const selectedDetailTotals = visibleSelectedDetailRows.reduce((acc, session) => {
    acc.amount += Number(session.session_amount || 0);
    acc.doctor += Number((isUsingProfileRows ? session.doctor_amount : session.doctor_wallet) || 0);
    acc.company += Number((isUsingProfileRows ? session.company_amount : session.company_commission) || 0);
    return acc;
  }, { amount: 0, doctor: 0, company: 0 });
  const selectedDoctorName = [
    selectedPayout?.psychologist?.first_name,
    selectedPayout?.psychologist?.last_name,
  ].filter(Boolean).join(' ').trim() || selectedPayoutProfile?.doctor?.name || 'Therapist';

  const handleDownloadPayoutExcel = async () => {
    if (!visibleSelectedDetailRows.length) return;
    const dateFrom = hasDateRangeBounds(dateRange) ? formatIstCalendarYmd(dateRange.from) : null;
    const dateTo = hasDateRangeBounds(dateRange) ? formatIstCalendarYmd(dateRange.to) : null;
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
        status: activeTab === 'pending' ? 'Pending Payout' : 'Paid',
        total_sessions: selectedSummaryTotalSessions,
        // Same derived counts the popup shows, so the export can't disagree with the screen.
        completed_sessions: selectedStatusCounts.completed,
        pending_sessions: selectedStatusCounts.pending,
        company_earnings: Number(selectedSummaryCompanyEarnings || 0),
        pending_payout: Number(selectedSummaryPendingPayout || 0),
        not_due_payout: Number(selectedSummaryNotDue || 0),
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
        <Tabs selectedKey={activeTab} onSelectionChange={(k) => handleTabChange(String(k))}>
          <TabList aria-label="Payouts" className="overflow-x-auto">
            <Tab id="pending" count={pendingTabCount}>Pending payouts</Tab>
            <Tab id="completed" count={completedTabCount}>Completed payouts</Tab>
          </TabList>
        </Tabs>

        {/* Summary Cards */}
        {!isPendingFastList && <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Pending payout" value={`₹${pendingTotal.toLocaleString('en-IN')}`} valueClassName="text-status-orange-text" className={activeTab === 'pending' ? 'ring-2 ring-inset ring-status-orange-background' : ''} />
          <StatCard label="Completed payout" value={`₹${completedTotal.toLocaleString('en-IN')}`} valueClassName="text-accent-700" className={activeTab === 'completed' ? 'ring-2 ring-inset ring-accent-200' : ''} />
          <StatCard label="Pending sessions" value={pendingSessions} />
          <StatCard label="Completed sessions" value={completedSessions} />
        </div>}

        {error ? (
          <div role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {error}
          </div>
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
                        const payoutState = getPayoutState(payout, activeTab);
                        const payoutStyle = PAYOUT_STYLES[payoutState] || PAYOUT_STYLES.pending;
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
                                ₹{(payout.total_company_commission || 0).toLocaleString('en-IN')}
                              </td>
                              <td className="whitespace-nowrap font-semibold text-accent-700">
                                ₹{getPayoutDisplayAmount(payout, activeTab).toLocaleString('en-IN')}
                              </td>
                            </>
                          )}
                          <td className="whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-caption-1-regular font-medium rounded-full ${payoutStyle.cls}`}>
                              {payoutState === 'pending' ? 'Pending Payout' : payoutStyle.label}
                            </span>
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
                                {canMarkPayoutAsPaid(payout) && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem 
                                      onClick={() => handleMarkAsPaidClick(payout)}
                                      disabled={markingAsPaid === payout.psychologist_id}
                                      className="cursor-pointer text-accent-700"
                                    >
                                      {markingAsPaid === payout.psychologist_id ? (
                                        <>
                                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                          Marking...
                                        </>
                                      ) : (
                                        <>
                                          <Check className="h-4 w-4 mr-2" />
                                          Mark as Paid
                                        </>
                                      )}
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
                      <span className="text-text-secondary">{activeTab === 'pending' ? 'Completed Sessions:' : 'Paid Sessions:'}</span>
                      <span className="ml-2 font-semibold text-text-primary">
                        {markDetailsLoading ? '…' : (payoutToMark.total_sessions ?? 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-secondary">{activeTab === 'pending' ? 'Pending Payout:' : 'Therapist wallet:'}</span>
                      <span className="ml-2 font-semibold text-accent-700">
                        {markDetailsLoading ? '…' : `₹${getPayoutDisplayAmount(payoutToMark, activeTab).toLocaleString('en-IN')}`}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 justify-end">
                  <Button variant="secondary"
                    onClick={handleCancelMarkAsPaid}>
                    Cancel
                  </Button>
                  {activeTab === 'pending' && (
                    <Button variant="secondary" leadingIcon={RiFileTextLine}
                      onClick={() => { setShowConfirmModal(false); setShowReceiptPreview(true); }}
                      disabled={markDetailsLoading}>
                      Preview receipt &amp; send
                    </Button>
                  )}
                  <Button
                    onClick={handleConfirmMarkAsPaid}
                    disabled={markDetailsLoading}>
                    {markDetailsLoading
                      ? <><Loader2 className="h-4 w-4 animate-spin" />Loading…</>
                      : <><Check className="h-4 w-4" />Mark as Paid</>}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mark as Paid → payout receipt: preview, then send + mark as paid */}
        {showReceiptPreview && payoutToMark && (() => {
          const my = pendingPayoutIstMonthYear(dateRange?.from);
          return (
            <PayoutReceiptPreview
              payout={payoutToMark}
              month={my.month}
              year={my.year}
              payoutAmount={getPayoutDisplayAmount(payoutToMark, 'pending')}
              onBack={() => { setShowReceiptPreview(false); setShowConfirmModal(true); }}
              onClose={handleCancelMarkAsPaid}
              onConfirm={runMarkAsPaid}
            />
          );
        })()}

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
                      disabled={!visibleSelectedDetailRows.length || selectedPayoutProfileLoading}>
                      Excel
                    </Button>
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                      onClick={() => {
                        setSelectedPayout(null);
                        setSelectedPayoutProfile(null);
                        setSelectedPayoutProfileError(null);
                        setDetailClientSearch('');
                      }} />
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
                      Completed: <span className="font-medium text-text-secondary">{selectedStatusCounts.completed}</span>
                      {' · '}
                      Pending: <span className="font-medium text-text-secondary">{selectedStatusCounts.pending}</span>
                    </p>
                  </div>
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">Company Earnings</label>
                    <p className="mt-1 text-title-3-regular font-semibold text-text-primary">
                      ₹{Number(selectedSummaryCompanyEarnings || 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">
                      {activeTab === 'pending' ? 'Pending Payout' : 'Paid Payout'}
                    </label>
                    <p className="mt-1 text-title-3-regular font-semibold text-accent-700">
                      ₹{Number((activeTab === 'pending' ? selectedSummaryPendingPayout : selectedSummaryPaidPayout) || 0).toLocaleString('en-IN')}
                    </p>
                    {activeTab === 'pending' && (
                      <p className="mt-0.5 text-caption-1-regular text-text-secondary">Not yet due: ₹{Number(selectedSummaryNotDue || 0).toLocaleString('en-IN')}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-body-regular font-medium text-text-secondary">Status</label>
                    <p className="mt-1">
                      <span className={`inline-flex px-2 py-1 text-caption-1-regular font-medium rounded-full ${
                        activeTab === 'pending' 
                          ? 'bg-status-yellow-background text-status-yellow-text'
                          : 'bg-accent-100 text-accent-700'
                      }`}>
                        {activeTab === 'pending' ? 'Pending Payout' : 'Paid'}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Session Details */}
                {selectedPayoutProfileLoading ? (
                  <div className="py-10 text-center text-text-secondary">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading full session breakdown...
                  </div>
                ) : selectedPayoutProfileError ? (
                  <div className="rounded-lg border border-status-yellow-background bg-status-yellow-background px-4 py-3 text-body-regular text-status-yellow-text">
                    {selectedPayoutProfileError}. Showing payout-only rows.
                  </div>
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
                            const isProfileRow = isUsingProfileRows;
                            const rawStatus = session.status || (activeTab === 'pending' ? 'completed' : 'paid');
                            // Show past-due "booked" as "pending", matching the admin dashboard.
                            const status = displaySessionStatus({ ...session, status: rawStatus }) || rawStatus;
                            const statusKey = String(status || '').toLowerCase();
                            const payoutStatus = isProfileRow
                              ? session.payout_status
                              : (activeTab === 'pending' ? 'pending' : 'paid');
                            const payoutStyle = PAYOUT_STYLES[payoutStatus] || PAYOUT_STYLES.not_due;
                            // Same resolution as the Excel export, so the two can never disagree.
                            const companyAmount = Number(session.company_commission ?? session.company_amount ?? 0);
                            const doctorAmount = Number(session.doctor_wallet ?? session.doctor_amount ?? 0);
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
                                  {session.package_label || session.session_type_label || session.session_type?.replace(/_/g, ' ') || '-'}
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
                                  ) : inr(doctorAmount)}
                                </td>
                                <td className={`px-4 py-2.5 text-right ${Number(companyAmount) < 0 ? 'text-text-tertiary' : 'text-accent-700'}`}>
                                  {isEditing ? (
                                    <input
                                      type="number"
                                      value={detailEditValues.company_amount}
                                      onChange={(e) => updateDetailEditValue('company_amount', e.target.value)}
                                      className={`${FIELD_SM} w-24 text-right`}
                                    />
                                  ) : inr(companyAmount)}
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
                              <td className="text-right text-accent-700">{inr(selectedDetailTotals.doctor)}</td>
                              <td className="text-right text-accent-700">{inr(selectedDetailTotals.company)}</td>
                              <td colSpan={2} />
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </TableScroll>
                    {isUsingProfileRows && (
                      <p className="border-t border-separator-border px-4 py-2.5 text-caption-1-regular text-text-tertiary">
                        A package is paid on its first session while the therapist&apos;s commission is split across all
                        its sessions, so follow-ups can show ₹0 received while still showing the per-session therapist share.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </FinancePage>
  );
}
