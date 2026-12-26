import { childNameOf } from '@/lib/childName';
import { istToInstant } from '@/lib/sessionSlots';

// Pure helpers for the Bookings page (admin redesign S3.1): labels, chips,
// dates and the rules for which action a booking allows. Moved here from the
// old src/app/admin/bookings/page.js, behaviour unchanged unless noted.

/** Supabase may return a relation as an object or a one-item array. */
export const normRel = (r) => (Array.isArray(r) ? r[0] : r) ?? null;

/** The backend may return 'noshow' or 'no_show'. */
export const normalizeStatus = (s) => (s === 'noshow' ? 'no_show' : s || '');

/** Statuses of a session that has not happened yet (or is overdue). */
export const OPEN_STATUSES = ['booked', 'scheduled', 'reschedule_requested', 'rescheduled', 'confirmed'];
/** The statuses Reschedule is offered for. */
export const RESCHEDULABLE_STATUSES = ['booked', 'rescheduled', 'confirmed', 'scheduled', 'reschedule_requested'];
const TERMINAL_STATUSES = ['completed', 'cancelled', 'no_show', 'noshow', 'refunded', 'deleted'];
// A session that ended the booking can't lead to a next one. A no-show can:
// the client still holds the rest of the package.
const BOOK_NEXT_BLOCKING_STATUSES = ['cancelled', 'refunded', 'deleted'];

/** Human-readable plan label: prefer DB `name`, else title-case slug `package_type`. */
export function packageLabel(pkg) {
  if (!pkg || typeof pkg !== 'object') return 'Package';
  const n = typeof pkg.name === 'string' && pkg.name.trim();
  if (n) return n.trim();
  const raw = String(pkg.package_type || 'Package').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw || raw === 'Package') return 'Package';
  return raw.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function clientName(booking) {
  const c = normRel(booking?.client);
  if (!c) return '';
  return childNameOf(c) || `${(c.first_name || '').trim()} ${(c.last_name || '').trim()}`.trim();
}

export function clientEmail(booking) {
  return normRel(booking?.client)?.user?.email || '';
}

export function clientPhone(booking) {
  const c = normRel(booking?.client);
  return c?.phone_number || c?.phone || '';
}

export function therapistName(booking) {
  if (booking?.session_type === 'free_assessment') return 'Free Assessment';
  const p = normRel(booking?.psychologist);
  return p ? `${(p.first_name || '').trim()} ${(p.last_name || '').trim()}`.trim() : '';
}

/** Overdue: an open session whose slot has passed (shown as "Pending"). */
export function isPastDue(booking, now = new Date()) {
  const status = normalizeStatus(booking?.status);
  if (!OPEN_STATUSES.includes(status)) return false;
  const dateStr = booking?.scheduled_date;
  const timeStr = booking?.scheduled_time;
  if (!dateStr || !timeStr) return false;

  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayIso = `${y}-${m}-${d}`;
  const sessionDateOnly = String(dateStr).slice(0, 10);
  if (sessionDateOnly < todayIso) return true;
  if (sessionDateOnly > todayIso) return false;

  const cleanTime = String(timeStr).split('.')[0].trim();
  const parts = cleanTime.split(':');
  if (parts.length >= 2) {
    const hh = parseInt(parts[0], 10);
    const mm = parseInt(parts[1], 10);
    if (!Number.isNaN(hh) && !Number.isNaN(mm)) return hh * 60 + mm < now.getHours() * 60 + now.getMinutes();
  }
  const fallback = new Date(`${sessionDateOnly}T${cleanTime}`);
  return !Number.isNaN(fallback.getTime()) && fallback < now;
}

/**
 * Moved to another therapist and still upcoming. Nothing writes a status for
 * a transfer (only original_psychologist_id), so it is derived for display.
 */
export function isTransferred(booking) {
  return (
    Boolean(booking?.original_psychologist_id) &&
    booking.original_psychologist_id !== booking.psychologist_id &&
    !TERMINAL_STATUSES.includes(String(booking?.status || '').toLowerCase())
  );
}

const STATUS_TEXT = {
  completed: 'Completed',
  cancelled: 'Cancelled',
  on_hold: 'On hold',
  rescheduled: 'Rescheduled',
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  reschedule_requested: 'Reschedule requested',
  booked: 'Booked',
  refunded: 'Refunded',
};

/** { label, color } for a BoardUI Chip. */
export function statusChip(booking, now = new Date()) {
  const status = normalizeStatus(booking?.status);
  if (isTransferred(booking)) return { label: 'Transferred', color: 'purple' };
  if (status === 'no_show') {
    return { label: booking?.no_show_by === 'therapist' ? 'No-show (therapist)' : 'No-show (client)', color: 'orange' };
  }
  if (OPEN_STATUSES.includes(status) && isPastDue(booking, now)) return { label: 'Pending', color: 'neutral' };
  const color =
    {
      completed: 'lime',
      cancelled: 'rose',
      refunded: 'rose',
      on_hold: 'yellow',
      rescheduled: 'yellow',
      reschedule_requested: 'yellow',
      scheduled: 'cyan',
      confirmed: 'cyan',
      booked: 'blue',
    }[status] ?? 'soft';
  const label =
    STATUS_TEXT[status] ??
    (status ? status.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : 'Unknown');
  return { label, color };
}

/** The session-type chip: "Package (2/4)", "Couple", "Free Assessment"… */
export function sessionTypeChip(booking) {
  const type = booking?.session_type || booking?.type || '';
  const isCouple = type === 'couple';
  const hasSeries =
    !!(booking?.package_id || booking?.package) ||
    (booking?.session_count ?? 0) > 1 ||
    booking?.package_session_number != null;
  const isPkg = !!(booking?.package_id || booking?.package) || (type === 'package' && hasSeries);
  const pkg = booking?.package || {};
  const num = booking?.package_session_number ?? null;
  const total = booking?.session_count ?? pkg.total_sessions ?? pkg.session_count ?? null;
  const suffix = num && total ? ` (${num}/${total})` : num ? ` (${num})` : total && total > 1 ? ` (1/${total})` : '';

  if (type === 'free_assessment') return { label: 'Free Assessment', color: 'lime' };
  if (type === 'assessment') return { label: 'Assessment', color: 'purple' };
  // A couple's session is one of a package by its number of sessions (koott-b pays by it too),
  // whether or not a plan hangs on it: "Couple" on its own is one session.
  if (isCouple && (total === null ? isPkg : Number(total) > 1)) return { label: `Couple Package${suffix}`, color: 'rose' };
  if (isCouple) return { label: 'Couple', color: 'rose' };
  if (isPkg) return { label: `Package${suffix}`, color: 'purple' };
  if (type === 'discovery') return { label: 'Discovery', color: 'cyan' };
  const plain = type || 'Individual';
  return { label: plain.charAt(0).toUpperCase() + plain.slice(1), color: 'blue' };
}

/**
 * Where a booking came from: koott-b's `booked_by` ('website', 'staff', 'record'; null when an old
 * row cannot say). A koott-b without the field is known by its stored source, which only Add record
 * and the website write; every other one is not known, so it is not called the website's.
 */
export function bookedBy(booking) {
  if (booking?.booked_by !== undefined) return SOURCE_TEXT[booking.booked_by] ? booking.booked_by : null;
  const source = String(booking?.source || '').toLowerCase();
  if (source === 'admin_manual') return 'record';
  return source === 'website' ? 'website' : null;
}
const SOURCE_TEXT = { website: 'Website', staff: 'Admin-created', record: 'Add record' };

/** What a record says about itself, in the drawer and on its chip. */
export const RECORD_NOTE = 'Added as a record of a session. No Meet link, email or WhatsApp was sent.';

/** The drawer's Source line. */
export const sourceLabel = (booking) => SOURCE_TEXT[bookedBy(booking)] ?? 'Not recorded';

/** Small extra chips: Add record, Manual, Razorpay / Bank / Free, "Was: 3 Dec". */
export function extraChips(booking) {
  const chips = [];
  const by = bookedBy(booking);
  if (by === 'record') chips.push({ label: 'Add record', color: 'orange', title: RECORD_NOTE });
  if (by === 'staff') chips.push({ label: 'Manual', color: 'orange' });
  if (booking?.payment_channel) {
    chips.push(
      booking.payment_channel === 'razorpay'
        ? { label: 'Razorpay', color: 'soft', title: 'Paid through Razorpay (Razorpay keeps its fee)' }
        : { label: 'Bank', color: 'soft', title: 'Paid straight to the company bank / UPI' },
    );
  } else if (parseFloat(booking?.price || '0') === 0) {
    chips.push({ label: 'Free', color: 'soft' });
  }
  if (booking?.status === 'rescheduled' && booking?.original_scheduled_date) {
    chips.push({ label: `Was: ${formatDate(booking.original_scheduled_date)}`, color: 'yellow' });
  }
  return chips;
}

/** "Razorpay (fee ₹12)", "Bank / UPI (direct, no fee)", "Free / part of a package". */
export function receivedThrough(booking) {
  if (!booking?.payment_channel) return parseFloat(booking?.price || '0') === 0 ? 'Free / part of a package' : '—';
  if (booking.payment_channel === 'razorpay') {
    return `Razorpay (fee ₹${Number(booking.gateway_fee || 0).toLocaleString('en-IN')}${booking.gateway_fee_estimated ? ', estimated' : ''})`;
  }
  return 'Bank / UPI (direct, no fee)';
}

export function formatTime(time) {
  if (!time) return 'N/A';
  const [hours, minutes] = String(time).split(':');
  const hour = parseInt(hours, 10);
  if (Number.isNaN(hour)) return 'N/A';
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${displayHour}:${minutes} ${ampm}`;
}

/** "3 Dec 2026" from a YYYY-MM-DD (read as a calendar day, no time-zone shift). */
export function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateString));
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "3 Dec, 4:30 PM" in IST, from a timestamp. */
export function formatStamp(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatPrice(price) {
  if (price == null || price === '') return '—';
  const n = Number(price);
  return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN')}` : `₹${price}`;
}

export function getMeetLink(booking) {
  return (
    booking?.google_meet_link ||
    booking?.google_meet_join_url ||
    booking?.google_meet_start_url ||
    booking?.google_calendar_link ||
    null
  );
}

export function hasFeedback(booking) {
  return booking?.status === 'completed' && !!(booking.feedback || booking.rating || booking.client_feedback);
}

/** Package session whose next one can still be booked. */
export function canBookNext(booking) {
  if (!booking) return false;
  const total = Number(booking.session_count ?? booking.package?.session_count ?? 0);
  const done = Number(booking.package_session_number ?? 0);
  const isPackage =
    booking.session_type === 'package' ||
    !!booking.package_id ||
    !!booking.package ||
    !!booking.package_parent_booking_id ||
    total > 1;
  if (!isPackage) return false;
  if (!booking.client_id || !booking.psychologist_id) return false;
  if (BOOK_NEXT_BLOCKING_STATUSES.includes(String(booking.status || '').toLowerCase())) return false;
  if (total > 0 && done >= total) return false;
  return true;
}

/**
 * Which actions a booking allows, by id. The same rules as the old page's
 * ⋮ menu.
 */
export function allowedActions(booking) {
  const status = booking?.status;
  const open = status !== 'completed' && status !== 'no_show' && status !== 'noshow';
  const live = !['cancelled', 'refunded', 'completed'].includes(status);
  return {
    meet: !!getMeetLink(booking) && status !== 'completed' && status !== 'cancelled',
    edit: true,
    feedback: hasFeedback(booking),
    message: status === 'completed',
    bookNext: canBookNext(booking),
    reschedule: RESCHEDULABLE_STATUSES.includes(status),
    complete: open,
    noShow: open,
    transfer: live,
    hold: live && status !== 'on_hold',
    cancelRefund: live,
    delete: true,
    whatsappAgain: canSendAgain(booking),
  };
}

/** Only for a session still to come, as koott-b does it (its own answer decides). Assessments are kept apart there. */
function canSendAgain(booking) {
  if (!RESCHEDULABLE_STATUSES.includes(booking?.status) || booking.session_type === 'assessment' || booking.type === 'assessment') return false;
  const starts = new Date(istToInstant(String(booking.scheduled_date || '').slice(0, 10), booking.scheduled_time)).getTime();
  return starts > Date.now();
}
