"use client";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { psychologistApi } from "@/lib/api/staff";
import { useNotification } from "../../contexts/NotificationContext";
import { RiErrorWarningLine } from "@remixicon/react";
import { EmptyState, StatCard } from "@/components/admin/kit";
import { KitPage, PageSpinner, Section } from "@/components/admin/kit/pageUi";
import DateRangePicker from "@/components/admin/kit/RangePresetPicker";
import { hasDateRangeBounds } from "@/lib/dateRangeBounds";
import { formatIstCalendarYmd, istCalendarMonthBounds } from "@/lib/istCalendarDates";
import { sessionBookingCreatedIstYmd } from "@/lib/sessionBookedAt";
import { loadAllPages } from '@/lib/loadAllPages';

export default function PsychologistDashboard() {
  const { user } = useAuth();
  const { showError } = useNotification();
  const [stats, setStats] = useState({
    totalSessions: 0,
    upcomingSessions: 0,
    completedSessions: 0,
    cancelledSessions: 0,
    rescheduledSessions: 0
  });
  const [payoutStats, setPayoutStats] = useState({
    incomeEarned: 0,
    pendingPayout: 0,
    incomeLeftOut: 0,
    pendingLeftOut: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [allSessions, setAllSessions] = useState([]);
  
  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));

  useEffect(() => {
    if (user) {
      loadDashboardStats();
    }
  }, [user]);

  // Reload dashboard stats when date range changes
  useEffect(() => {
    if (user && dateRange) {
      // Stats are calculated from filtered sessions, which already react to dateRange changes
      // Just trigger a re-render by updating a state or the filteredSessions will update automatically
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange]);

  const loadDashboardStats = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Load sessions data
      setAllSessions(await loadAllPages((page, limit) => psychologistApi.getSessions({ page, limit }), { rowsOf: (data) => data.sessions || [], limit: 1000 }));

    } catch (err) {
      console.error('Error loading dashboard stats:', err);
      setError(err.message);
      showError(`Failed to load dashboard data: ${err.message}`, 'Load Error');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter by scheduled_date so pending payout and income earned always reflect the
  // Two filter views — the rule for every dashboard in the system:
  //   • createdInRange   — booking_created_at in range. Drives "Total Sessions" (how many
  //                        new bookings happened this month).
  //   • scheduledInRange — scheduled_date in range. Drives Upcoming/Completed/Rescheduled
  //                        (which sessions are happening this month, regardless of when
  //                        they were booked).
  //   • cancelledInRange — booking_created_at in range, since cancellation is a booking
  //                        event and the original scheduled date is often in a future month.
  const fromYmd = useMemo(
    () => (hasDateRangeBounds(dateRange) ? formatIstCalendarYmd(dateRange.from) : null),
    [dateRange]
  );
  const toYmd = useMemo(
    () => (hasDateRangeBounds(dateRange) ? formatIstCalendarYmd(dateRange.to) : null),
    [dateRange]
  );

  const inRange = (ymd) => !!(ymd && fromYmd && toYmd && ymd >= fromYmd && ymd <= toYmd);

  const createdInRange = useMemo(() => {
    if (dateRange?.all) return allSessions;
    if (!fromYmd || !toYmd) return allSessions;
    return allSessions.filter((s) => inRange(sessionBookingCreatedIstYmd(s)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSessions, dateRange, fromYmd, toYmd]);

  const scheduledInRange = useMemo(() => {
    if (dateRange?.all) return allSessions;
    if (!fromYmd || !toYmd) return allSessions;
    return allSessions.filter((s) => {
      const ymd = s.scheduled_date ? String(s.scheduled_date).slice(0, 10) : null;
      return inRange(ymd);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSessions, dateRange, fromYmd, toYmd]);

  // Kept for any downstream code that still references this variable
  const filteredSessions = scheduledInRange;

  // Calculate stats from filtered sessions
  useEffect(() => {
    if (allSessions.length === 0) return;

    // All metrics (Total, Completed, Pending/Upcoming, Cancelled, Rescheduled)
    // are now strictly calculated based on scheduled_date in the selected month range.
    const upcomingSessions = scheduledInRange.filter((session) => {
      return session.status === 'booked' || session.status === 'rescheduled';
    });

    const completedSessions = scheduledInRange.filter(session => session.status === 'completed');
    const rescheduledSessions = scheduledInRange.filter(session => session.status === 'rescheduled');
    const cancelledSessions = scheduledInRange.filter(session => session.status === 'cancelled');

    // Calculate payout stats
    let incomeEarned = 0; // Commission from completed sessions
    let pendingPayout = 0; // Commission from upcoming sessions

    // Sessions whose amount is not set yet are not in the sum; with only such ones it is not known, and not ₹0.
    const hasAmount = (s) => parseFloat(s.doctor_wallet) > 0;
    const leftOut = (rows) => rows.filter((s) => s.wait_reason && !hasAmount(s)).length;
    const unknownOnly = (rows) => leftOut(rows) > 0 && !rows.some(hasAmount);

    // Process completed sessions for earned commission
    completedSessions.forEach(session => {
      const wallet = parseFloat(session.doctor_wallet);
      if (!isNaN(wallet) && wallet > 0) {
        incomeEarned += wallet;
      }
    });

    // Process upcoming/booked sessions for pending payout
    upcomingSessions.forEach(session => {
      const wallet = parseFloat(session.doctor_wallet);
      if (!isNaN(wallet) && wallet > 0) {
        pendingPayout += wallet;
      }
    });

    setStats({
      // Total Sessions = all sessions scheduled in this date range
      totalSessions: scheduledInRange.length,
      upcomingSessions: upcomingSessions.length,
      completedSessions: completedSessions.length,
      cancelledSessions: cancelledSessions.length,
      rescheduledSessions: rescheduledSessions.length
    });

    setPayoutStats({
      incomeEarned: unknownOnly(completedSessions) ? null : incomeEarned,
      pendingPayout: unknownOnly(upcomingSessions) ? null : pendingPayout,
      incomeLeftOut: leftOut(completedSessions),
      pendingLeftOut: leftOut(upcomingSessions)
    });
  }, [scheduledInRange, allSessions.length]);

  const formatCurrency = (amount) => {
    if (amount === null) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };



  const hint = (text, count) => (count ? (
    <>
      <span className="block">{`${count} ${count === 1 ? 'session' : 'sessions'} not included: amount not set yet`}</span>
      {text}
    </>
  ) : text);

  const first = user?.profile?.first_name || user?.first_name || user?.firstName || '';
  const last = user?.profile?.last_name || user?.last_name || user?.lastName || '';
  const fallback = user?.profile?.name || user?.name || user?.email || 'Psychologist';
  const displayName = (first || last) ? `${first} ${last}`.trim() : fallback;

  if (isLoading) {
    return (
      <KitPage>
        <PageSpinner label="Loading dashboard" />
      </KitPage>
    );
  }

  if (error) {
    return (
      <KitPage>
        <EmptyState icon={RiErrorWarningLine} message={error} />
      </KitPage>
    );
  }

  return (
    <KitPage title={displayName}>
      <Section title="Date range" bodyClassName="flex flex-wrap items-center gap-3">
        <DateRangePicker
          selectedRange={dateRange}
          onSelect={setDateRange}
        />
      </Section>

      {/* Sessions */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total sessions" value={stats.totalSessions} />
        <StatCard label="Upcoming" value={stats.upcomingSessions} />
        <StatCard label="Completed" value={stats.completedSessions} valueClassName="text-status-completed-text" />
        <StatCard label="Cancelled" value={stats.cancelledSessions} valueClassName="text-status-no-show-text" />
        <StatCard label="Rescheduled" value={stats.rescheduledSessions} />
      </div>

      {/* Payouts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <StatCard
          label="Income earned"
          value={formatCurrency(payoutStats.incomeEarned)}
          hint={hint('Commission from completed sessions', payoutStats.incomeLeftOut)}
          valueClassName="text-accent-700"
        />
        <StatCard
          label="Pending payout"
          value={formatCurrency(payoutStats.pendingPayout)}
          hint={hint('Commission from upcoming sessions', payoutStats.pendingLeftOut)}
        />
      </div>
    </KitPage>
  );
}
