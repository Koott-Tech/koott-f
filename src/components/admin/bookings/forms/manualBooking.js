/**
 * The rules behind the New booking / Add record form (was
 * AdminManualBookingModal), kept apart from the UI so Jest can check them.
 * Messages and request bodies follow the old modal unless noted.
 */
import { num, todayYmd, withSeconds } from './formUtils';

export const SESSION_TYPE_OPTIONS = [
  { value: 'individual', label: 'Individual' },
  { value: 'couple', label: 'Couple' },
  { value: 'package_3', label: 'Package of 3' },
  { value: 'package_6', label: 'Package of 6' },
  { value: 'package_9', label: 'Package of 9' },
  { value: 'couple_package_3', label: 'Couple package of 3' },
  { value: 'package_custom', label: 'Package of… (custom)' },
  { value: 'couple_package_custom', label: 'Couple package of… (custom)' },
];

export const SESSION_STAGE_OPTIONS = [
  { value: 'first', label: 'First session' },
  { value: 'follow_up', label: 'Follow-up' },
];

/** '' = auto: the server derives the length from the session type. */
export const DURATION_OPTIONS = [
  { value: 'auto', label: 'Auto (by session type)' },
  { value: '15', label: '15 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '45', label: '45 minutes' },
  { value: '50', label: '50 minutes' },
  { value: '60', label: '1 hour' },
  { value: '80', label: '1 hr 20 min' },
  { value: '90', label: '1.5 hours' },
  { value: '120', label: '2 hours' },
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'upi', label: 'UPI to company account' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card (company machine)' },
  { value: 'netbanking', label: 'Net banking' },
  { value: 'wallet', label: 'Wallet (Paytm, etc.)' },
  { value: 'other', label: 'Other' },
  { value: 'razorpay_link', label: 'Razorpay payment link (fee deducted)' },
];

export const RECORD_STATUS_OPTIONS = [
  { value: 'booked', label: 'Booked' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'no_show', label: 'No-show' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'refund_request', label: 'Refund request' },
];

export const RECORD_ROW_STATUS_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'no_show', label: 'No-show' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'booked', label: 'Booked' },
];

export const COUNTRY_CODES = [
  '+91', '+1', '+44', '+971', '+966', '+65', '+60', '+61', '+64', '+27',
  '+33', '+49', '+39', '+34', '+31', '+32', '+41', '+46', '+47', '+45',
  '+358', '+351', '+353', '+48', '+420', '+36', '+40', '+7', '+81', '+82',
  '+86', '+852', '+886', '+66', '+62', '+63', '+84', '+880', '+94', '+92',
  '+977', '+95', '+855', '+856', '+673', '+670',
];

export const RECEIPT_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

export const normalizeCountryCode = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits ? `+${digits}` : '';
};

const CUSTOM_PACKAGE_TYPES = new Set(['package_custom', 'couple_package_custom']);
const PACKAGE_SESSION_COUNTS = { package_3: 3, package_6: 6, package_9: 9, couple_package_3: 3 };

export const isCustomPackage = (type) => CUSTOM_PACKAGE_TYPES.has(type);

/** Sessions in the chosen package (0 for a single session). */
export function packageCountFor(type, customCount = 0) {
  return CUSTOM_PACKAGE_TYPES.has(type) ? parseInt(customCount, 10) || 0 : PACKAGE_SESSION_COUNTS[type] || 0;
}

/** The session type sent: a custom package becomes package_N / couple_package_N. */
export function resolveSessionType(type, customCount) {
  if (!CUSTOM_PACKAGE_TYPES.has(type)) return type;
  const n = parseInt(customCount, 10) || 0;
  if (n < 1) return type;
  return type === 'couple_package_custom' ? `couple_package_${n}` : `package_${n}`;
}

/** The package rows, resized to n (keeping what's filled in). */
export function resizeRows(rows, n, blank) {
  if (n <= 0) return rows.length ? [] : rows;
  return Array.from({ length: n }, (_, i) => rows[i] || { ...blank });
}

/**
 * One key per opened New booking or Add record form (stories 12.1 and 5.3): sent as
 * `request_key` with every submit and retry of that form, to all four booking calls,
 * so a repeat creates nothing twice. koott-b takes 8–128 of A–Z a–z 0–9 . _ : - ;
 * a UUID fits.
 */
export { newRequestKey } from '@/lib/requestKey';

/**
 * A login password for a new client the server accepts: 14 characters with
 * at least one capital, small letter, digit and symbol (no look-alikes).
 */
export function generatePassword(random = defaultRandom) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#$%^&*';
  const pick = (set) => set.charAt(Math.floor(random() * set.length));
  const all = upper + lower + digits + special;
  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  while (chars.length < 14) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function defaultRandom() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] / 2 ** 32;
  }
  return Math.random();
}

/** The form's starting values. */
export function manualInitialValues(today = todayYmd()) {
  return {
    client_mode: 'existing',
    client_id: '',
    new_email: '',
    new_first_name: '',
    new_last_name: '',
    new_country_code: '+91',
    new_phone: '',
    emergency_contact: '',
    psychologist_id: '',
    session_type: 'individual',
    custom_count: '5',
    session_stage: 'first',
    duration: 'auto',
    schedule_all: false,
    schedules: [],
    record_total: '',
    records: [{ date: '', time: '', status: 'completed' }],
    date: '',
    time: '',
    amount: '',
    commission: '',
    payment_date: today,
    payment_method: 'upi',
    gateway_fee: '',
    receipt: null,
    status: 'booked',
    meet_link: '',
    notes: '',
  };
}

/** Which path a submit takes: 'recordPackage' | 'packageUpfront' | 'single'. */
export function manualPath(v, { recordOnly }) {
  const count = packageCountFor(v.session_type, v.custom_count);
  if (recordOnly && count > 0) return 'recordPackage';
  if (!recordOnly && count > 0 && v.schedule_all) return 'packageUpfront';
  return 'single';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Field errors for a submit (the old modal's checks, per field). */
export function validateManual(v, { recordOnly }) {
  const e = {};
  const count = packageCountFor(v.session_type, v.custom_count);
  const path = manualPath(v, { recordOnly });
  if (isCustomPackage(v.session_type) && (parseInt(v.custom_count, 10) || 0) < 1) {
    e.custom_count = 'Enter the number of sessions in the package.';
  }
  if (!recordOnly && !v.receipt?.url) e.receipt = 'Upload the payment screenshot.';

  if (v.client_mode === 'new') {
    if (!v.new_email.trim()) e.new_email = 'Enter the client’s email.';
    else if (!EMAIL.test(v.new_email.trim())) e.new_email = 'Enter a valid email address.';
    if (!v.new_first_name.trim()) e.new_first_name = 'Enter a first name.';
    if (!normalizeCountryCode(v.new_country_code)) e.new_country_code = 'Enter a country code.';
    if (!v.new_phone) e.new_phone = 'Enter a phone number.';
  } else if (!v.client_id) {
    e.client_id = 'Pick a client.';
  }
  if (!v.psychologist_id) e.psychologist_id = 'Pick a therapist.';

  const amount = num(v.amount);
  if (path === 'recordPackage') {
    const total = parseInt(v.record_total, 10);
    if (!Number.isFinite(total) || total < 1) e.record_total = 'Enter the total number of sessions in the package.';
    else if (v.records.length > total) {
      e.record_total = `You’re recording ${v.records.length} sessions but the package has only ${total}.`;
    }
    if (v.records.some((r) => !r.date || !r.time)) e.records = 'Fill in a date and time for every session record.';
    if (amount === null || amount < 0) e.amount = 'Enter the total package amount.';
    return e;
  }

  if (!v.payment_date) e.payment_date = 'Pick the date the payment came in.';
  if (amount === null || amount <= 0) e.amount = v.amount === '' ? 'Enter the amount.' : 'Enter a valid amount.';

  if (path === 'packageUpfront') {
    const rows = v.schedules || [];
    if (rows.length !== count || rows.some((r) => !r.date || !r.time)) {
      e.schedules = `Pick a date and time for all ${count} sessions.`;
    } else {
      const seen = new Set();
      for (const r of rows) {
        const k = `${r.date}T${r.time}`;
        if (seen.has(k)) {
          e.schedules = 'Two sessions have the same date and time: pick different slots.';
          break;
        }
        seen.add(k);
      }
    }
    return e;
  }

  if (!v.date) e.date = 'Pick a date.';
  if (!v.time) e.time = 'Pick a time.';
  return e;
}

const gatewayFee = (v) => (v.payment_method === 'razorpay_link' && v.gateway_fee !== '' ? num(v.gateway_fee) : undefined);
const duration = (v) => (v.duration && v.duration !== 'auto' ? parseInt(v.duration, 10) : undefined);

/** The longest emergency contact koott-b keeps. */
export const EMERGENCY_CONTACT_MAX = 40;
/** For the therapist's calendar event, so not sent with a record, which has none. */
const emergencyContact = (v) => v.emergency_contact?.trim() || undefined;

/** POST /admin/bookings/record-only-package body. */
export function recordPackageBody(v, clientId) {
  return {
    client_id: clientId,
    psychologist_id: v.psychologist_id,
    session_type: resolveSessionType(v.session_type, v.custom_count),
    total_sessions: parseInt(v.record_total, 10),
    total_amount: num(v.amount) || 0,
    payment_method: v.payment_method,
    gateway_fee: gatewayFee(v),
    receipt_url: v.receipt?.url || null,
    payment_received_date: v.payment_date,
    notes: v.notes || null,
    records: v.records.map((r) => ({ scheduled_date: r.date, scheduled_time: r.time, status: r.status })),
  };
}

/**
 * The clients koott-b names when a new one's email or phone is in use already (409
 * CLIENT_EXISTS with `existing_clients`), as ClientPicker shows them; [] for any other error.
 */
export function existingClients(error) {
  const list = error?.code === 'CLIENT_EXISTS' ? error.body?.existing_clients : null;
  return (Array.isArray(list) ? list : []).filter((c) => c?.id).map((c) => ({
    id: String(c.id),
    label: `${(c.first_name || '').trim()} ${(c.last_name || '').trim()}`.trim() || c.email || 'Unknown client',
    email: c.email || '',
    phone: c.phone_number || '',
  }));
}

/**
 * POST /admin/users body for a new client. A record's client is never a second one: koott-b
 * then also refuses a phone in use (an email in use it always refuses). New booking leaves
 * that out, as two people may share a phone. A record sends no password: koott-b makes one
 * that nobody is told, and the client signs in with "Forgot password".
 */
export function newClientBody(v, password, { recordOnly = false } = {}) {
  return {
    email: v.new_email.trim().toLowerCase(),
    ...(recordOnly ? {} : { password }),
    first_name: v.new_first_name,
    last_name: v.new_last_name || '',
    phone_number: normalizeCountryCode(v.new_country_code) + v.new_phone,
    ...(recordOnly ? { refuse_known_phone: true } : {}),
  };
}

/** POST /admin/bookings/manual-package body (every session of a package at once). */
export function packageUpfrontBody(v, clientId) {
  return {
    client_id: clientId,
    psychologist_id: v.psychologist_id,
    session_type: resolveSessionType(v.session_type, v.custom_count),
    schedules: v.schedules.map((r) => ({ date: r.date, time: withSeconds(r.time) })),
    amount: num(v.amount),
    payment_received_date: v.payment_date,
    payment_method: v.payment_method,
    gateway_fee: gatewayFee(v),
    receipt_url: v.receipt?.url || null,
    therapist_commission: v.commission ? num(v.commission) : 0,
    notes: v.notes || null,
    duration_minutes: duration(v),
    emergency_contact: emergencyContact(v),
  };
}

/** POST /admin/bookings/manual (or /record-only) body for one session. */
export function singleBookingBody(v, clientId, { recordOnly }) {
  const body = {
    client_id: clientId,
    psychologist_id: v.psychologist_id,
    package_id: null,
    session_type: resolveSessionType(v.session_type, v.custom_count),
    session_stage: v.session_stage,
    scheduled_date: v.date,
    scheduled_time: v.time,
    amount: num(v.amount),
    payment_received_date: v.payment_date,
    payment_method: v.payment_method,
    gateway_fee: gatewayFee(v),
    receipt_url: v.receipt?.url || null,
    therapist_commission: v.commission ? num(v.commission) : 0,
    notes: v.notes || null,
    duration_minutes: duration(v),
  };
  if (recordOnly) {
    body.meet_link = v.meet_link?.trim() || undefined;
    body.status = v.status;
  } else {
    body.emergency_contact = emergencyContact(v);
  }
  return body;
}
