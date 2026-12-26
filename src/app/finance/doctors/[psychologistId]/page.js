'use client';

/**
 * Finance → a therapist's finance page: the sessions in a range (IST), the
 * summary the server computes, the CSV and Excel exports and a row's
 * commission edit. On BoardUI kit parts since story 16.2: same calls, bodies,
 * amounts, dates and words (e2e/finance-daily-calls.spec.mjs).
 */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { RiArrowLeftLine, RiCloseLine, RiDownloadLine, RiPencilLine, RiSaveLine, RiSearchLine } from '@remixicon/react';
import { financeApi } from '@/lib/api/staff';
import { useNotification } from '@/contexts/NotificationContext';
import RangePresetPicker from '@/components/admin/kit/RangePresetPicker';
import { StatCard } from '@/components/admin/kit';
import { CARD, FIELD, FIELD_SM, KitPage, PageSpinner, TABLE, TableScroll } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { Spinner } from '@/components/board/base/spinner/spinner';
import { toast } from '@/components/board/base/toast/toast';
import LoadError from '@/components/finance/LoadError';
import RateReason from '@/components/finance/RateReason';
import { sessionTypeText } from '@/lib/sessionTypeText';
import { cx } from '@/lib/board/cx';
import { amountBoxes, commissionEdit, heldWithoutRate, knownSum, laterWithoutRate, notDivided, sessionShares, shownTotals, typeAmount, waitsForRate, waitsLabel } from '@/lib/payouts';
import { WaitsLabel } from '@/components/finance/WaitsForRate';
import { sayPriceBack } from '@/lib/priceBack';
import { sessionChanged } from '@/lib/sessionEdit';
import { hasDateRangeBounds } from '@/lib/dateRangeBounds';
import { formatIstCalendarYmd, istCalendarMonthBounds } from '@/lib/istCalendarDates';

const inr = (n) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A share that is not known is a dash, never ₹0.00. */
const share = (n) => (n == null ? '—' : inr(n));

const fmtDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
    });
  } catch { return d; }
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

const parseYmdToLocalDate = (ymd) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || ''))) return null;
  const [year, month, day] = String(ymd).split('-').map((part) => parseInt(part, 10));
  const parsed = new Date(year, month - 1, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const STATUS_COLORS = {
  completed: 'lime',
  booked: 'lime',
  rescheduled: 'gray',
  no_show: 'yellow',
  cancelled: 'rose',
  refunded: 'rose',
};

// Keys and labels as before (the Excel export reads the labels).
const PAYOUT_STYLES = {
  paid: { color: 'lime', label: 'Paid' },
  pending: { color: 'yellow', label: 'Pending' },
  not_due: { color: 'gray', label: 'Not due' },
  void: { color: 'rose', label: 'Void' },
};

const SOURCE_STYLES = {
  admin: { color: 'cyan', label: 'Admin' },
  admin_manual: { color: 'cyan', label: 'Admin' },
  razorpay: { color: 'soft', label: 'Razorpay' },
  platform: { color: 'soft', label: 'Razorpay' },
  koott: { color: 'soft', label: 'Razorpay' },
};

const EDITABLE_SESSION_STATUSES = [
  { value: 'completed', label: 'Completed' },
  { value: 'booked', label: 'Booked' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'reschedule_requested', label: 'Reschedule Requested' },
  { value: 'no_show', label: 'No Show' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
];

const sourceStyleFor = (source) => {
  const key = String(source || 'razorpay').toLowerCase();
  return SOURCE_STYLES[key] || {
    color: key.includes('admin') ? SOURCE_STYLES.admin.color : SOURCE_STYLES.razorpay.color,
    label: key.includes('admin') ? 'Admin' : 'Razorpay',
  };
};

export default function DoctorFinanceProfilePage() {
  const { psychologistId } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showError } = useNotification();

  const initialDateRange = (() => {
    const fromParam = searchParams.get('dateFrom');
    const toParam = searchParams.get('dateTo');
    const from = parseYmdToLocalDate(fromParam);
    const to = parseYmdToLocalDate(toParam);
    if (from && to) return { from, to };
    return istCalendarMonthBounds(new Date());
  })();
  const initialDateBasis = searchParams.get('dateBasis') === 'booked' ? 'booked' : 'scheduled';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const loadSeq = useRef(0);
  const [dateRange, setDateRange] = useState(initialDateRange);
  const [dateBasis, setDateBasis] = useState(initialDateBasis);
  const [statusFilter, setStatusFilter] = useState('all');
  const [payoutFilter, setPayoutFilter] = useState('all');
  const [clientSearch, setClientSearch] = useState('');
  const [editingRowId, setEditingRowId] = useState(null);
  const [editValues, setEditValues] = useState({ session_amount: '', doctor_amount: '', company_amount: '', status: '' });
  const [savingRowId, setSavingRowId] = useState(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!psychologistId) return;
    loadSeq.current += 1;
    const seq = loadSeq.current;
    if (!silent) setLoading(true);
    setLoadError('');
    try {
      const params = { dateBasis };
      if (hasDateRangeBounds(dateRange)) {
        params.dateFrom = formatIstCalendarYmd(dateRange.from);
        params.dateTo = formatIstCalendarYmd(dateRange.to);
      }
      const res = await financeApi.getDoctorFinanceProfile(psychologistId, params);
      if (loadSeq.current === seq) setData(res.data);
    } catch (e) {
      if (loadSeq.current !== seq) return;
      setLoadError(`Failed to load therapist profile: ${e?.message || 'please try again.'}`);
      setData(null);
    } finally {
      if (loadSeq.current === seq) setLoading(false);
    }
  }, [psychologistId, dateRange, dateBasis]);

  useEffect(() => { load(); }, [load]);

  const startEditRow = (row) => {
    setEditingRowId(row.session_id);
    setEditValues({
      ...amountBoxes(row),
      status: String(row.status || 'booked').toLowerCase(),
    });
  };

  const cancelEditRow = () => {
    setEditingRowId(null);
    setEditValues({ session_amount: '', doctor_amount: '', company_amount: '', status: '' });
  };

  const updateEditValue = (field, value) => {
    setEditValues(typeAmount(editValues, field, value));
  };

  const saveEditRow = async (row) => {
    const { problem, body } = commissionEdit(editValues, amountBoxes(row), { status: row.status, waitReason: row.wait_reason });
    if (problem) {
      showError(problem);
      return;
    }
    const statusChanged = editValues.status && editValues.status !== String(row.status || 'booked').toLowerCase();
    if (!body && !statusChanged) { cancelEditRow(); return; }

    const reload = () => load({ silent: true }).catch((err) => console.error('Background doctor profile reload failed:', err));
    let amountsSaved = false;
    try {
      setSavingRowId(row.session_id);
      if (body) await financeApi.updateSessionCommission(row.session_id, body);
      amountsSaved = Boolean(body);
      if (statusChanged) sayPriceBack((await financeApi.updateSession(row.session_id, { status: editValues.status, status_was: row.status }))?.data);
      toast.success('Session finance values updated', { duration: 1800 });
      cancelEditRow();
      reload();
    } catch (error) {
      const message = `${amountsSaved ? 'The amounts are saved, but not the status. ' : ''}${error?.message || 'Failed to update session finance values'}`;
      if (!sessionChanged(error)) showError(message);
      else if (window.confirm(`${message}\n\nReload this session now?`)) {
        cancelEditRow();
        amountsSaved = true;
      }
      if (amountsSaved) reload();
    } finally {
      setSavingRowId(null);
    }
  };

  const sessions = useMemo(() => data?.sessions || [], [data?.sessions]);
  const filtered = useMemo(() => sessions.filter((r) => {
    const searchTerm = clientSearch.trim().toLowerCase();
    if (searchTerm) {
      const clientName = String(r.client_name || '').toLowerCase();
      const clientEmail = String(r.client_email || '').toLowerCase();
      if (!clientName.includes(searchTerm) && !clientEmail.includes(searchTerm)) return false;
    }
    if (statusFilter !== 'all' && String(r.status).toLowerCase() !== statusFilter) return false;
    if (payoutFilter !== 'all' && r.payout_status !== payoutFilter) return false;
    return true;
  }), [sessions, clientSearch, statusFilter, payoutFilter]);

  // Totals for exactly what's on screen, so the table foots to the filters applied.
  const shown = useMemo(() => shownTotals(filtered), [filtered]);

  const exportCsv = () => {
    const head = ['Date', 'Time', 'Client', 'Type', 'First / Follow-up', 'Source', 'Payment Proof', 'Status', 'Session Amount', 'Doctor Commission', 'Company Commission', 'Booked At', 'Payout', 'Order'];
    const lines = filtered.map((r) => [
      r.session_date, r.session_time, r.client_name, sessionTypeText(r, r.package_label ?? ''), r.session_sequence_label || (r.is_first_session || r.is_package_first_for_client ? 'First' : 'Follow-up'), sourceStyleFor(r.source).label, r.payment_proof_url || '', r.status,
      r.session_amount, sessionShares(r).therapist ?? '—', sessionShares(r).company ?? '—', fmtBookedDate(r.booked_at), [r.payout_status, waitsLabel(r)].filter(Boolean).join(' · '), r.order_id || '',
    ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
    const csv = [head.join(','), ...lines].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data?.doctor?.name || 'therapist'}-finance-${formatIstCalendarYmd(dateRange.from) || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    if (!filtered.length) return;
    // Loaded on the click, so write-excel-file is not in the page's first JavaScript.
    const { exportFinanceRowsToExcel } = await import('@/lib/financeExcelExport');
    exportFinanceRowsToExcel({
      rows: filtered,
      doctorName: data?.doctor?.name || 'Therapist',
      filePrefix: `${data?.doctor?.name || 'therapist'}-finance`,
      dateFrom: hasDateRangeBounds(dateRange) ? formatIstCalendarYmd(dateRange.from) : null,
      dateTo: hasDateRangeBounds(dateRange) ? formatIstCalendarYmd(dateRange.to) : null,
      sourceStyleFor,
      payoutStyles: PAYOUT_STYLES,
      summary: {
        date_basis: dateBasis === 'booked' ? 'Booking date' : 'Session date',
        status_filter: statusFilter,
        payout_filter: payoutFilter,
        total_sessions: s?.total_sessions || 0,
        completed_sessions: s?.completed_sessions || 0,
        gross_revenue: Number(s?.gross_revenue || 0),
        doctor_earnings: sums.doctor ?? '—',
        company_earnings: sums.company ?? '—',
        payout_paid: Number(s?.payout_paid || 0),
        payout_pending: sums.pending ?? '—',
        payout_not_due: sums.notDue ?? '—',
        ...(undivided ? { not_yet_divided: undivided.amount ?? '—', waiting: undivided.words } : {}),
      },
      totals: shown,
    });
  };

  const s = data?.summary;
  const undivided = notDivided(s, data?.sessions);
  // A cancelled session that keeps its price is in the gross and in nobody's share: then the parts are not the whole.
  const reconciles = Math.abs(['doctor_earnings', 'company_earnings', 'not_split_amount'].reduce((rest, key) => rest - Number(s?.[key] || 0), Number(s?.gross_revenue || 0))) < 1;
  // koott-b leaves a session without a rate out of these sums. ₹0 for that reason is not known, and not ₹0.
  const sums = {
    doctor: knownSum(s?.doctor_earnings || 0, sessions),
    // Also when the session that waits is of the same package but outside these dates.
    company: undivided?.amount && !Number(s?.company_earnings) ? null : knownSum(s?.company_earnings || 0, sessions),
    pending: knownSum(s?.payout_pending || 0, heldWithoutRate(sessions)),
    notDue: knownSum(s?.payout_not_due || 0, laterWithoutRate(sessions)),
  };
  const NUM = cx(FIELD_SM, 'w-24 text-right');

  return (
    <KitPage>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="secondary" size="small" iconOnly leadingIcon={RiArrowLeftLine} aria-label="Back" onClick={() => router.back()} />
          <div className="min-w-0">
            <h1 className="truncate text-title-1-semibold text-text-primary">{data?.doctor?.name || 'Therapist'}</h1>
            <p className="text-caption-1-regular text-text-secondary">
              {data?.doctor?.email || '—'}
              {data?.doctor?.area_of_expertise ? ` · ${data.doctor.area_of_expertise}` : ''}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <select value={dateBasis} onChange={(e) => setDateBasis(e.target.value)} aria-label="Date basis" className={FIELD}>
            <option value="scheduled">By session date</option>
            <option value="booked">By booking date</option>
          </select>
          <RangePresetPicker selectedRange={dateRange} onSelect={setDateRange} />
          <Button variant="secondary" leadingIcon={RiDownloadLine} onClick={exportCsv} disabled={!filtered.length}>CSV</Button>
          <Button variant="secondary" leadingIcon={RiDownloadLine} onClick={exportExcel} disabled={!filtered.length}>Excel</Button>
        </div>
      </header>
      {loading ? (
        <PageSpinner label="Loading…" />
      ) : loadError ? (
        <LoadError message={loadError} onRetry={() => load()} />
      ) : !data ? (
        <div className="py-20 text-center text-body-regular text-text-secondary">No data.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total sessions" value={s.total_sessions} hint="All profile rows" />
            <StatCard label="Completed" value={s.completed_sessions} hint={s.no_show_sessions > 0 ? `Finished sessions · ${s.no_show_sessions} no-show${s.no_show_sessions === 1 ? '' : 's'}` : 'Finished sessions'} />
            <StatCard label="Upcoming" value={s.upcoming_sessions} hint="Not completed yet" />
            <StatCard label="Void / cancelled" value={s.cancelled_sessions || 0} hint="No payout counted" />
          </div>

          <div className={cx('grid grid-cols-1 gap-3', undivided ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3')}>
            <StatCard label="Gross revenue" value={inr(s.gross_revenue)} hint="Client payments" />
            <StatCard label="Therapist earnings" value={share(sums.doctor)} hint="Therapist share" />
            <StatCard label="Company earnings" value={share(sums.company)} hint="After therapist share" />
            {undivided && <StatCard label="Not yet divided" value={share(undivided.amount)} hint={undivided.words} />}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Payout paid" value={inr(s.payout_paid)} hint="Already settled" />
            <StatCard label="Payout pending" value={share(sums.pending)} hint={s.no_show_sessions == null ? 'Completed, awaiting payout' : 'Completed and no-shows, awaiting payout'} />
            <StatCard label="Not yet due" value={share(sums.notDue)} hint="Upcoming sessions" />
          </div>

          <section className={CARD} aria-labelledby="doctor-sessions-title">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-separator-border px-4 py-3">
              <h2 id="doctor-sessions-title" className="text-body-semibold text-text-primary">
                Session breakdown <span className="text-body-regular text-text-tertiary">({filtered.length})</span>
              </h2>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <div className="relative w-full sm:w-72">
                  <RiSearchLine className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
                  <input
                    type="search"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Search client name or email"
                    aria-label="Search client name or email"
                    className={cx(FIELD_SM, 'w-full pl-8')}
                  />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status" className={FIELD_SM}>
                  <option value="all">All statuses</option>
                  <option value="completed">Completed</option>
                  <option value="booked">Booked</option>
                  <option value="rescheduled">Rescheduled</option>
                  <option value="no_show">No show</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select value={payoutFilter} onChange={(e) => setPayoutFilter(e.target.value)} aria-label="Payout" className={FIELD_SM}>
                  <option value="all">All payouts</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="not_due">Not due</option>
                  <option value="void">Void</option>
                </select>
              </div>
            </div>

            <TableScroll>
              <table className={cx(TABLE, 'min-w-full')}>
                <thead>
                  <tr>
                    {['Date', 'Client', 'Type', 'First / Follow-up', 'Source', 'Proof', 'Status', 'Session ₹', 'Therapist ₹', 'Company ₹', 'Booked Date', 'Payout', 'Edit'].map((h, i) => (
                      <th key={h} className={i >= 7 && i <= 9 ? 'text-right' : i === 12 ? 'text-center' : 'text-left'}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={13} className="px-4 py-12 text-center text-text-secondary">No sessions for these filters.</td></tr>
                  ) : filtered.map((r) => {
                    const po = PAYOUT_STYLES[r.payout_status] || PAYOUT_STYLES.not_due;
                    const source = sourceStyleFor(r.source);
                    const isEditing = editingRowId === r.session_id;
                    const isSaving = savingRowId === r.session_id;
                    return (
                      <tr key={r.session_id}>
                        <td className="whitespace-nowrap">
                          <div className="text-text-primary">{fmtDate(r.session_date)}</div>
                          <div className="text-caption-1-regular text-text-tertiary">{fmtTime(r.session_time)}</div>
                        </td>
                        <td className="max-w-[210px]" title={`${r.client_name || ''} ${r.client_email || ''}`.trim()}>
                          <div className="truncate text-text-primary">{r.client_name || '—'}</div>
                          <div className="mt-0.5 truncate text-caption-1-regular text-text-tertiary">{r.client_email || '—'}</div>
                        </td>
                        <td className="capitalize text-text-secondary">{sessionTypeText(r, r.package_label ?? '')}<RateReason session={r} /></td>
                        <td className="whitespace-nowrap text-caption-1-regular text-text-secondary">
                          {r.session_sequence_label || (r.is_first_session || r.is_package_first_for_client ? 'First' : 'Follow-up')}
                        </td>
                        <td><Chip variant="caption" color={source.color}>{source.label}</Chip></td>
                        <td>
                          {r.payment_proof_url ? (
                            <a href={r.payment_proof_url} target="_blank" rel="noopener noreferrer" className="text-caption-1-medium text-text-primary underline hover:text-accent-700">
                              View
                            </a>
                          ) : (
                            <span className="text-caption-1-regular text-text-tertiary">—</span>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <select
                              value={editValues.status}
                              onChange={(e) => setEditValues(prev => ({ ...prev, status: e.target.value }))}
                              aria-label="Status"
                              className={cx(FIELD_SM, 'w-36')}
                            >
                              {EDITABLE_SESSION_STATUSES.map(option => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                              ))}
                            </select>
                          ) : (
                            <Chip variant="caption" color={STATUS_COLORS[String(r.status).toLowerCase()] || 'gray'}>{r.status}</Chip>
                          )}
                        </td>
                        <td className="text-right text-text-secondary">
                          {isEditing ? (
                            <input type="number" aria-label="Session amount" value={editValues.session_amount} onChange={(e) => updateEditValue('session_amount', e.target.value)} className={NUM} />
                          ) : inr(r.session_amount)}
                        </td>
                        <td className="text-right font-semibold text-status-lime-text">
                          {isEditing ? (
                            <input type="number" aria-label="Therapist amount" value={editValues.doctor_amount} onChange={(e) => updateEditValue('doctor_amount', e.target.value)} className={NUM} />
                          ) : share(sessionShares(r).therapist)}
                        </td>
                        <td className={cx('text-right', Number(r.company_amount) < 0 ? 'text-text-tertiary' : 'text-accent-700')}>
                          {isEditing ? (
                            <input type="number" aria-label="Company amount" value={editValues.company_amount} onChange={(e) => updateEditValue('company_amount', e.target.value)} className={NUM} />
                          ) : share(sessionShares(r).company)}
                        </td>
                        <td className="whitespace-nowrap text-caption-1-regular text-text-secondary">{fmtBookedDate(r.booked_at)}</td>
                        <td><Chip variant="caption" color={po.color}>{po.label}</Chip><WaitsLabel session={r} /></td>
                        <td className="text-center">
                          {isEditing ? (
                            <div className="flex justify-center gap-1">
                              <Button variant="ghost" size="small" iconOnly leadingIcon={isSaving ? Spinner : RiSaveLine} onClick={() => saveEditRow(r)} disabled={isSaving} title="Save" aria-label="Save" />
                              <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} onClick={cancelEditRow} disabled={isSaving} title="Cancel" aria-label="Cancel" />
                            </div>
                          ) : (
                            <Button variant="ghost" size="small" iconOnly leadingIcon={RiPencilLine} onClick={() => startEditRow(r)} title="Edit finance values" aria-label="Edit finance values" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {filtered.length > 0 && (
                  <tfoot>
                    <tr className="font-semibold">
                      <td colSpan={7} className="text-right text-text-secondary">Totals shown</td>
                      <td className="text-right text-text-primary">{inr(shown.amount)}</td>
                      <td className="text-right text-status-lime-text">{share(shown.doctor)}</td>
                      <td className="text-right text-accent-700">{share(shown.company)}</td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </TableScroll>
            <p className="border-t border-separator-border px-4 py-2.5 text-caption-1-regular text-text-tertiary">
              Each session of a package shows its own part of the package&apos;s price and of the therapist&apos;s
              commission. A negative company figure means the package was sold for less than the therapist is paid.
              {reconciles ? `Therapist + Company${undivided ? ' + Not yet divided' : ''} always reconciles to Gross revenue.` : null}
            </p>
          </section>
        </>
      )}
    </KitPage>
  );
}
