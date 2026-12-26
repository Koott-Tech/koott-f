'use client';

import { useState, useEffect, useRef } from 'react';
import { RiCloseLine, RiMore2Fill, RiSave3Line, RiSearchLine, RiUserStarLine } from '@remixicon/react';
import { EmptyState } from '@/components/admin/kit';
import { Button } from '@/components/board/base/buttons/button';
import { useRouter } from 'next/navigation';
import { Edit, Calendar, Eye, User } from 'lucide-react';
import { financeApi } from '@/lib/api/staff';
import CoupleRateSetting from '@/components/finance/CoupleRateSetting';
import LoadError from '@/components/finance/LoadError';
import { loadAllPages } from '@/lib/loadAllPages';
import { normalizeImageUrl } from '@/lib/urlNormalizer';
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
import { CARD, FIELD, FinancePage, LABEL, PageSpinner, TABLE } from '@/components/finance/financeUi';

/** Rupee-prefixed amount field for commission editing — unified focus ring and layout */
function CommissionAmountField({ id, label, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={`block ${LABEL}`}>
        {label}
      </label>
      <div className="flex overflow-hidden rounded-2lg bg-background-tertiary-default ring-2 ring-inset ring-transparent transition-shadow focus-within:ring-border-focus-ring">
        <span
          className="inline-flex shrink-0 items-center border-r border-separator-border px-3 text-body-semibold text-text-secondary tabular-nums"
          aria-hidden
        >
          ₹
        </span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={onChange}
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-body-regular text-text-primary outline-none placeholder:text-text-tertiary"
          min={0}
          step="0.01"
          placeholder="0.00"
        />
      </div>
    </div>
  );
}

const getDoctorImageUrl = (doctor) => {
  if (!doctor) return null;
  const imageUrl =
    doctor.psychologist?.cover_image_url ||
    doctor.psychologist?.profile_picture_url ||
    doctor.cover_image_url ||
    doctor.profile_picture_url ||
    null;
  // Normalize the image URL (converts Supabase URLs to proxy URLs with signed signatures)
  return imageUrl ? normalizeImageUrl(imageUrl) : null;
};

/** What koott-b did not work out, or nobody entered, is a dash and never ₹0. */
const formatAmount = (value) => (value == null ? '—' : `₹${Number(value || 0).toLocaleString('en-IN')}`);

/**
 * The rate of a single session. 0 is one only when somebody typed it (`rates_on_sheet`), or typed Koott's
 * part, from which koott-b works it out. An older koott-b has no such list: its 0 stays.
 */
const singleRate = (doctor, key) => {
  const nobodyTyped = Array.isArray(doctor.rates_on_sheet) && !doctor.rates_on_sheet.includes(key) && doctor.commission_amounts?.individual == null;
  return formatAmount(nobodyTyped && !Number(doctor[key]) ? null : doctor[key]);
};

/** A sentence for the person who typed, not for the log. */
const tell = (text) => Object.assign(new Error(text), { shown: true });

const PACKAGE_COMMISSION_GROUPS = [
  { key: 'package_3', label: 'Package of 3 Sessions' },
  { key: 'package_6', label: 'Package of 6 Sessions' },
  { key: 'package_9', label: 'Package of 9 Sessions' },
];

const COUPLE_PACKAGE_GROUPS = [
  { key: 'couple_package_3', label: 'Couple Package of 3 Sessions' },
];

export default function FinanceDoctors() {
  const router = useRouter();
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editCommissions, setEditCommissions] = useState({});
  const formOpenFor = useRef(null); // the therapist whose form is open, also while an answer is awaited
  const unsure = useRef(false); // a save without a clear answer: the rates may be saved, and the list may be old
  const openedCommissions = useRef({}); // the form as it was opened: tells an emptied field from one that never had a rate
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isBookingsModalOpen, setIsBookingsModalOpen] = useState(false);
  const [bookingRows, setBookingRows] = useState([]);
  const [bookingsDoctor, setBookingsDoctor] = useState(null);
  const [bookingsError, setBookingsError] = useState('');
  const loadSeq = useRef(0);
  const bookingsSeq = useRef(0);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [expandedCards, setExpandedCards] = useState(new Set());
  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));
  const [doctorSearch, setDoctorSearch] = useState('');

  useEffect(() => {
    loadDoctors();
  }, [dateRange]);

  /** `fresh`: not the answer of a read that began before a save. */
  const loadDoctors = async ({ fresh = false } = {}) => {
    loadSeq.current += 1;
    const seq = loadSeq.current;
    try {
      setIsLoading(true);
      setError(null);

      const params = {};
      if (hasDateRangeBounds(dateRange)) {
        params.dateFrom = formatIstCalendarYmd(dateRange.from);
        params.dateTo = formatIstCalendarYmd(dateRange.to);
      }

      /** Filter by scheduled_date — shows all sessions scheduled within the selected month */
      params.dateBasis = 'scheduled';
      params.listOnly = 'true';

      const response = await financeApi.getCommissions(params, { fresh });
      
      if (loadSeq.current === seq) setDoctors(response.data?.commissions || []);
    } catch (err) {
      if (loadSeq.current !== seq) return;
      setDoctors([]);
      setError(`Failed to load doctors: ${err?.message || 'please try again.'}`);
    } finally {
      if (loadSeq.current === seq) setIsLoading(false);
    }
  };

  /** The form goes, or another one opens. After a save without a clear answer the list is read anew first. */
  const leaveForm = (next = null) => {
    formOpenFor.current = next;
    if (!unsure.current) return;
    unsure.current = false;
    loadDoctors({ fresh: true });
  };

  const handleEdit = (doctor) => {
    leaveForm(doctor.psychologist_id);
    setEditingId(doctor.psychologist_id);
    const commissions = doctor.commission_amounts || {};
    const pkgComm = doctor.doctor_commission_packages || {};
    const editData = {
      individual: commissions.individual?.toString() || '',
      doctor_commission_first_session: doctor.doctor_commission_first_session?.toString() || '',
      doctor_commission_followup: doctor.doctor_commission_followup?.toString() || '',
      doctor_commission_couple: (doctor.doctor_commission_couple ?? pkgComm.couple_session ?? '')?.toString() || '',
      // Empty means "same as couple session". Filled in here, it would be saved as a rate of its own and stay behind when the couple rate changes.
      doctor_commission_couple_followup: pkgComm.couple_followup?.toString() || '',
      doctor_commission_individual: doctor.doctor_commission_individual?.toString() || '',
      // Legacy package commissions (for backward compatibility)
      doctor_commission_first_session_package: doctor.doctor_commission_first_session_package?.toString() || '',
      doctor_commission_followup_package: doctor.doctor_commission_followup_package?.toString() || ''
    };
    
    // Add commission amounts for each package type (company commission)
    if (doctor.package_commissions) {
      doctor.package_commissions.forEach(pkg => {
        editData[pkg.type] = pkg.commission_amount?.toString() || '';
      });
    }

    [...PACKAGE_COMMISSION_GROUPS, ...COUPLE_PACKAGE_GROUPS].forEach(({ key }) => {
      if (commissions[key] !== undefined) {
        editData[key] = commissions[key]?.toString() || '';
      }
      editData[`${key}_first_session`] = (pkgComm[`${key}_first_session`] ?? '')?.toString() || '';
      editData[`${key}_followup`] = (pkgComm[`${key}_followup`] ?? '')?.toString() || '';
    });
    
    // Add package-specific doctor commissions (first_session and followup for each package)
    if (doctor.package_commissions) {
      doctor.package_commissions.forEach(pkg => {
        const packageType = pkg.type || `package_${pkg.session_count}`;
        // Get from doctor_commission_packages JSONB field if available
        const packageCommissions = doctor.doctor_commission_packages || {};
        const firstSessionKey = `${packageType}_first_session`;
        const followupKey = `${packageType}_followup`;
        
        editData[firstSessionKey] = packageCommissions[firstSessionKey]?.toString() || 
          (pkg.doctor_commission_first_session?.toString() || '');
        editData[followupKey] = packageCommissions[followupKey]?.toString() || 
          (pkg.doctor_commission_followup?.toString() || '');
      });
    }
    
    openedCommissions.current = editData;
    setEditCommissions(editData);
    setExpandedCards(new Set([doctor.psychologist_id])); // Expand the card
  };

  const handleSave = async (psychologistId) => {
    try {
      // A number field says "empty" for something like "12e" as well, and an emptied rate is taken away.
      if ([...document.querySelectorAll(`input[id^="dc-${psychologistId}-"]`)].some((field) => field.validity.badInput)) {
        alert('Please enter a valid commission amount (≥ 0)');
        return;
      }
      const emptied = (key) => Boolean(openedCommissions.current[key]) && !editCommissions[key]?.trim();
      const untouched = (key) => (openedCommissions.current[key] ?? '') === (editCommissions[key] ?? '').trim();
      const doctor = doctors.find(d => d.psychologist_id === psychologistId);

      // Koott's amounts: koott-b replaces them all, so those without a field go along as they are. One that only
      // shows the general package amount is not saved as if it was typed.
      const storedAmounts = doctor?.commission_amounts || {};
      const commissionAmounts = Object.fromEntries(Object.entries(storedAmounts).filter(([key, amount]) => amount != null && Number(amount) >= 0 && !emptied(key)));
      const doctorCommissionFields = [
        'doctor_commission_first_session',
        'doctor_commission_followup',
        'doctor_commission_individual',
        'doctor_commission_couple',
        'doctor_commission_couple_followup',
        'doctor_commission_first_session_package',
        'doctor_commission_followup_package',
      ];
      let hasValidAmount = false;

      for (const [packageType, value] of Object.entries(editCommissions)) {
        // Skip doctor commission fields - they're handled separately
        if (
          doctorCommissionFields.includes(packageType) ||
          packageType.endsWith('_first_session') ||
          packageType.endsWith('_followup')
        ) {
          continue;
        }
        
        if (value && value.trim() !== '') {
          const amount = parseFloat(value);
          if (isNaN(amount) || amount < 0) {
            alert(`Please enter a valid commission amount for ${packageType} (≥ 0)`);
            return;
          }
          if (!untouched(packageType)) commissionAmounts[packageType] = amount;
          hasValidAmount = true;
        }
      }

      // Build request data with commission amounts and doctor commission fields
      const requestData = {
        commission_amounts: commissionAmounts
      };
      
      // Include doctor commission amounts if provided
      if (editCommissions.doctor_commission_first_session && editCommissions.doctor_commission_first_session.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_first_session);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid doctor commission amount for first session (≥ 0)');
          return;
        }
        requestData.doctor_commission_first_session = amount;
        hasValidAmount = true;
      }
      if (editCommissions.doctor_commission_followup && editCommissions.doctor_commission_followup.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_followup);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid doctor commission amount for follow-up package (≥ 0)');
          return;
        }
        requestData.doctor_commission_followup = amount;
        hasValidAmount = true;
      }
      if (editCommissions.doctor_commission_individual && editCommissions.doctor_commission_individual.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_individual);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid doctor commission amount for individual session (≥ 0)');
          return;
        }
        requestData.doctor_commission_individual = amount;
        hasValidAmount = true;
      }
      // Legacy package commissions (for backward compatibility)
      if (editCommissions.doctor_commission_first_session_package && editCommissions.doctor_commission_first_session_package.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_first_session_package);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid doctor commission amount for first session (package) (≥ 0)');
          return;
        }
        requestData.doctor_commission_first_session_package = amount;
        hasValidAmount = true;
      }
      if (editCommissions.doctor_commission_followup_package && editCommissions.doctor_commission_followup_package.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_followup_package);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid doctor commission amount for follow-up package (full package) (≥ 0)');
          return;
        }
        requestData.doctor_commission_followup_package = amount;
        hasValidAmount = true;
      }
      
      // Package-specific doctor commissions (for each package type)
      // Start with existing keys so couple/package_3 data is never wiped on save
      const doctorCommissionPackages = { ...(doctor?.doctor_commission_packages || {}) };
      if (doctor && doctor.package_commissions) {
        doctor.package_commissions.forEach(pkg => {
          const packageType = pkg.type || `package_${pkg.session_count}`;
          const firstSessionKey = `${packageType}_first_session`;
          const followupKey = `${packageType}_followup`;
          
          if (editCommissions[firstSessionKey] && editCommissions[firstSessionKey].trim() !== '') {
            const amount = parseFloat(editCommissions[firstSessionKey]);
            if (isNaN(amount) || amount < 0) {
              throw tell(`Please enter a valid doctor commission amount for ${pkg.name || packageType} first session (≥ 0)`);
            }
            doctorCommissionPackages[firstSessionKey] = amount;
            hasValidAmount = true;
          }
          
          if (editCommissions[followupKey] && editCommissions[followupKey].trim() !== '') {
            const amount = parseFloat(editCommissions[followupKey]);
            if (isNaN(amount) || amount < 0) {
              throw tell(`Please enter a valid doctor commission amount for ${pkg.name || packageType} follow-up package (≥ 0)`);
            }
            doctorCommissionPackages[followupKey] = amount;
            hasValidAmount = true;
          }
        });
      }

      if (editCommissions.doctor_commission_couple && editCommissions.doctor_commission_couple.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_couple);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid couple session commission (≥ 0)');
          return;
        }
        doctorCommissionPackages.couple_session = amount;
        hasValidAmount = true;
      }
      if (editCommissions.doctor_commission_couple_followup && editCommissions.doctor_commission_couple_followup.trim() !== '') {
        const amount = parseFloat(editCommissions.doctor_commission_couple_followup);
        if (isNaN(amount) || amount < 0) {
          alert('Please enter a valid couple follow-up commission (≥ 0)');
          return;
        }
        doctorCommissionPackages.couple_followup = amount;
        hasValidAmount = true;
      }
      [...PACKAGE_COMMISSION_GROUPS, ...COUPLE_PACKAGE_GROUPS].forEach(({ key, label }) => {
        const firstKey = `${key}_first_session`;
        const followKey = `${key}_followup`;

        if (editCommissions[firstKey] && editCommissions[firstKey].trim() !== '') {
          const amount = parseFloat(editCommissions[firstKey]);
          if (isNaN(amount) || amount < 0) {
            throw tell(`Please enter a valid ${label} first session commission (≥ 0)`);
          }
          doctorCommissionPackages[firstKey] = amount;
          hasValidAmount = true;
        }

        if (editCommissions[followKey] && editCommissions[followKey].trim() !== '') {
          const amount = parseFloat(editCommissions[followKey]);
          if (isNaN(amount) || amount < 0) {
            throw tell(`Please enter a valid ${label} follow-up commission (≥ 0)`);
          }
          doctorCommissionPackages[followKey] = amount;
          hasValidAmount = true;
        }
      });

      // An emptied rate is taken away: these by null, those of packages and couples by leaving them out.
      ['doctor_commission_first_session', 'doctor_commission_followup', 'doctor_commission_first_session_package', 'doctor_commission_followup_package']
        .filter(emptied).forEach((key) => { requestData[key] = null; });
      const packageKeys = Object.keys(editCommissions).filter((key) => /_(first_session|followup)$/.test(key) && !doctorCommissionFields.includes(key));
      const takenAway = packageKeys.filter(emptied);
      if (emptied('doctor_commission_couple')) takenAway.push('couple_session', 'cpl_session');
      if (emptied('doctor_commission_couple_followup')) takenAway.push('couple_followup');
      takenAway.forEach((key) => { delete doctorCommissionPackages[key]; });

      // koott-b answers with the rate that applies: without one of its own, a follow-up has the first session's.
      // One that nobody touched is not saved as if it was typed, or it stays behind when the rate it comes from
      // changes. `rates_on_sheet` names those that were typed; without it nobody knows, and all go out as before.
      if (Array.isArray(doctor?.rates_on_sheet)) {
        // By null, and not left out: a sheet that begins on another day starts empty.
        ['doctor_commission_first_session', 'doctor_commission_followup']
          .filter((key) => key in requestData && untouched(key) && !doctor.rates_on_sheet.includes(key))
          .forEach((key) => { requestData[key] = null; });
      }
      const stored = doctor?.doctor_commission_packages || {};
      // The couple follow-up has a field of its own; a couple plan of one session has the same key, without a field.
      const typedElsewhere = (key) => key === 'couple_followup' && Boolean(editCommissions.doctor_commission_couple_followup?.trim());
      packageKeys.filter((key) => untouched(key) && stored[key] == null && !typedElsewhere(key)).forEach((key) => { delete doctorCommissionPackages[key]; });

      if (Object.keys(doctorCommissionPackages).length > 0 || takenAway.length > 0) {
        requestData.doctor_commission_packages = doctorCommissionPackages;
      }

      if (!hasValidAmount) {
        alert('Please enter at least one commission amount');
        return;
      }

      setIsSaving(true);
      const response = await financeApi.updateCommissionRate(psychologistId, requestData);

      if (response.success) {
        setEditingId(null);
        setEditCommissions({});
        setExpandedCards(new Set());
        unsure.current = false;
        formOpenFor.current = null;
        loadDoctors({ fresh: true });
      } else {
        alert(response.message || 'Failed to update commission amounts');
      }
    } catch (err) {
      console.error('Failed to update commission:', err);
      // Not reached, or 5xx (also from a server in between): nobody knows whether the rates were saved.
      if (err?.status === 0 || err?.status >= 500) {
        unsure.current = true;
        if (formOpenFor.current !== psychologistId) leaveForm(formOpenFor.current); // cancelled meanwhile
      }
      // koott-b says whether the old rates still apply or nobody knows: then "try again" would be wrong.
      alert(((err?.shown || err?.status !== undefined) && err.message) || 'Failed to update commission amounts. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditCommissions({});
    setExpandedCards(new Set());
    leaveForm();
  };

  const toggleCardExpansion = (doctorId) => {
    const newExpanded = new Set(expandedCards);
    if (newExpanded.has(doctorId)) {
      newExpanded.delete(doctorId);
    } else {
      newExpanded.add(doctorId);
    }
    setExpandedCards(newExpanded);
  };

  const handleViewMore = (doctor) => {
    setSelectedDoctor(doctor);
    setIsDetailModalOpen(true);
  };

  const handleViewBookings = async (doctor) => {
    bookingsSeq.current += 1;
    const seq = bookingsSeq.current;
    try {
      setBookingsError('');
      setBookingsDoctor(doctor);
      setIsBookingsModalOpen(true);
      setBookingsLoading(true);
      const params = {
        dateBasis: 'scheduled',
      };
      if (hasDateRangeBounds(dateRange)) {
        params.dateFrom = formatIstCalendarYmd(dateRange.from);
        params.dateTo = formatIstCalendarYmd(dateRange.to);
      }
      const rows = await loadAllPages(
        (page, limit) => financeApi.getDoctorBookings(doctor.psychologist_id, { ...params, page, limit }),
        { rowsOf: (data) => data.bookings || [], limit: 300 }, // the most the API gives at once
      );
      if (bookingsSeq.current === seq) setBookingRows(rows);
    } catch (err) {
      if (bookingsSeq.current !== seq) return;
      setBookingRows([]);
      setBookingsError(`Failed to load bookings: ${err?.message || 'please try again.'}`);
    } finally {
      if (bookingsSeq.current === seq) setBookingsLoading(false);
    }
  };

  const buildDoctorProfileHref = (psychologistId) => {
    const params = new URLSearchParams();
    params.set('dateBasis', 'scheduled');
    if (hasDateRangeBounds(dateRange)) {
      const from = formatIstCalendarYmd(dateRange.from);
      const to = formatIstCalendarYmd(dateRange.to);
      if (from) params.set('dateFrom', from);
      if (to) params.set('dateTo', to);
    }
    const query = params.toString();
    return `/finance/doctors/${psychologistId}${query ? `?${query}` : ''}`;
  };

  if (isLoading && doctors.length === 0) {
    return (
      <FinancePage title="Therapist earnings">
        <CoupleRateSetting key="couple-rate" />
        <PageSpinner />
      </FinancePage>
    );
  }

  const doctorSearchTerm = doctorSearch.trim().toLowerCase();
  const visibleDoctors = doctorSearchTerm
    ? doctors.filter((doctor) => {
      const doctorName = [
        doctor.psychologist?.first_name,
        doctor.psychologist?.last_name,
      ].filter(Boolean).join(' ').toLowerCase();
      const doctorEmail = String(doctor.psychologist?.email || '').toLowerCase();
      return doctorName.includes(doctorSearchTerm) || doctorEmail.includes(doctorSearchTerm);
    })
    : doctors;

  return (
    <FinancePage maxWidth="max-w-7xl" title="Therapist earnings" description="Sessions, company earnings and payouts per therapist, and each therapist's commission.">
        {/* Date Range Filter */}
        <div className={`${CARD} p-3`}>
          <div className="flex flex-col gap-4 md:flex-row md:flex-wrap items-start md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-body-medium text-text-secondary">Date range</span>
              <DateRangePicker
                selectedRange={dateRange}
                onSelect={setDateRange}
              />
            </div>
            <div className="relative w-full md:w-80">
              <input
                type="search"
                aria-label="Search therapists"
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
                placeholder="Search therapist name or email"
                className={`${FIELD} w-full`}
              />
              <p className="mt-1 text-caption-1-regular text-text-tertiary">Showing {visibleDoctors.length} of {doctors.length}</p>
            </div>
          </div>
        </div>

        {/* The key: the same card while the list loads, so a save under way keeps its answer. */}
        <CoupleRateSetting key="couple-rate" />

        {error ? (
          <LoadError message={error} onRetry={() => loadDoctors()} retrying={isLoading} />
        ) : (
          <div className="flex flex-col gap-4">
            {doctors.length > 0 ? (
              visibleDoctors.length > 0 ? visibleDoctors.map((doctor) => (
                <div
                  key={doctor.psychologist_id}
                  className={`${CARD} w-full p-4 sm:p-5`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                      <div className="text-body-semibold text-text-primary sm:w-40 sm:shrink-0">
                        {doctor.psychologist?.first_name} {doctor.psychologist?.last_name}
                      </div>
                      {doctor.is_fast_list ? (
                        <div className="text-caption-1-regular text-text-tertiary">—</div>
                      ) : (
                        <div className="flex flex-wrap items-stretch gap-y-3 text-body-regular min-w-0">
                          {[
                            { label: 'Total Sessions', value: doctor.total_sessions_finance ?? doctor.total_sessions ?? 0, valueClass: 'text-text-primary' },
                            { label: 'Upcoming', value: doctor.upcoming_sessions ?? doctor.pending_sessions ?? 0, valueClass: 'text-status-yellow-text' },
                            { label: 'Completed', value: doctor.completed_sessions || 0, valueClass: 'text-accent-700' },
                            { label: 'Company Earnings', value: formatAmount(doctor.total_commission_to_company), valueClass: 'text-status-cyan-text' },
                            { label: 'Pending Payout', value: formatAmount(doctor.pending_payout), valueClass: 'text-status-orange-text' },
                            { label: 'Not Yet Due', value: formatAmount(doctor.not_due_payout ?? doctor.payout_not_due), valueClass: 'text-accent-700' },
                          ].map((item, index, arr) => (
                            <div key={item.label} className="flex items-stretch">
                              <div className="min-w-[110px] pr-4">
                                <div className="text-caption-1-regular text-text-secondary">{item.label}</div>
                                <div className={`mt-0.5 text-headline-semibold tabular-nums ${item.valueClass}`}>{item.value}</div>
                              </div>
                              {index < arr.length - 1 ? (
                                <div aria-hidden className="mr-4 w-px self-stretch bg-separator-border" />
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 self-start lg:self-center">
                      {editingId === doctor.psychologist_id ? (
                        <>
                          <Button size="small" leadingIcon={RiSave3Line} disabled={isSaving}
                            onClick={() => handleSave(doctor.psychologist_id)}>
                            Save
                          </Button>
                          <Button variant="secondary" size="small" leadingIcon={RiCloseLine}
                            onClick={handleCancel}>
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem
                              onClick={() => router.push(buildDoctorProfileHref(doctor.psychologist_id))}
                              className="cursor-pointer"
                            >
                              <User className="h-4 w-4 mr-2" />
                              Profile
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleViewMore(doctor)} className="cursor-pointer">
                              <Eye className="h-4 w-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleViewBookings(doctor)} className="cursor-pointer">
                              <Calendar className="h-4 w-4 mr-2" />
                              View Bookings
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {/* Not while rates are saved or the list is read: the form would open with the old ones and save them again. */}
                            <DropdownMenuItem disabled={isSaving || isLoading} onClick={() => handleEdit(doctor)} className="cursor-pointer">
                              <Edit className="h-4 w-4 mr-2" />
                              Edit Commission
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>

                  {/* Commission Settings Section - Always visible when editing, expandable when viewing */}
                  {editingId === doctor.psychologist_id ? (
                    <div className="mt-5 pt-5 border-t border-separator-border">
                      <h2 className="mb-1 text-body-semibold text-text-primary">Commission settings</h2>
                      <p className="text-caption-1-regular text-text-secondary mb-4">
                        Amounts below are what the doctor receives; company share is calculated from listed session prices.
                      </p>
                      {/* auto-fit grid: no empty trailing columns when only individual + fallback (or few cards) */}
                      <div className="grid grid-cols-1 gap-4 lg:gap-5 md:[grid-template-columns:repeat(auto-fit,minmax(min(100%,17.5rem),1fr))]">
                        {/* Column 1: Individual Session */}
                        <div className="rounded-xl border border-separator-border bg-background-full p-4 ">
                          <div className="text-body-regular font-semibold text-text-primary mb-1">Individual session</div>
                          <div className="mb-4 rounded-lg border border-separator-border bg-background-secondary-default/80 px-3 py-2 text-caption-1-regular text-text-secondary">
                            List price{' '}
                            <span className="font-semibold text-text-primary">
                              ₹{doctor.individual_session_price ? doctor.individual_session_price.toLocaleString('en-IN') : 'Not set'}
                            </span>
                          </div>

                          <div className="space-y-4">
                            <div>
                              <CommissionAmountField
                                id={`dc-${doctor.psychologist_id}-ind-first`}
                                label="First session (therapist receives)"
                                value={editCommissions.doctor_commission_first_session || ''}
                                onChange={(e) =>
                                  setEditCommissions({ ...editCommissions, doctor_commission_first_session: e.target.value })
                                }
                              />
                              {editCommissions.doctor_commission_first_session && doctor.individual_session_price > 0 && (
                                <p className="mt-1.5 text-caption-1-regular text-text-secondary">
                                  Company: ₹
                                  {(doctor.individual_session_price -
                                    parseFloat(editCommissions.doctor_commission_first_session || 0)).toLocaleString('en-IN')}
                                </p>
                              )}
                            </div>

                            <div>
                              <CommissionAmountField
                                id={`dc-${doctor.psychologist_id}-ind-follow`}
                                label="Follow-up (therapist receives)"
                                value={editCommissions.doctor_commission_followup || ''}
                                onChange={(e) =>
                                  setEditCommissions({ ...editCommissions, doctor_commission_followup: e.target.value })
                                }
                              />
                              {editCommissions.doctor_commission_followup && doctor.individual_session_price > 0 && (
                                <p className="mt-1.5 text-caption-1-regular text-text-secondary">
                                  Company: ₹
                                  {(doctor.individual_session_price -
                                    parseFloat(editCommissions.doctor_commission_followup || 0)).toLocaleString('en-IN')}
                                </p>
                              )}
                            </div>

                            <div>
                              <CommissionAmountField
                                id={`dc-${doctor.psychologist_id}-couple`}
                                label="Couple session (therapist receives)"
                                value={editCommissions.doctor_commission_couple || ''}
                                onChange={(e) =>
                                  setEditCommissions({ ...editCommissions, doctor_commission_couple: e.target.value })
                                }
                              />
                            </div>

                            <div>
                              <CommissionAmountField
                                id={`dc-${doctor.psychologist_id}-couple-followup`}
                                label="Couple follow-up (therapist receives)"
                                value={editCommissions.doctor_commission_couple_followup || ''}
                                onChange={(e) =>
                                  setEditCommissions({ ...editCommissions, doctor_commission_couple_followup: e.target.value })
                                }
                              />
                              <p className="mt-1 text-caption-1-regular text-text-tertiary">Leave blank to use same as couple session</p>
                            </div>
                          </div>
                        </div>

                        {/* Column 2 & 3: Package Sessions */}
                        {[...PACKAGE_COMMISSION_GROUPS, ...COUPLE_PACKAGE_GROUPS].map(({ key, label }) => {
                          const firstSessionKey = `${key}_first_session`;
                          const followupKey = `${key}_followup`;
                          const firstSessionValue = editCommissions[firstSessionKey] || '';
                          const followupValue = editCommissions[followupKey] || '';
                          const companyCommissionValue = editCommissions[key] || '';

                          return (
                            <div key={key} className="rounded-xl border border-separator-border bg-background-full p-4 ">
                              <div className="text-body-regular font-semibold text-text-primary mb-4">{label}</div>
                              <div className="space-y-4">
                                <CommissionAmountField
                                  id={`dc-${doctor.psychologist_id}-${key}-company`}
                                  label="Company commission"
                                  value={companyCommissionValue}
                                  onChange={(e) =>
                                    setEditCommissions({ ...editCommissions, [key]: e.target.value })
                                  }
                                />
                                <CommissionAmountField
                                  id={`dc-${doctor.psychologist_id}-${firstSessionKey}`}
                                  label="First session (therapist receives)"
                                  value={firstSessionValue}
                                  onChange={(e) =>
                                    setEditCommissions({ ...editCommissions, [firstSessionKey]: e.target.value })
                                  }
                                />
                                <CommissionAmountField
                                  id={`dc-${doctor.psychologist_id}-${followupKey}`}
                                  label="Follow-up (therapist receives)"
                                  value={followupValue}
                                  onChange={(e) =>
                                    setEditCommissions({ ...editCommissions, [followupKey]: e.target.value })
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}

                        <div className="rounded-xl border border-separator-border bg-background-full p-4 ">
                          <div className="text-body-regular font-semibold text-text-primary mb-4">Legacy package fallback</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <CommissionAmountField
                              id={`dc-${doctor.psychologist_id}-pkg-first-fb`}
                              label="First session (therapist receives)"
                              value={editCommissions.doctor_commission_first_session_package || ''}
                              onChange={(e) =>
                                setEditCommissions({
                                  ...editCommissions,
                                  doctor_commission_first_session_package: e.target.value,
                                })
                              }
                            />
                            <CommissionAmountField
                              id={`dc-${doctor.psychologist_id}-pkg-follow-fb`}
                              label="Follow-up (therapist receives)"
                              value={editCommissions.doctor_commission_followup_package || ''}
                              onChange={(e) =>
                                setEditCommissions({
                                  ...editCommissions,
                                  doctor_commission_followup_package: e.target.value,
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : expandedCards.has(doctor.psychologist_id) && (
                    <div className="mt-4 pt-4 border-t border-separator-border">
                      <div className="text-body-regular font-semibold text-text-primary mb-4">Commission Settings</div>
                      <div className="space-y-4">
                        {/* Individual Session Commission (Therapist gets) */}
                        <div>
                          <label className="block text-caption-1-regular font-medium text-text-secondary mb-2">
                            Individual Session
                          </label>
                          <div className="bg-status-cyan-background p-2 rounded mb-2">
                            <div className="text-caption-1-regular text-text-secondary">Session Price (from Admin Profile):</div>
                            <div className="text-body-regular font-semibold text-text-primary">
                              ₹{doctor.individual_session_price ? doctor.individual_session_price.toLocaleString('en-IN') : 'Not Set'}
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div className="bg-background-full border border-separator-border rounded p-2">
                              <div className="text-caption-1-regular text-text-secondary">First Session (Therapist gets)</div>
                              <div className="text-body-regular font-semibold text-text-primary">{singleRate(doctor, 'doctor_commission_first_session')}</div>
                            </div>
                            <div className="bg-background-full border border-separator-border rounded p-2">
                              <div className="text-caption-1-regular text-text-secondary">Follow-up Session (Therapist gets)</div>
                              <div className="text-body-regular font-semibold text-text-primary">{singleRate(doctor, 'doctor_commission_followup')}</div>
                            </div>
                          </div>
                        </div>

                        {/* Package Commissions (Therapist gets) */}
                        {doctor.package_commissions && doctor.package_commissions.length > 0 && (
                          <div>
                            <label className="block text-caption-1-regular font-medium text-text-secondary mb-2">Package Commissions</label>
                            <div className="space-y-3">
                              {doctor.package_commissions.map((pkg) => (
                                <div key={pkg.type} className="bg-background-secondary-default p-3 rounded-lg border border-separator-border">
                                  <div className="mb-3">
                                    <div className="text-body-regular font-medium text-text-primary mb-1">
                                      {pkg.name || `${pkg.session_count} Session Package`}
                                    </div>
                                    <div className="bg-status-cyan-background p-2 rounded">
                                      <div className="text-caption-1-regular text-text-secondary">Full Package Price (from Admin Profile):</div>
                                      <div className="text-body-regular font-semibold text-text-primary">
                                        ₹{pkg.price.toLocaleString('en-IN')} (Full Package)
                                      </div>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <div className="bg-background-full border border-separator-border rounded p-2">
                                      <div className="text-caption-1-regular text-text-secondary">First Session (Therapist gets)</div>
                                      <div className="text-body-regular font-semibold text-text-primary">{formatAmount(pkg.doctor_commission_first_session)}</div>
                                    </div>
                                    <div className="bg-background-full border border-separator-border rounded p-2">
                                      <div className="text-caption-1-regular text-text-secondary">Follow-up Session (Therapist gets)</div>
                                      <div className="text-body-regular font-semibold text-text-primary">{formatAmount(pkg.doctor_commission_followup)}</div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {(!doctor.package_commissions || doctor.package_commissions.length === 0) && (
                          <div>
                            <label className="block text-caption-1-regular font-medium text-text-secondary mb-2">Package Commissions (Fallback)</label>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              <div className="bg-background-full border border-separator-border rounded p-2">
                                <div className="text-caption-1-regular text-text-secondary">First Session (Therapist gets)</div>
                                <div className="text-body-regular font-semibold text-text-primary">{formatAmount(doctor.doctor_commission_first_session_package)}</div>
                              </div>
                              <div className="bg-background-full border border-separator-border rounded p-2">
                                <div className="text-caption-1-regular text-text-secondary">Follow-up Session (Therapist gets)</div>
                                <div className="text-body-regular font-semibold text-text-primary">{formatAmount(doctor.doctor_commission_followup_package)}</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )) : (
                <div className={CARD}>
                  <EmptyState icon={RiSearchLine} message="No therapists match this search." />
                </div>
              )
            ) : (
              <div className={CARD}>
                <EmptyState icon={RiUserStarLine} message="No therapists found." />
              </div>
            )}
          </div>
        )}

        {/* Detail Modal */}
        {isDetailModalOpen && selectedDoctor && (
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-2xl shadow-2xl max-w-5xl w-full max-h-[95vh] overflow-hidden flex flex-col border border-separator-border/80">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-separator-border bg-background-secondary-default/50">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-neutral-200 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {getDoctorImageUrl(selectedDoctor) ? (
                      <img
                        src={getDoctorImageUrl(selectedDoctor)}
                        alt={`${selectedDoctor.psychologist?.first_name} ${selectedDoctor.psychologist?.last_name}`}
                        className="object-cover"
                        style={{ width: '100%', height: '100%' }}
                      />
                    ) : (
                      <User className="h-6 w-6 text-text-secondary" />
                    )}
                  </div>
                  <div>
                    <div className="text-body-regular font-semibold text-text-primary tracking-tight">
                      {selectedDoctor.psychologist?.first_name} {selectedDoctor.psychologist?.last_name}
                    </div>
                    <p className="text-caption-1-regular text-text-secondary mt-0.5">{selectedDoctor.psychologist?.email}</p>
                  </div>
                </div>
                <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                  onClick={() => setIsDetailModalOpen(false)} />
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Commission Settings */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3">Commission Settings</div>
                      <div className="space-y-3">
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Individual - First Session (Therapist gets)</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                            {singleRate(selectedDoctor, 'doctor_commission_first_session')}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Individual - Follow-up Session (Therapist gets)</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                            {singleRate(selectedDoctor, 'doctor_commission_followup')}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Package - First Session (Therapist gets)</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                            {formatAmount(selectedDoctor.doctor_commission_first_session_package)}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Package - Follow-up Session (Therapist gets)</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                            {formatAmount(selectedDoctor.doctor_commission_followup_package)}
                          </div>
                        </div>
                        <div>
                          <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Couple Session (Therapist gets)</p>
                          <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                            {formatAmount(selectedDoctor.doctor_commission_couple)}
                          </div>
                        </div>
                        {[...PACKAGE_COMMISSION_GROUPS, ...COUPLE_PACKAGE_GROUPS].map(({ key, label }) => {
                          const pkgComm = selectedDoctor.doctor_commission_packages || {};
                          const companyComm = selectedDoctor.commission_amounts?.[key];
                          return (
                            <div key={key} className="rounded-lg border border-separator-border bg-background-full p-3 space-y-2">
                              <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide">{label}</p>
                              <div className="flex justify-between text-body-regular">
                                <span className="text-text-secondary">Company</span>
                                <span className="font-medium text-text-primary">{formatAmount(companyComm)}</span>
                              </div>
                              <div className="flex justify-between text-body-regular">
                                <span className="text-text-secondary">Therapist first</span>
                                <span className="font-medium text-text-primary">{formatAmount(pkgComm[`${key}_first_session`])}</span>
                              </div>
                              <div className="flex justify-between text-body-regular">
                                <span className="text-text-secondary">Therapist follow-up</span>
                                <span className="font-medium text-text-primary">{formatAmount(pkgComm[`${key}_followup`])}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Session Prices */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3">Session Prices</div>
                      <div className="space-y-2">
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-text-secondary">Individual:</span>
                          <span className="text-body-regular font-medium text-text-primary">
                            ₹{selectedDoctor.individual_session_price ? selectedDoctor.individual_session_price.toLocaleString('en-IN') : 'N/A'}
                          </span>
                        </div>
                        {selectedDoctor.package_prices && selectedDoctor.package_prices.length > 0 ? (
                          selectedDoctor.package_prices.map((pkg, idx) => (
                            <div key={idx} className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                              <span className="text-caption-1-regular text-text-secondary">{pkg.session_count} Sessions:</span>
                              <span className="text-body-regular font-medium text-text-primary">₹{pkg.price.toLocaleString('en-IN')}</span>
                            </div>
                          ))
                        ) : (
                          <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                            <span className="text-caption-1-regular text-text-secondary">Package:</span>
                            <span className="text-body-regular text-text-tertiary">N/A</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Session Statistics */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3">Session Statistics</div>
                      <div className="space-y-2">
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-text-secondary">Individual:</span>
                          <span className="text-body-regular font-medium text-text-primary">{selectedDoctor.individual_sessions ?? '—'}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-text-secondary">Package:</span>
                          <span className="text-body-regular font-medium text-text-primary">{selectedDoctor.package_sessions ?? '—'}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-text-secondary">Total:</span>
                          <span className="text-body-regular font-semibold text-text-primary">{selectedDoctor.total_sessions_finance ?? selectedDoctor.total_sessions ?? '—'}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-status-yellow-text">Upcoming:</span>
                          <span className="text-body-regular font-semibold text-status-yellow-text">{selectedDoctor.upcoming_sessions ?? selectedDoctor.pending_sessions ?? '—'}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-accent-700">Completed:</span>
                          <span className="text-body-regular font-semibold text-accent-700">{selectedDoctor.completed_sessions ?? '—'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Revenue Statistics */}
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3">Revenue Statistics</div>
                      <div className="space-y-2">
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-text-secondary">Total Revenue:</span>
                          <span className="text-body-regular font-medium text-text-primary">{formatAmount(selectedDoctor.total_revenue)}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-status-orange-text">Pending Payout:</span>
                          <span className="text-body-regular font-medium text-status-orange-text">{formatAmount(selectedDoctor.pending_payout)}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-accent-700">Not Yet Due:</span>
                          <span className="text-body-regular font-medium text-accent-700">{formatAmount(selectedDoctor.not_due_payout ?? selectedDoctor.payout_not_due)}</span>
                        </div>
                        <div className="flex justify-between bg-background-full border border-separator-border rounded-lg px-3 py-2">
                          <span className="text-caption-1-regular text-status-cyan-text">Company Earnings:</span>
                          <span className="text-body-regular font-medium text-status-cyan-text">{formatAmount(selectedDoctor.total_commission_to_company)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Monthly Breakdown */}
                  {selectedDoctor.monthly_breakdown && selectedDoctor.monthly_breakdown.length > 0 && (
                    <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                      <div className="text-caption-1-regular font-semibold text-text-secondary uppercase tracking-wider mb-3">Monthly Breakdown</div>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {selectedDoctor.monthly_breakdown.map((month, idx) => (
                          <div key={idx} className="bg-background-full border border-separator-border rounded-lg px-4 py-3">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-body-regular font-medium text-text-primary">
                                {new Date(month.month + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                              </span>
                              <span className="text-body-regular font-semibold text-text-primary">
                                ₹{(month.total_revenue || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="flex justify-between text-caption-1-regular text-text-secondary">
                              <span>Therapist share: {formatAmount(month.to_doctor_wallet)}</span>
                              <span>Company: {formatAmount(month.commission_to_company)}</span>
                            </div>
                            <div className="flex justify-between text-caption-1-regular text-text-tertiary mt-0.5">
                              <span>Individual: {month.individual_sessions || 0}</span>
                              <span>Package: {month.package_sessions || 0}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end px-6 py-4 border-t border-separator-border bg-background-secondary-default/30 flex-shrink-0">
                <Button variant="secondary"
                  onClick={() => setIsDetailModalOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Bookings list modal */}
        {isBookingsModalOpen && (
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-separator-border/80">
              <div className="flex items-center justify-between px-6 py-4 border-b border-separator-border bg-background-secondary-default/50">
                <div>
                  <div className="text-body-regular font-semibold text-text-primary">Booked Sessions</div>
                  <p className="text-caption-1-regular text-text-secondary mt-0.5">
                    {bookingsDoctor?.psychologist?.first_name} {bookingsDoctor?.psychologist?.last_name}
                  </p>
                </div>
                <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                  onClick={() => setIsBookingsModalOpen(false)} />
              </div>
              <div className="p-4 overflow-auto">
                {bookingsLoading ? (
                  <PageSpinner label="Loading bookings" className="py-10" />
                ) : bookingsError ? (
                  <LoadError message={bookingsError} onRetry={() => handleViewBookings(bookingsDoctor)} />
                ) : bookingRows.length === 0 ? (
                  <div className="py-10 text-center text-body-regular text-text-secondary">No bookings found for this therapist.</div>
                ) : (
                  <table className={TABLE}>
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Client Name</th>
                        <th>Email</th>
                        <th>Booked At (IST)</th>
                        <th>Session Date</th>
                        <th>Paid Via</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookingRows.map((row) => {
                        const clientName = `${row?.client?.first_name || ''} ${row?.client?.last_name || ''}`.trim() || row?.client?.child_name || '—';
                        const bookedDate = row?.booked_at
                          ? new Date(row.booked_at).toLocaleString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true,
                            })
                          : '—';
                        const sessionDate = row?.session_date ? new Date(row.session_date).toLocaleDateString('en-IN') : '—';
                        return (
                          <tr key={row.id}>
                            <td className="whitespace-nowrap text-text-secondary">{row?.order_id || row?.id || '—'}</td>
                            <td className="whitespace-nowrap text-text-secondary">{clientName}</td>
                            <td className="whitespace-nowrap text-text-secondary">{row?.client?.email || '—'}</td>
                            <td className="whitespace-nowrap text-text-secondary">{bookedDate}</td>
                            <td className="whitespace-nowrap text-text-secondary">{sessionDate}</td>
                            <td className="whitespace-nowrap text-text-secondary">
                              {row?.payment_channel === 'razorpay' ? 'Razorpay' : row?.payment_channel === 'direct' ? 'Bank / UPI' : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}
    </FinancePage>
  );
}
