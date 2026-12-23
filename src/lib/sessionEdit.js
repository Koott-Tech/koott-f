/**
 * What a staff edit of a session sends (story 5.5, "Fields that are not sent"). Shared by finance's
 * edit window (AdminEditSessionModal) and the booking form (EditBookingForm): PUT …/sessions/:id.
 */
import { hhmm, num, toYmd } from '@/components/admin/bookings/forms/formUtils';

const str = (v) => (v === null || v === undefined ? '' : String(v));

/** A session's number of sessions; a couple's without one of its own has its couple package's. */
function countOf(session) {
  const pkg = session?.package;
  const ofPackage = session?.session_type === 'couple' && /couple/i.test(pkg?.package_type || '') ? pkg.session_count ?? pkg.total_sessions : null;
  return str(session?.session_count ?? ofPackage);
}

/** The form's values for a session. A field that did not load is an empty box (or its default). */
export function sessionValues(session) {
  const date = toYmd(session?.scheduled_date);
  return {
    psychologist_id: str(session?.psychologist_id || session?.psychologist?.id),
    client_id: str(session?.client_id || session?.client?.id),
    scheduled_date: date,
    scheduled_time: hhmm(session?.scheduled_time),
    original_scheduled_date: toYmd(session?.original_scheduled_date) || date,
    status: session?.status || 'booked',
    price: str(session?.price),
    price_before: null, // see cancelledPrice.js; not sent
    therapist_commission: str(session?.therapist_commission),
    session_type: session?.session_type || '',
    session_count: countOf(session),
    package_session_number: str(session?.package_session_number),
    package_group_id: str(session?.package_group_id),
    package_id: str(session?.package_id),
    notes: session?.notes || '',
    summary: session?.summary || '',
    session_notes: session?.session_notes || '',
    session_summary: session?.session_summary || '',
    report: session?.report || '',
    payment_method: session?.payment?.payment_method || 'cash',
    transaction_id: session?.payment?.transaction_id || '',
    razorpay_order_id: session?.payment?.razorpay_order_id || '',
    razorpay_payment_id: session?.payment?.razorpay_payment_id || '',
  };
}

const same = (v) => v;
const whole = (v) => (v === '' || v == null ? null : parseInt(v, 10));
const text = (v) => str(v).trim() || null;
/** Each field as koott-b takes it. The original date has a rule of its own, below. */
const READ = {
  psychologist_id: same, client_id: same, scheduled_date: same, scheduled_time: same, status: same,
  price: num, therapist_commission: num,
  session_type: text, session_count: whole, package_session_number: whole, package_group_id: text, package_id: text,
  notes: text, summary: text, session_notes: text, session_summary: text, report: text,
  payment_method: same, transaction_id: text, razorpay_order_id: text, razorpay_payment_id: text,
};

/** What a therapist writes when a session is completed. */
const TEXTS = ['summary', 'session_notes', 'session_summary', 'report'];

const LIVE = ['booked', 'scheduled', 'confirmed', 'reschedule_requested', 'rescheduled'];

/**
 * Only what was changed: koott-b saves what it gets over what it has, and an answer can leave fields
 * out (finance's has no notes, no therapist's amount). Three things go along:
 * - date and time are one, and the status goes with them: without it koott-b makes the session
 *   'rescheduled', and a no-show would no longer be due;
 * - `status_was`, the status as loaded, with every status and every text of the session: koott-b refuses
 *   when it is another by now, so a form opened before the therapist finished cannot wipe their text. Not
 *   for a text that did not load (finance's answer has none): its box was empty, not the text;
 * - on a first move of a live session, the date it had. On any other a changed date is a correction,
 *   and koott-b would record what it gets. Not when the original date did not load: it may have been
 *   moved before.
 */
export function sessionChanges(values, session) {
  const loaded = sessionValues(session);
  const body = {};
  Object.entries(READ).forEach(([key, read]) => { if (read(values[key]) !== read(loaded[key])) body[key] = read(values[key]); });

  if (body.scheduled_date || body.scheduled_time) {
    body.scheduled_date = values.scheduled_date;
    body.scheduled_time = values.scheduled_time;
    if (session?.status) body.status = values.status;
  }
  const texts = TEXTS.filter((key) => key in body);
  const saw = texts.length > 0 && texts.every((key) => session?.[key] !== undefined);
  if (session?.status && (body.status || saw)) body.status_was = session.status;

  const firstMove = values.scheduled_date !== loaded.scheduled_date && session?.original_scheduled_date === null
    && LIVE.includes(session.status);
  if (values.original_scheduled_date && (firstMove || values.original_scheduled_date !== loaded.original_scheduled_date)) {
    body.original_scheduled_date = values.original_scheduled_date;
  }
  if (body.psychologist_id) body.notify_doctor = true; // the server tells the new therapist
  return body;
}

/** Somebody else changed the session since the form was loaded; the form offers to load it again. */
export const sessionChanged = (error) => error?.status === 409 && error?.code === 'SESSION_CHANGED';

/**
 * Another therapist: koott-b clears an amount that was set by hand for the last one. What to tell the
 * person when the box showed something else than what is saved now; '' when it is the same.
 */
export function therapistAmountNote(values, session, saved) {
  const shown = num(values.therapist_commission);
  const known = session?.therapist_commission !== undefined || shown !== null;
  if (!known || !saved || saved.therapist_commission === undefined || values.psychologist_id === sessionValues(session).psychologist_id) return '';
  const now = num(saved.therapist_commission);
  if (now === shown) return '';
  const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
  const was = shown === null ? 'was empty' : `was ${rupees(shown)}`;
  return `The therapist’s amount ${was} in the form. ${now === null ? 'It is now worked out from the new therapist’s rate.' : `It is now ${rupees(now)}.`}`;
}
