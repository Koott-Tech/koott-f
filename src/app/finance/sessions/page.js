'use client';

import { useState, useEffect, useRef } from 'react';
import { RiCalendar2Line, RiCloseLine, RiMore2Fill, RiPencilLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Calendar, Search, Filter, Eye, Edit, Clock, Loader2, CheckCircle, XCircle, Phone, Mail, Package, Check, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/admin/kit/RowMenu';
import { financeApi } from '@/lib/api/staff';
import { useNotification } from '@/contexts/NotificationContext';
import { Pagination } from '@/components/board/base/pagination/pagination';
import DateRangePicker from '@/components/admin/kit/RangePresetPicker';
import LoadError from '@/components/finance/LoadError';
import { loadAllPages } from '@/lib/loadAllPages';
import AdminEditSessionModal from '@/components/staff/AdminEditSessionModal';
import { personName } from '@/components/admin/bookings/forms/formUtils';
import { hasDateRangeBounds } from '@/lib/dateRangeBounds';
import { formatIstCalendarYmd, istCalendarMonthBounds } from '@/lib/istCalendarDates';
import { sessionBookedAtIso } from '@/lib/sessionBookedAt';
import { CARD, FIELD, FinancePage, PageSpinner, TABLE, TableScroll } from '@/components/finance/financeUi';
import { Tabs, TabList, Tab } from '@/components/board/base/tabs/tabs';
import { EmptyState, StatCard } from '@/components/admin/kit';
import { commissionEdit, paise } from '@/lib/payouts';
import { WaitsLabel } from '@/components/finance/WaitsForRate';
import RateReason from '@/components/finance/RateReason';
import { childNameOf } from '@/lib/childName';

export default function FinanceSessionsPage() {
  const { showError, showSuccess } = useNotification();
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSessionDetailsOpen, setIsSessionDetailsOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionDetailsLoading, setSessionDetailsLoading] = useState(false);
  const [isEditSessionOpen, setIsEditSessionOpen] = useState(false);
  const [selectedEditSession, setSelectedEditSession] = useState(null);
  const [isEditingCommission, setIsEditingCommission] = useState(false);
  const [commissionEditValue, setCommissionEditValue] = useState('');
  const [commissionSaving, setCommissionSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sessionFilterType, setSessionFilterType] = useState('all');
  
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSessions, setTotalSessions] = useState(0);
  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [openRowId, setOpenRowId] = useState(null);

  // Today's stats — fetched once on mount, independent of page filters
  const [todayStats, setTodayStats] = useState(null);
  const [todayStatsLoading, setTodayStatsLoading] = useState(true);
  const [todayError, setTodayError] = useState('');
  const [loadError, setLoadError] = useState('');
  const loadSeq = useRef(0);
  const [detailsFailed, setDetailsFailed] = useState(null); // the row whose details could not be read

  const loadToday = async () => {
    setTodayStatsLoading(true);
    setTodayError('');
    try {
      const today = formatIstCalendarYmd(new Date());
      const res = await financeApi.getDashboard({
        dateFrom: today,
        dateTo: today,
        includeCharts: false,
      });
      if (res?.success) {
        const summary = res.data?.summary || {};
        setTodayStats({
          totalOrders: summary.total_sessions || 0,
          totalAmount: summary.total_revenue || 0,
        });
      }
    } catch (e) {
      setTodayError("Today's figures could not be loaded. Please try again.");
    } finally {
      setTodayStatsLoading(false);
    }
  };

  useEffect(() => { loadToday(); }, []);

  useEffect(() => {
    loadSessions();
  }, [filterStatus, dateRange]);

  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [filterStatus, sessionFilterType, searchTerm, dateRange]);

  const loadSessions = async () => {
    loadSeq.current += 1;
    const seq = loadSeq.current;
    try {
      setIsLoading(true);
      setLoadError('');

      const params = {
        dateBasis: 'booked',
        includeUnpaid: 'true',
      };

      if (filterStatus && filterStatus !== 'all') {
        params.status = filterStatus;
      }

      if (hasDateRangeBounds(dateRange)) {
        params.dateFrom = formatIstCalendarYmd(dateRange.from);
        params.dateTo = formatIstCalendarYmd(dateRange.to);
      }

      // Every page, so the count below is every booking in the range, not the first 500.
      const rows = await loadAllPages((page, limit) => financeApi.getSessions({ ...params, page, limit }), { rowsOf: (data) => data.sessions || [] });
      if (loadSeq.current === seq) setSessions(rows);
    } catch (error) {
      if (loadSeq.current !== seq) return;
      setLoadError(`The sessions could not be loaded: ${error?.message || 'please try again.'}`);
      setSessions([]);
    } finally {
      if (loadSeq.current === seq) setIsLoading(false);
    }
  };

  const handleViewSession = async (session) => {
    if (!session?.id) return;
    setSelectedSession(null);
    setDetailsFailed(null);
    setIsSessionDetailsOpen(true);
    setSessionDetailsLoading(true);
    setIsEditingCommission(false);
    setCommissionEditValue('');
    try {
      const response = await financeApi.getSessionDetails(session.id);
      const sessionData = response.data?.session ?? (response.data && typeof response.data === 'object' && response.data.id ? response.data : null);
      setSelectedSession(sessionData || session);
    } catch (err) {
      setDetailsFailed({ session, message: `The session could not be loaded: ${err?.message || 'please try again.'}` });
    } finally {
      setSessionDetailsLoading(false);
    }
  };

  const handleEditSession = async (session) => {
    if (!session?.id) return;
    try {
      const response = await financeApi.getSessionDetails(session.id);
      const sessionData = response.data?.session;
      if (!sessionData) throw new Error('no session in the answer');
      setSelectedEditSession(sessionData);
      setIsEditSessionOpen(true);
    } catch (err) {
      // Not opened from the list's row: it lacks fields (notes, payment) that saving would clear.
      showError('The session could not be loaded, so it cannot be edited. Please try again.', 'Load Error');
    }
  };

  const handleSaveCommission = async () => {
    if (!selectedSession?.id) return;
    const val = parseFloat(commissionEditValue);
    if (isNaN(val)) {
      showError('Enter a valid commission amount');
      return;
    }
    const { sessionAmount = 0, companyCommission = null, doctorWallet = null } = getCommissionSplit(selectedSession) || {};
    const { problem, body } = commissionEdit(
      { session_amount: sessionAmount, company_amount: val, doctor_amount: val === companyCommission ? doctorWallet : paise(sessionAmount - val) },
      { session_amount: sessionAmount, company_amount: companyCommission, doctor_amount: doctorWallet },
      { status: selectedSession.status },
    );
    if (problem) {
      showError(problem);
      return;
    }
    if (!body) {
      setIsEditingCommission(false); // nothing changed, nothing to save
      return;
    }
    try {
      setCommissionSaving(true);
      const resp = await financeApi.updateSessionCommission(selectedSession.id, body);
      if (!resp?.success) throw new Error(resp?.message || 'Failed to save');
      // What koott-b saved, not what was typed: a package session has its own part of the price.
      const { session_amount, commission_amount, doctor_wallet } = resp.data || {};
      if ([session_amount, commission_amount, doctor_wallet].some((v) => v == null)) {
        await handleViewSession(selectedSession);
      } else {
        setSelectedSession({
          ...selectedSession,
          rate_reason: null, // it was for the old amount
          commission: { ...(selectedSession.commission || {}), session_amount, commission_amount },
          commission_split: {
            ...(selectedSession.commission_split || { commission_payment_status: selectedSession.commission?.payment_status || null }),
            session_amount,
            company_commission: commission_amount,
            doctor_wallet,
            waits_for_rate: false,
            wait_reason: null,
            source: 'commission_history',
          },
        });
      }
      setIsEditingCommission(false);
      showSuccess('Commission updated successfully');
    } catch (err) {
      showError(err.message || 'Failed to update commission');
    } finally {
      setCommissionSaving(false);
    }
  };

  const normRel = (r) => (Array.isArray(r) ? r[0] : r) ?? null;

  const getAmountPaid = (session) => {
    if (!session) return null;
    if (session.session_type === 'assessment' || session.type === 'assessment') {
      if (session.amount !== undefined && session.amount !== null) return session.amount;
    }
    if (session.price !== undefined && session.price !== null) return session.price;
    if (session.package && session.package.price !== undefined && session.package.price !== null) return session.package.price;
    return null;
  };

  const getStatusColor = (status, booking) => {
    const isTimePassed = () => {
      if (!booking?.scheduled_date || !booking?.scheduled_time) return false;
      return new Date(`${booking.scheduled_date}T${booking.scheduled_time}`) < new Date();
    };
    switch (status) {
      case 'completed': return 'bg-accent-100 text-accent-700';
      case 'cancelled':
      case 'canceled':
      case 'refunded': return 'bg-status-rose-background text-status-rose-text';
      case 'no_show':
      case 'noshow': return 'bg-status-orange-background text-status-orange-text';
      case 'rescheduled': return 'bg-status-yellow-background text-status-yellow-text';
      case 'booked':
        return isTimePassed() ? 'bg-background-tertiary-default text-text-secondary' : 'bg-accent-700/10 text-accent-700';
      default: return 'bg-background-tertiary-default text-text-primary';
    }
  };

  const getStatusText = (status, booking) => {
    const isTimePassed = () => {
      if (!booking?.scheduled_date || !booking?.scheduled_time) return false;
      return new Date(`${booking.scheduled_date}T${booking.scheduled_time}`) < new Date();
    };
    switch (status) {
      case 'completed': return 'Completed';
      case 'cancelled':
      case 'canceled': return 'Cancelled';
      case 'refunded': return 'Refunded';
      case 'no_show':
      case 'noshow': return 'No Show';
      case 'rescheduled': return 'Rescheduled';
      case 'booked': return isTimePassed() ? 'Pending' : 'Booked';
      default: return status?.charAt(0).toUpperCase() + status?.slice(1) || 'Unknown';
    }
  };

  const formatTime = (time) => {
    if (!time) return 'N/A';
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getScheduledDateValue = (booking) => booking?.scheduled_date || null;

  const getScheduledTimeValue = (booking) => booking?.scheduled_time || null;

  const getClientDisplayName = (booking) =>
    `${booking?.client?.first_name || ''} ${booking?.client?.last_name || ''}`.trim() || '—';

  const getPsychologistDisplayName = (booking) =>
    `${booking?.psychologist?.first_name || ''} ${booking?.psychologist?.last_name || ''}`.trim() || '—';

  const getPriceDisplayAmount = (booking) => {
    const n = booking?.amount ?? booking?.price;
    if (n == null || n === '' || Number.isNaN(Number(n))) return 0;
    return Number(n);
  };

  // One couple session bought on the website: stored as "Individual Session", and only its plan
  // (package_id) says couple. koott-b's list writes 'Individual' where an old row has no type at all.
  const isSingleCouple = (booking) => booking?.is_couple === true && !booking.package_group_id
    && !((Number(booking.session_count) || 1) > 1) && !!booking.session_type
    && booking.session_type !== 'Individual' && !/package/i.test(booking.session_type);

  const deriveSessionType = (booking) => {
    const type = booking?.session_type || null;
    // is_couple since story 5.5: an old Wix couple package is stored as 'package'.
    const isCouple = booking?.is_couple === true || type === 'couple';
    const isChild = !!booking?.package_parent_booking_id && !!booking?.session_index;
    // session_type='package' with session_count=1 and no series evidence = single plan-credit booking → treat as individual
    const hasSeriesEvidence = (booking?.session_count ?? 0) > 1
      || booking?.package_session_number != null
      || !!booking?.package_id
      || !!booking?.package
      || isChild;
    const isPkg = (type === 'package' && hasSeriesEvidence) || !!booking?.package_id || !!booking?.package || isChild;

    const pkgNum = booking?.package_session_number ?? null;
    const pkgTotal = booking?.session_count ?? null;
    const hasPlan = false;
    const pkgSuffix = pkgNum && pkgTotal ? ` (${pkgNum}/${pkgTotal})` : pkgNum ? ` (${pkgNum})` : pkgTotal && pkgTotal > 1 ? ` (1/${pkgTotal})` : '';

    if (isSingleCouple(booking)) return 'Couple';
    if (isCouple && (hasPlan || isPkg)) return `Couple Package${pkgSuffix}`;
    if (isCouple) return 'Couple';
    if (type === 'assessment') return 'Assessment';
    if (type === 'discovery') return 'Discovery';
    if (type === 'free_assessment') return 'Free Assessment';
    if (hasPlan || (isPkg && pkgNum)) return `Package${pkgSuffix}`;
    if (isChild) return pkgTotal ? `Session ${booking.session_index} of ${pkgTotal} (Package)` : `Session ${booking.session_index} (Package)`;
    if (isPkg) return pkgTotal && pkgTotal > 1 ? `Package (1/${pkgTotal})` : 'Package';
    return 'Individual';
  };

  const deriveSessionTypeKey = (booking) => {
    const label = deriveSessionType(booking).toLowerCase();
    if (label.includes('couple')) return 'couple';
    if (label.includes('package')) return 'package';
    return 'individual';
  };

  const derivePaymentMethod = (booking) => {
    if (String(booking.source || '').toLowerCase() === 'admin_manual') return 'Admin';
    // Rs.0 package follow-ups aren't "Free": the whole package price sits on session #1 and
    // the follow-ups inherit its method.
    if (deriveSessionType(booking).toLowerCase().includes('package')) return 'Razorpay';
    if (getPriceDisplayAmount(booking) === 0) return 'Free';
    return 'Razorpay';
  };

  const formatBookedAt = (isoString) => {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getCommissionSplit = (session) => {
    const split = session?.commission_split || null;
    if (split) {
      return {
        sessionAmount: Number(split.session_amount || 0),
        companyCommission: split.company_commission == null ? null : Number(split.company_commission || 0),
        doctorWallet: split.doctor_wallet == null ? null : Number(split.doctor_wallet || 0),
        paymentStatus: split.commission_payment_status || split.payment_status || null,
        paidTo: split.paid_to || null,
        wait_reason: split.wait_reason || null,
      };
    }

    const commission = session?.commission || null;
    if (commission) {
      const sessionAmount = Number(commission.session_amount || session?.price || 0);
      const companyCommission = commission.commission_amount === null ? null : Number(commission.commission_amount || 0);
      return {
        sessionAmount,
        companyCommission,
        doctorWallet: companyCommission === null ? null : Math.max(0, sessionAmount - companyCommission),
        paymentStatus: commission.payment_status || null,
      };
    }

    if (session?.therapist_commission != null && session?.price != null) {
      const sessionAmount = Number(session.price || 0);
      const doctorWallet = Number(session.therapist_commission || 0);
      return {
        sessionAmount,
        companyCommission: Math.round((sessionAmount - doctorWallet) * 100) / 100,
        doctorWallet,
        paymentStatus: null,
      };
    }

    return null;
  };

  const normalizeStatus = (s) => (s === 'noshow' ? 'no_show' : (s || ''));

  const filteredSessions = sessions.filter(s => {
    const statusMatch = filterStatus === 'all' || normalizeStatus(s.status) === filterStatus;
    if (!statusMatch) return false;
    const typeMatch = sessionFilterType === 'all' || deriveSessionTypeKey(s) === sessionFilterType;
    if (!typeMatch) return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase().replace(/^#/, ''); // strip leading # if pasted from UI
    const clientName = getClientDisplayName(s).toLowerCase();
    const clientEmail = (s.client?.user?.email || s.client?.email || '').toLowerCase();
    const sessionId = (s.id || '').toLowerCase();
    const displayId = s.id
      ? String(s.id).slice(0, 6).toLowerCase()
      : (s.id || '').slice(0, 6).toLowerCase();
    return (
      clientName.includes(q) ||
      clientEmail.includes(q) ||
      sessionId.includes(q) ||
      displayId.includes(q)
    );
  });

  const displaySessions = [...filteredSessions].sort((a, b) => {
    const aBookedAt = sessionBookedAtIso(a);
    const bBookedAt = sessionBookedAtIso(b);
    const aMs = aBookedAt ? new Date(aBookedAt).getTime() : 0;
    const bMs = bBookedAt ? new Date(bBookedAt).getTime() : 0;
    if (aMs !== bMs) return bMs - aMs;

    const aDate = getScheduledDateValue(a) || '';
    const aTime = getScheduledTimeValue(a) || '';
    const bDate = getScheduledDateValue(b) || '';
    const bTime = getScheduledTimeValue(b) || '';
    const aDt = new Date(`${aDate}T${aTime}`).getTime();
    const bDt = new Date(`${bDate}T${bTime}`).getTime();
    return bDt - aDt;
  });

  useEffect(() => {
    const total = displaySessions.length;
    setTotalSessions(total);
    setTotalPages(Math.max(1, Math.ceil(total / itemsPerPage)));
  }, [displaySessions, itemsPerPage]);

  const paginatedSessions = displaySessions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const statusTabs = [
    { value: 'all', label: 'All' },
    { value: 'booked', label: 'Booked' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'rescheduled', label: 'Rescheduled' },
    { value: 'no_show', label: 'No Show' }
  ];

  const sessionTypeTabs = [
    { value: 'all', label: 'All Types' },
    { value: 'individual', label: 'Individual' },
    { value: 'couple', label: 'Couple' },
    { value: 'package', label: 'Package' }
  ];

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Any session where payment was done manually (cash/in-person/plan-credit)
  // needs finance team verification — same as the "Manual" badge logic
  const isManualSession = (s) => {
    if (!s) return false;
    // Admin-created sessions
    if (s.source === 'admin_manual') return true;
    return false;
  };

  const handleVerifyPayment = async () => {
    if (!verifyTarget || isVerifying) return;
    setIsVerifying(true);
    try {
      const res = await financeApi.verifyPayment(verifyTarget.id);
      if (!res?.success) throw new Error(res?.error || res?.message || 'Failed');
      showSuccess('Payment verified ✓', 'Verified');
      setVerifyTarget(null);
      loadSessions();
    } catch (e) { showError(e.message || 'Failed to verify', 'Error'); }
    finally { setIsVerifying(false); }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await financeApi.deleteSession(deleteTarget.id);
      if (!res?.success) throw new Error(res?.message || 'Failed to delete');
      showSuccess('Session deleted', 'Deleted');
      setDeleteTarget(null);
      loadSessions();
    } catch (e) { showError(e.message || 'Failed to delete', 'Error'); if (e.code === 'SESSION_CHANGED') loadSessions(); }
    finally { setIsDeleting(false); }
  };

  const handleCancelRefundConfirm = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);
    try {
      const res = await financeApi.cancelRefundSession(cancelTarget.id);
      if (!res?.success) throw new Error(res?.error || 'Failed');
      showSuccess(res.message || 'Session cancelled. The refund is waiting for Operations to approve.', 'Cancelled');
      setCancelTarget(null);
      loadSessions();
    } catch (e) { showError(e.message || 'Failed to cancel', 'Error'); if (e.code === 'SESSION_CHANGED') loadSessions(); }
    finally { setIsCancelling(false); }
  };

  if (isLoading && sessions.length === 0) {
    return (
      <FinancePage title="Session revenue">
        <PageSpinner />
      </FinancePage>
    );
  }

  return (
    <FinancePage maxWidth="max-w-7xl" title="Session revenue" description="Every booking in the range, with its price, payment and status.">
        {/* Today */}
        <section aria-label="Today" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Sales today" value={todayStatsLoading ? '…' : !todayStats ? '—' : `₹${(todayStats.totalAmount || 0).toLocaleString('en-IN')}`} />
          <StatCard label="Orders today" value={todayStatsLoading ? '…' : !todayStats ? '—' : (todayStats.totalOrders || 0)} />
        </section>
        {todayError && <LoadError message={todayError} onRetry={loadToday} />}

        {/* Date Range + Search row */}
        <div className={`${CARD} p-3`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-body-medium text-text-secondary">Date range</span>
              <DateRangePicker
                selectedRange={dateRange}
                onSelect={setDateRange}
              />
            </div>
            <div className="flex-1">
              <div className="relative">
                <input
                  type="search"
                  aria-label="Search sessions"
                  placeholder="Search by client name, email or session ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`${FIELD} w-full`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Status and session type */}
        <Tabs selectedKey={filterStatus} onSelectionChange={(k) => setFilterStatus(String(k))}>
          <TabList aria-label="Filter by status" className="overflow-x-auto">
            {statusTabs.map((tab) => (
              <Tab key={tab.value} id={tab.value}>{tab.label}</Tab>
            ))}
          </TabList>
        </Tabs>
        <Tabs selectedKey={sessionFilterType} onSelectionChange={(k) => setSessionFilterType(String(k))}>
          <TabList aria-label="Filter by session type" className="overflow-x-auto">
            {sessionTypeTabs.map((tab) => (
              <Tab key={tab.value} id={tab.value}>{tab.label}</Tab>
            ))}
          </TabList>
        </Tabs>

        {/* Sessions Table */}
        {loadError && <LoadError message={loadError} onRetry={loadSessions} />}
        {!loadError && <TableScroll className={CARD}>
          <table className={TABLE}>
            <thead>
              <tr>
                <th>Session</th>
                <th>Client</th>
                <th>Therapist</th>
                <th>Status</th>
                <th>Price</th>
                <th>Created at</th>
                <th className="text-center!"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7}><PageSpinner label="Loading sessions" className="py-12" /></td></tr>
              ) : paginatedSessions.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={RiCalendar2Line} message={`No sessions found${searchTerm || filterStatus !== 'all' ? ' for current filters' : ''}.`} /></td></tr>
              ) : (
                paginatedSessions.map((booking) => {
                  const typeLabel = deriveSessionType(booking);
                  const typeKey = deriveSessionTypeKey(booking);
                  const typeColour = typeLabel.startsWith('Couple')
                    ? 'bg-status-rose-background text-status-rose-text'
                    : typeLabel.startsWith('Package') || typeLabel.includes('(Package)')
                      ? 'bg-accent-50 text-accent-700'
                      : typeLabel === 'Assessment' ? 'bg-accent-50 text-accent-700'
                      : typeLabel === 'Discovery'  ? 'bg-status-cyan-background text-status-cyan-text'
                      : 'bg-accent-50 text-accent-700';
                  const paymentLabel = derivePaymentMethod(booking);
                  const paymentColour = paymentLabel === 'Manual' || paymentLabel === 'Admin'
                    ? 'bg-status-orange-background text-status-orange-text'
                    : paymentLabel === 'Free'
                      ? 'bg-status-cyan-background text-status-cyan-text'
                      : 'bg-accent-50 text-accent-700';
                  const clientEmail = booking.client?.user?.email || booking.client?.email || booking.client_email || null;
                  const clientPhone = booking.client?.phone_number || booking.client_phone || null;

                  const isManual = isManualSession(booking);
                  const isVerified = booking.payment_verified === true;

                  return (
                    <tr key={booking.id} className={`transition-colors ${openRowId === booking.id ? 'bg-accent-700/5' : 'hover:bg-background-secondary-hover/60'}`}>
                      {/* Session */}
                      <td>
                        <div className="flex items-center gap-1.5">
                          <p className="font-medium text-text-primary text-caption-1-regular leading-snug">
                            {`ID: ${booking.id?.slice(0, 6).toUpperCase()}`}
                          </p>
                        </div>
                        <p className="text-text-secondary text-caption-1-regular mt-0.5">{formatDate(getScheduledDateValue(booking))} at {formatTime(getScheduledTimeValue(booking))}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span className={`inline-flex rounded-full px-1.5 py-0.5 text-caption-2-regular font-medium capitalize ${typeColour}`}>{typeLabel}</span>
                          {paymentLabel && <span className={`inline-flex rounded-full px-1.5 py-0.5 text-caption-2-regular font-medium ${paymentColour}`}>{paymentLabel}</span>}
                          {isManual && (
                            isVerified
                              ? <span title="Payment verified" className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-accent-50 text-accent-700 border border-accent-200">
                                  <CheckCircle className="h-2.5 w-2.5" />
                                </span>
                              : <span title="Pending verification" className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-status-yellow-background text-status-yellow-text border border-status-yellow-background">
                                  <Clock className="h-2.5 w-2.5" />
                                </span>
                          )}
                        </div>
                      </td>
                      {/* Client */}
                      <td>
                        {(() => { const nm = getClientDisplayName(booking); return <p className="text-text-primary font-medium truncate max-w-[180px]" title={nm}>{nm}</p>; })()}
                        {clientEmail && <div className="flex items-center gap-1 text-caption-1-regular text-text-tertiary mt-0.5 max-w-[200px]"><Mail className="h-3 w-3 shrink-0" /><span className="truncate" title={clientEmail}>{clientEmail}</span></div>}
                        {clientPhone && <div className="flex items-center gap-1 text-caption-1-regular text-text-tertiary mt-0.5"><Phone className="h-3 w-3 shrink-0" />{clientPhone}</div>}
                      </td>
                      {/* Therapist */}
                      <td className="text-text-secondary">{getPsychologistDisplayName(booking)}</td>
                      {/* Status */}
                      <td>
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-regular font-medium ${getStatusColor(booking.status, booking)}`}>
                          {getStatusText(booking.status, booking)}
                        </span>
                      </td>
                      {/* Price */}
                      <td className="text-text-secondary">
                        ₹{getPriceDisplayAmount(booking).toLocaleString('en-IN')}
                        {booking.payment_channel && (
                          <span
                            className={`ml-1.5 inline-flex rounded px-1.5 py-0.5 text-caption-2-regular font-semibold uppercase tracking-wide ${booking.payment_channel === 'razorpay' ? 'bg-accent-50 text-accent-700' : 'bg-accent-50 text-accent-700'}`}
                            title={booking.payment_channel === 'razorpay'
                              ? `Razorpay: fee ₹${Number(booking.gateway_fee || 0).toLocaleString('en-IN')}${booking.gateway_fee_estimated ? ' (estimated)' : ''}`
                              : 'Direct to company account, no fee'}
                          >
                            {booking.payment_channel === 'razorpay' ? 'Razorpay' : 'Bank'}
                          </span>
                        )}
                      </td>
                      {/* Created at */}
                      <td className="text-text-tertiary">{formatBookedAt(sessionBookedAtIso(booking))}</td>
                      {/* Actions */}
                      <td className="text-center">
                        <DropdownMenu open={openRowId === booking.id} onOpenChange={(o) => setOpenRowId(o ? booking.id : null)}>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="xs" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => handleViewSession(booking)} className="cursor-pointer">
                              <Eye className="h-4 w-4 mr-2" />View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleEditSession(booking)} className="cursor-pointer">
                              <Edit className="h-4 w-4 mr-2" />Edit
                            </DropdownMenuItem>
                            {isManual && !isVerified && (
                              <DropdownMenuItem onClick={() => setVerifyTarget(booking)} className="cursor-pointer text-accent-700">
                                <CheckCircle className="h-4 w-4 mr-2" />Approve Payment
                              </DropdownMenuItem>
                            )}
                            {!['cancelled', 'refunded', 'completed'].includes(booking.status) && (
                              <DropdownMenuItem onClick={() => setCancelTarget(booking)} className="cursor-pointer text-text-destructive">
                                <XCircle className="h-4 w-4 mr-2" />Cancel &amp; Refund
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => setDeleteTarget(booking)} className="cursor-pointer text-text-destructive">
                              <Trash2 className="h-4 w-4 mr-2" />Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </TableScroll>}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center pt-2">
            <Pagination page={currentPage} totalPages={totalPages} onChange={handlePageChange} />
          </div>
        )}

        {/* Total count */}
        {(displaySessions.length > 0 || totalSessions > 0) && (
          <div className="text-center text-body-regular text-text-secondary">
            Showing {paginatedSessions.length} of {totalSessions} session{totalSessions !== 1 ? 's' : ''}
            {filterStatus !== 'all' && (
              <>
                {' '}with status{' '}
                <span className="font-medium text-text-primary">
                  {filterStatus === 'no_show' ? 'No Show' : filterStatus.replace('_', ' ')}
                </span>
              </>
            )}
            {sessionFilterType !== 'all' && (
              <>
                {' '}in{' '}
                <span className="font-medium text-text-primary">
                  {sessionTypeTabs.find((tab) => tab.value === sessionFilterType)?.label || sessionFilterType}
                </span>
              </>
            )}
            {searchTerm && ` matching "${searchTerm}"`}
            {totalPages > 1 && ` — Page ${currentPage} of ${totalPages}`}
          </div>
        )}

        {/* Enhanced Session Details Modal (matches admin bookings) */}
        {isSessionDetailsOpen && (selectedSession || sessionDetailsLoading || detailsFailed) && (
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-2xl shadow-2xl max-w-5xl w-full max-h-[95vh] overflow-hidden flex flex-col border border-separator-border/80">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-separator-border bg-background-secondary-default/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-accent-700/10 flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-accent-700" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="text-body-regular font-semibold text-text-primary tracking-tight" role="heading" aria-level={2}>Session Details</div>

                    </div>
                    <p className="text-caption-1-regular text-text-secondary mt-0.5">
                      {selectedSession || detailsFailed ? `#${(selectedSession || detailsFailed.session).id?.slice(0, 8)}` : 'Loading...'}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                  onClick={() => { setIsSessionDetailsOpen(false); setIsEditingCommission(false); setCommissionEditValue(''); }} />
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6">
                {sessionDetailsLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 className="h-10 w-10 animate-spin text-accent-700" />
                  </div>
                ) : detailsFailed ? (
                  <LoadError message={detailsFailed.message} onRetry={() => handleViewSession(detailsFailed.session)} />
                ) : selectedSession ? (
                  <div className="space-y-5">
                    {/* Session Information */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3" role="heading" aria-level={3}>Session Information</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Session ID</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary font-mono">
                            #{selectedSession.id}
                          </div>
                        </div>
                        
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Status</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-caption-1-regular font-medium ${getStatusColor(selectedSession.status, selectedSession)}`}>
                              {getStatusText(selectedSession.status, selectedSession)}
                            </span>
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Session Type</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {!isSingleCouple(selectedSession) && (selectedSession.package_id || selectedSession.package) ? (
                              (() => {
                                const pkg = selectedSession.package || {};
                                const packageWord = deriveSessionType(selectedSession).startsWith('Couple') ? 'Couple Package' : 'Package';
                                let totalSessions = pkg.total_sessions ?? pkg.session_count ?? 0;
                                if (totalSessions === 0 && pkg.package_type) {
                                  const match = String(pkg.package_type).match(/\d+/);
                                  if (match) totalSessions = parseInt(match[0], 10);
                                }
                                const sessionNumber = pkg.session_number;
                                if (totalSessions > 0 && sessionNumber !== undefined && sessionNumber !== null) {
                                  return <>{packageWord} <span className="text-text-secondary">(Session {sessionNumber}/{totalSessions})</span></>;
                                }
                                if (totalSessions > 0) return <>{packageWord} <span className="text-text-secondary">({totalSessions} sessions)</span></>;
                                return packageWord;
                              })()
                            ) : (
                              deriveSessionType(selectedSession).startsWith('Couple') ? 'Couple' : 'Individual'
                            )}
                            <RateReason session={selectedSession} />
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Date</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {formatDate(selectedSession.scheduled_date || selectedSession.session_date)}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Time</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {formatTime(selectedSession.scheduled_time || selectedSession.session_time)}
                          </div>
                        </div>
                        {selectedSession.status === 'rescheduled' && selectedSession.original_scheduled_date && (
                          <div>
                            <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Original Scheduled Date</p>
                            <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-secondary">
                              {formatDate(selectedSession.original_scheduled_date)}
                            </div>
                          </div>
                        )}
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Booked at</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {formatBookedAt(sessionBookedAtIso(selectedSession))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Client Information */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3" role="heading" aria-level={3}>Client Information</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Full Name</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {(() => { const c = normRel(selectedSession.client); return c ? `${(c.first_name || '').trim()} ${(c.last_name || '').trim()}`.trim() || '—' : '—'; })()}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Email</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {normRel(selectedSession.client)?.email || normRel(selectedSession.client)?.user?.email || 'Not provided'}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Phone Number</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                            {normRel(selectedSession.client)?.phone_number || 'Not provided'}
                          </div>
                        </div>
                        {childNameOf(normRel(selectedSession.client)) && (
                          <div>
                            <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Child Name</p>
                            <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                              {childNameOf(normRel(selectedSession.client))}
                            </div>
                          </div>
                        )}
                        {normRel(selectedSession.client)?.child_age != null && (
                          <div>
                            <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Child Age</p>
                            <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                              {normRel(selectedSession.client).child_age} years
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Psychologist Information */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3" role="heading" aria-level={3}>Psychologist</div>
                      <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                        {(() => { const p = normRel(selectedSession.psychologist); return p ? `${(p.first_name || '').trim()} ${(p.last_name || '').trim()}`.trim() || '—' : '—'; })()}
                      </div>
                    </div>

                    {/* Package & Pricing Information */}
                    {selectedSession.package && (
                      <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                        <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3" role="heading" aria-level={3}>Package & Pricing</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Package Type</p>
                            <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                              {(() => {
                                const raw = (selectedSession.package.package_type || 'Package').replace(/_\d+$/, '') || 'Package';
                                return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
                              })()}
                            </div>
                          </div>
                          <div>
                            <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Package Price</p>
                            <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                              ₹{selectedSession.package.price}
                            </div>
                          </div>
                          {selectedSession.package.description && (
                            <div className="md:col-span-2">
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Description</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                                {selectedSession.package.description}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Payment / Amount Paid */}
                    {(() => {
                      const amountPaid = getAmountPaid(selectedSession);
                      if (amountPaid === null || amountPaid === undefined) return null;
                      const razorpayOrderId = selectedSession?.payment?.razorpay_order_id || null;
                      const paymentType = selectedSession?.payment?.payment_method || null;
                      return (
                        <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                          <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3" role="heading" aria-level={3}>Payment</div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Amount Paid</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary font-medium">
                                ₹{amountPaid}
                              </div>
                            </div>
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Payment Type</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                                {(() => {
                                  const raw = (paymentType || '').toLowerCase().trim();
                                  if (raw === 'inperson') return 'Manual (In Person)';
                                  if (raw === 'razorpay') return 'Razorpay';
                                  if (raw === 'cash' || raw === 'cash payment') return 'Cash';
                                  if (raw === 'upi') return 'UPI';
                                  if (raw === 'card' || raw === 'card payment') return 'Card';
                                  if (raw === 'netbanking' || raw === 'net banking') return 'Net Banking';
                                  if (raw === 'razorpay_link' || raw === 'razorpay payment link') return 'Razorpay payment link';
                                  if (raw === 'bank_transfer' || raw === 'bank transfer') return 'Bank Transfer';
                                  return paymentType || '—';
                                })()}
                              </div>
                            </div>
                            {selectedSession.payment?.payment_channel && (
                              <div>
                                <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Received Through</p>
                                <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                                  {selectedSession.payment.payment_channel === 'razorpay' ? (
                                    <>
                                      Razorpay · fee ₹{Number(selectedSession.payment.gateway_fee || 0).toLocaleString('en-IN')}
                                      {selectedSession.payment.gateway_fee_estimated ? ' (estimated)' : ''}
                                      {' · '}we get ₹{Number(selectedSession.payment.net_received || 0).toLocaleString('en-IN')}
                                    </>
                                  ) : 'Direct to company account · no fee'}
                                </div>
                              </div>
                            )}
                            {razorpayOrderId && (
                              <div className="md:col-span-2">
                                <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Razorpay Order ID</p>
                                <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary font-mono break-all">
                                  {razorpayOrderId}
                                </div>
                              </div>
                            )}
                            
                          </div>
                        </div>
                      );
                    })()}

                    {/* Manual Booking Payment Details — shown for all manual sessions */}
                    {isManualSession(selectedSession) && (
                      <div className="rounded-xl border border-status-yellow-background bg-status-yellow-background/40 p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="text-caption-1-regular font-semibold text-status-yellow-text uppercase tracking-wider" role="heading" aria-level={3}>Manual Booking — Payment Details</div>
                          {selectedSession.payment_verified && (
                            <span className="inline-flex items-center gap-1 text-caption-2-regular font-semibold text-accent-700 bg-accent-100 border border-accent-200 rounded-full px-2 py-0.5">
                              <CheckCircle className="h-3 w-3" /> Verified
                            </span>
                          )}
                        </div>
                        {/* Fallback when no payment record linked */}
                        {!selectedSession.payment && !selectedSession.receipt_url && (
                          <p className="text-body-regular text-status-yellow-text/70 italic">No payment record linked to this manual booking.</p>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {selectedSession.payment?.payment_method && (
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Payment Method</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary capitalize">
                                {(() => {
                                  const raw = (selectedSession.payment?.payment_method || '').toLowerCase().trim();
                                  if (raw === 'inperson') return 'Manual (In Person)';
                                  if (raw === 'cash' || raw === 'cash payment') return 'Cash';
                                  if (raw === 'upi') return 'UPI';
                                  if (raw === 'card' || raw === 'card payment') return 'Card';
                                  if (raw === 'netbanking' || raw === 'net banking') return 'Net Banking';
                                  if (raw === 'razorpay') return 'Razorpay';
                                  if (raw === 'razorpay_link' || raw === 'razorpay payment link') return 'Razorpay payment link';
                                  if (raw === 'bank_transfer' || raw === 'bank transfer') return 'Bank Transfer';
                                  return raw || '—';
                                })()}
                              </div>
                            </div>
                          )}
                          {selectedSession.payment?.transaction_id && (
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Transaction ID</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary font-mono break-all">
                                {selectedSession.payment.transaction_id}
                              </div>
                            </div>
                          )}
                          {selectedSession.payment?.reference_number && (
                            <div className="md:col-span-2">
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Reference Number</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary font-mono break-all">
                                {selectedSession.payment.reference_number}
                              </div>
                            </div>
                          )}
                          {(selectedSession.payment?.payment_date || selectedSession.payment?.razorpay_params?.notes?.payment_received_date) && (
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Payment Received</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                                {(() => {
                                  const d = selectedSession.payment?.razorpay_params?.notes?.payment_received_date || selectedSession.payment?.payment_date;
                                  try { return new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }); }
                                  catch { return d; }
                                })()}
                              </div>
                            </div>
                          )}
                          {selectedSession.payment?.notes && (
                            <div className="md:col-span-2">
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Notes</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary whitespace-pre-wrap">
                                {selectedSession.payment.notes}
                              </div>
                            </div>
                          )}
                          {/* Payment proof link */}
                          {(selectedSession.payment?.receipt_url || selectedSession.receipt_url) && (
                            <div className="md:col-span-2">
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Payment Proof</p>
                              <a
                                href={selectedSession.payment?.receipt_url || selectedSession.receipt_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-status-yellow-background bg-background-full hover:bg-status-yellow-background hover:border-status-yellow-background text-body-regular text-status-yellow-text font-medium transition-colors"
                              >
                                <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                                View Payment Proof
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {(() => {
                      const split = getCommissionSplit(selectedSession);
                      if (!split) return null;
                      const liveDocWallet = isEditingCommission
                        ? (split.doctorWallet == null && !commissionEditValue.trim() ? null : Math.max(0, split.sessionAmount - (parseFloat(commissionEditValue) || 0)))
                        : split.doctorWallet;
                      return (
                        <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider" role="heading" aria-level={3}>Commission Split</div>
                              {selectedSession?.commission_split?.source === 'calculated' && !isEditingCommission && (
                                <span className="text-caption-1-regular bg-status-yellow-background text-status-yellow-text border border-status-yellow-background rounded px-1.5 py-0.5 font-medium">estimated</span>
                              )}
                              {selectedSession?.commission_split?.source === 'commission_history' && !isEditingCommission && (
                                <span className="text-caption-1-regular bg-accent-50 text-accent-700 border border-accent-200 rounded px-1.5 py-0.5 font-medium">overridden</span>
                              )}
                            </div>
                            {!isEditingCommission ? (
                              <Button variant="secondary" size="xs" leadingIcon={RiPencilLine}
                                onClick={() => {
                                  setCommissionEditValue(String(split.companyCommission ?? ''));
                                  setIsEditingCommission(true);
                                }}>
                                Edit Commission
                              </Button>
                            ) : (
                              <div className="flex items-center gap-2">
                                <Button variant="secondary" size="xs"
                                  onClick={() => setIsEditingCommission(false)}
                                  disabled={commissionSaving}>Cancel</Button>
                                <Button size="xs"
                                  onClick={handleSaveCommission}
                                  disabled={commissionSaving}>
                                  {commissionSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                                  Save
                                </Button>
                              </div>
                            )}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Session Amount</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                                ₹{split.sessionAmount.toLocaleString('en-IN')}
                              </div>
                            </div>
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Company Commission</p>
                              {isEditingCommission ? (
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-body-regular">₹</span>
                                  <input
                                    type="number"
                                    max={split.sessionAmount}
                                    step="1"
                                    value={commissionEditValue}
                                    onChange={(e) => setCommissionEditValue(e.target.value)}
                                    className={`${FIELD} w-full pl-9`}
                                    autoFocus
                                  />
                                </div>
                              ) : (
                                <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                                  {split.companyCommission == null ? '—' : `₹${split.companyCommission.toLocaleString('en-IN')}`}
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Therapist wallet</p>
                              <div className={`bg-background-full border rounded-lg px-3 py-2 text-body-regular font-medium ${isEditingCommission ? 'border-status-yellow-background text-status-yellow-text bg-status-yellow-background/50' : 'border-separator-border text-text-primary'}`}>
                                {liveDocWallet == null ? '—' : `₹${liveDocWallet.toLocaleString('en-IN')}`}
                                {isEditingCommission && <span className="text-caption-1-regular ml-1 opacity-60">(preview)</span>}
                              </div>
                            </div>
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Payout Status</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary capitalize">
                                {(() => {
                                  const ps = split.paymentStatus;
                                  // Paid to someone else than the therapist it is under now (older data).
                                  if (ps === 'paid' && split.paidTo) return <span className="normal-case">Paid to {personName(split.paidTo)}</span>;
                                  if (split.wait_reason) return <WaitsLabel session={split} />;
                                  if (ps && ps !== 'null') return ps;
                                  const src = selectedSession?.commission_split?.source;
                                  if (src === 'none') return '—'; // no commission settings at all
                                  return 'Pending'; // calculated or recorded but not yet paid
                                })()}
                              </div>
                            </div>
                            <div>
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Session Order</p>
                              <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium">
                                {selectedSession?.is_first_session == null ? (
                                  <span className="text-text-tertiary">—</span>
                                ) : selectedSession.is_first_session ? (
                                  <span className="text-accent-700">🟢 First Session</span>
                                ) : (
                                  <span className="text-status-cyan-text">🔵 Follow-up</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : null}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end px-6 py-4 border-t border-separator-border bg-background-secondary-default/30 flex-shrink-0">
                <Button variant="secondary"
                  onClick={() => { setIsSessionDetailsOpen(false); setIsEditingCommission(false); setCommissionEditValue(''); }}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}

        <AdminEditSessionModal
          isOpen={isEditSessionOpen}
          onClose={() => {
            setIsEditSessionOpen(false);
            setSelectedEditSession(null);
          }}
          session={selectedEditSession}
          apiClient={financeApi}
          onUpdateSuccess={async () => {
            await loadSessions();
            if (selectedEditSession?.id) {
              try {
                const response = await financeApi.getSessionDetails(selectedEditSession.id);
                const sessionData = response?.data?.session ?? null;
                if (sessionData) setSelectedSession(sessionData);
              } catch (err) {
                console.error('Failed to refresh edited finance session:', err);
              }
            }
          }}
        />

        {/* Approve Payment confirm */}
        {verifyTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40" onClick={() => !isVerifying && setVerifyTarget(null)}>
            <div className="bg-background-full rounded-xl shadow-xl w-full max-w-sm mx-4 p-6" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-5 w-5 text-accent-700 flex-shrink-0" />
                <h3 className="text-headline-regular font-semibold text-text-primary">Approve Payment?</h3>
              </div>
              <p className="text-body-regular text-text-secondary mb-4">
                This confirms the manual payment for <strong>{getClientDisplayName(verifyTarget)}</strong> has been received and verified. A <strong className="text-accent-700">✓ Verified</strong> badge will appear on this session.
              </p>

              {/* Payment proof image preview */}
              {verifyTarget.receipt_url && (
                <div className="mb-4">
                  <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1.5">Payment Proof</p>
                  <a
                    href={verifyTarget.receipt_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-lg overflow-hidden border border-separator-border hover:border-accent-600 transition-colors"
                    title="Click to open full image"
                  >
                    <img
                      src={verifyTarget.receipt_url}
                      alt="Payment proof"
                      className="w-full max-h-48 object-contain bg-background-secondary-default"
                      onError={e => { e.currentTarget.parentElement.style.display = 'none'; }}
                    />
                  </a>
                  <p className="text-caption-2-regular text-text-tertiary mt-1">Click image to open full size</p>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="small" onClick={() => setVerifyTarget(null)} disabled={isVerifying}>Cancel</Button>
                <Button size="small" onClick={handleVerifyPayment} disabled={isVerifying}>
                  {isVerifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
                  Yes, Approve
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Cancel & Refund confirm */}
        {cancelTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40" onClick={() => !isCancelling && setCancelTarget(null)}>
            <div className="bg-background-full rounded-xl shadow-xl w-full max-w-sm mx-4 p-6" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-2 mb-2">
                <XCircle className="h-5 w-5 text-text-destructive flex-shrink-0" />
                <h3 className="text-headline-regular font-semibold text-text-primary">Cancel &amp; Refund?</h3>
              </div>
              <p className="text-body-regular text-text-secondary mb-5">
                This cancels the session, removes the Google Calendar event and sends a <strong>refund request to Operations</strong>, who refund it through Razorpay.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="small" onClick={() => setCancelTarget(null)} disabled={isCancelling}>Back</Button>
                <Button variant="danger" size="small" onClick={handleCancelRefundConfirm} disabled={isCancelling}>
                  {isCancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                  Confirm Cancel &amp; Refund
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Delete confirm */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40" onClick={() => !isDeleting && setDeleteTarget(null)}>
            <div className="bg-background-full rounded-xl shadow-xl w-full max-w-sm mx-4 p-6" onClick={e => e.stopPropagation()}>
              <h3 className="text-headline-regular font-semibold text-text-primary mb-2">Delete Session?</h3>
              <p className="text-body-regular text-text-secondary mb-5">
                This will permanently delete the session for <strong>{getClientDisplayName(deleteTarget)}</strong>. This cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="small" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>Cancel</Button>
                <Button variant="danger" size="small" onClick={handleDeleteConfirm} disabled={isDeleting}>
                  {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Delete
                </Button>
              </div>
            </div>
          </div>
        )}

    </FinancePage>
  );
}
