// The signed-in client, Asha Menon, and everything her account pages read:
//   CLIENT_USER         what sign-in stores (AuthContext's `user`); used by signIn(…, 'client')
//   clientProfile()     GET /clients/profile
//   clientSessions()    GET /clients/sessions          and GET /clients/sessions/:id (sessionById)
//   clientRefunds()     GET /clients/refunds
//   clientPayments()    GET /clients/payments
//   clientPackages()    GET /clients/packages             (story 8.2: plans bought in `state` first)
//   bookRemainingSession() POST /clients/book-remaining-session (stories 3.3 / 8.2: changes `state`)
//   clientReceipts()    GET /clients/receipts
//   followUp()          GET /clients/follow-up
//   updateClientProfile() PUT /clients/profile                (story 5.1: changes `state`)
//   downloadReceipt()   GET /clients/receipts/:id/download    (story 5.1: a PDF, or a legacy link)
//   submitFeedback()    POST /clients/sessions/:id/feedback   (story 5.1: changes `state`)
//   serverError()       a 500 for any read a test breaks on purpose (story 5.1's error states)
//   cancelSession()     PUT /clients/sessions/:id/cancel      (journeys: changes `state`)
//   rescheduleSession() PUT /clients/sessions/:id/reschedule  (journeys: changes `state`)
//   requestChange()     POST /clients/sessions/:id/change-request    (story 5.2: changes `state`)
//   switchTherapist()   POST /clients/sessions/:id/switch-therapist  (story 5.2: changes `state`)
// All dates are literals around clock.mjs's FIXED_NOW (Tue 8 Dec 2026, 10:00 IST).
//
// The reads take the mock's per-instance `state` (api.mjs): a journey that books,
// cancels or moves a session sees the change on the next read. With an empty
// state they answer exactly the fixed data the screenshot gate captures.

import { NO_LONGER_PACKAGE, THERAPISTS, byId, isOff } from './therapists.mjs';
import { FIXED_NOW_MS } from '../clock.mjs';

const [MEERA, ARJUN] = THERAPISTS;
const who = (t) => ({
  id: t.id,
  first_name: t.first_name,
  last_name: t.last_name,
  designation: t.designation,
  cover_image_url: t.cover_image_url,
  area_of_expertise: t.area_of_expertise,
});

export const CLIENT_PROFILE = {
  id: 'c7d2e9f0-2222-4b1c-8d02-000000000001',
  user_id: 'u-client-asha',
  first_name: 'Asha',
  last_name: 'Menon',
  phone_number: '+919876543210',
  year_of_birth: 1994,
  gender: 'female',
  email: 'asha.menon@e2e.test',
  time_zone: 'Asia/Kolkata',
  created_at: '2025-03-14T09:20:00.000Z',
};

/** The client as AuthContext keeps her (localStorage `userData`). */
export const CLIENT_USER = {
  id: CLIENT_PROFILE.user_id,
  role: 'client',
  email: CLIENT_PROFILE.email,
  phone_number: CLIENT_PROFILE.phone_number,
  created_at: CLIENT_PROFILE.created_at,
  profile: { ...CLIENT_PROFILE },
};

/** The client pack the upcoming sessions come from. */
export const CLIENT_PACKAGE_ID = 'e1a4b7c0-4444-4d3e-8f04-000000000001';

const session = (o) => ({
  client_id: CLIENT_PROFILE.id,
  session_type: 'individual',
  session_place: 'online',
  type: 'individual',
  price: 1500,
  amount: 1500,
  discount_amount: 0,
  coupon_code: null,
  rating: null,
  feedback: null,
  package_id: null,
  package_group_id: null,
  google_meet_link: null,
  ...o,
});

/** The session the Session details reference page opens: /profile/sessions/<SESSION_ID>. */
export const SESSION_ID = 'b7e1c2d4-3333-4c2d-9e03-000000000001';

export const SESSIONS = [
  session({
    id: SESSION_ID,
    status: 'booked',
    scheduled_date: '2026-12-10',
    scheduled_time: '18:00:00',
    psychologist_id: MEERA.id,
    psychologist: who(MEERA),
    google_meet_link: 'https://meet.google.com/kot-tegt-abc',
    package_id: CLIENT_PACKAGE_ID,
    package_group_id: CLIENT_PACKAGE_ID,
    price: 1100,
    amount: 1100,
    created_at: '2026-11-20T11:05:00.000Z',
    booking_created_at: '2026-11-20T11:05:00.000Z',
  }),
  session({
    id: 'c81f2a90-3333-4c2d-9e03-000000000002',
    status: 'booked',
    scheduled_date: '2026-12-17',
    scheduled_time: '18:00:00',
    psychologist_id: MEERA.id,
    psychologist: who(MEERA),
    google_meet_link: 'https://meet.google.com/kot-tegt-def',
    package_id: CLIENT_PACKAGE_ID,
    package_group_id: CLIENT_PACKAGE_ID,
    price: 1100,
    amount: 1100,
    created_at: '2026-11-20T11:06:00.000Z',
  }),
  session({
    id: 'd93a4b17-3333-4c2d-9e03-000000000003',
    status: 'completed',
    scheduled_date: '2026-11-26',
    scheduled_time: '18:00:00',
    psychologist_id: MEERA.id,
    psychologist: who(MEERA),
    package_id: CLIENT_PACKAGE_ID,
    package_group_id: CLIENT_PACKAGE_ID,
    price: 1100,
    amount: 1100,
    rating: 5,
    created_at: '2026-11-20T11:04:00.000Z',
  }),
  session({
    id: 'e4b5c628-3333-4c2d-9e03-000000000004',
    status: 'cancelled',
    scheduled_date: '2026-12-01',
    scheduled_time: '11:00:00',
    psychologist_id: ARJUN.id,
    psychologist: who(ARJUN),
    price: 1200,
    amount: 1200,
    created_at: '2026-11-25T08:40:00.000Z',
  }),
  session({
    id: 'f5c6d739-3333-4c2d-9e03-000000000005',
    status: 'completed',
    scheduled_date: '2026-10-14',
    scheduled_time: '19:30:00',
    psychologist_id: ARJUN.id,
    psychologist: who(ARJUN),
    price: 1200,
    amount: 1200,
    created_at: '2026-10-10T13:00:00.000Z',
    // What Reports shows (story 5.1). koott-b answers a client the summary and the report
    // only: summary_notes and the private part of session_notes never reach /api/clients
    // (koott-b utils/privateNotes, answersWithoutPrivateNotes).
    summary: 'We talked about sleep and the week ahead, and planned two short evening walks.',
    report: 'Keep the sleep diary for two weeks. Next session: review the diary together.',
  }),
];

/** The sessions as they stand: the fixed list, changed by what a journey did (state). */
function sessionsNow(state = {}) {
  const changed = state.sessionChanges || {};
  return [...(state.addedSessions || []), ...SESSIONS].map((s) => (changed[s.id] ? { ...s, ...changed[s.id] } : s));
}

export const sessionById = (id, state) => sessionsNow(state).find((s) => s.id === id) || null;

const startMs = (s) => new Date(`${s.scheduled_date}T${s.scheduled_time}+05:30`).getTime();
const ENDED_STATUSES = ['completed', 'cancelled', 'canceled', 'refunded', 'no_show', 'noshow'];
const CANCELLED_STATUSES = ['cancelled', 'canceled'];

/**
 * GET /clients/sessions?status → data. With `status` it filters as koott-b's
 * getSessions does: 'upcoming' leaves out completed/cancelled/canceled/refunded/no-show and anything
 * that has ended (start + 50 min) by `now`, nearest first; another value matches
 * the status exactly, most recent first. Without one, the fixed order.
 */
export const clientSessions = (state, { status, page, limit } = {}, now = FIXED_NOW_MS) => {
  let sessions = sessionsNow(state);
  if (status === 'upcoming') {
    sessions = sessions
      .filter((s) => !ENDED_STATUSES.includes(s.status) && startMs(s) + 50 * 60_000 > now)
      .sort((a, b) => startMs(a) - startMs(b));
  } else if (status === 'cancelled') {
    sessions = sessions.filter((s) => CANCELLED_STATUSES.includes(s.status)).sort((a, b) => startMs(b) - startMs(a));
  } else if (status) {
    sessions = sessions.filter((s) => s.status === status).sort((a, b) => startMs(b) - startMs(a));
  }
  // koott-b pages the list (page, limit): Reports asks five at a time (story 5.1).
  const total = sessions.length;
  const size = Number(limit) > 0 ? Number(limit) : 100;
  const at = Number(page) > 0 ? Number(page) : 1;
  return { sessions: sessions.slice((at - 1) * size, at * size), pagination: { page: at, limit: size, total } };
};

/* Story 3.6's gate states (My sessions on the 12 Dec design). Overrides only, so every
   other screen and the default My sessions shots read the list above unchanged. */

/** A session the client missed: koott-b's status 'no_show' (0025's no_show_by says whose). */
export const NO_SHOW_SESSION = session({
  id: '17e8f95b-3333-4c2d-9e03-000000000007',
  status: 'no_show',
  no_show_by: 'client',
  scheduled_date: '2026-11-12',
  scheduled_time: '17:00:00',
  psychologist_id: ARJUN.id,
  psychologist: who(ARJUN),
  price: 1200,
  amount: 1200,
  created_at: '2026-11-05T10:00:00.000Z',
});

/** GET /clients/sessions with the no-show among the past ones (the Past tab state). */
export const clientSessionsWithNoShow = (ctx) => clientSessions({ ...ctx.state, addedSessions: [...(ctx.state.addedSessions || []), NO_SHOW_SESSION] }, ctx.query);

/** The client's note on the next session, as koott-b stores it (sessions.client_note). */
export const NEXT_SESSION_NOTE = 'Running a little late from work, I will join by 6:05.';

/** GET /clients/sessions with a note on the next session (the abroad state's NOTES block). */
export const clientSessionsWithNote = (ctx) => clientSessions({
  ...ctx.state,
  sessionChanges: { ...(ctx.state.sessionChanges || {}), [SESSION_ID]: { client_note: NEXT_SESSION_NOTE } },
}, ctx.query);

/** GET /clients/profile → data (with what PUT /clients/profile saved, story 5.1) */
export const clientProfile = (state = {}) => ({ client: { ...CLIENT_PROFILE, ...(state.profileChanges || {}) } });

/**
 * PUT /clients/profile — as koott-b's clientController.updateProfile: only first_name,
 * last_name and phone_number (and client_message) are kept; child_name and child_age are
 * dropped. Every body is logged in state.profileUpdates, so a journey can compare what
 * Personal details sent. A missing first name is not refused by koott-b; the form checks it.
 */
export function updateClientProfile(ctx) {
  const body = ctx.body || {};
  ctx.state.profileUpdates = [...(ctx.state.profileUpdates || []), body];
  const kept = Object.fromEntries(['first_name', 'last_name', 'phone_number', 'client_message']
    .filter((k) => body[k] !== undefined).map((k) => [k, k === 'last_name' ? String(body[k] || '').trim() : body[k]]));
  ctx.state.profileChanges = { ...(ctx.state.profileChanges || {}), ...kept };
  return ctx.raw(200, { success: true, message: 'Profile updated successfully', data: clientProfile(ctx.state).client });
}

/** A 500 as koott-b answers an unexpected failure (story 5.1's error states, by override). */
export const serverError = (ctx) => ctx.raw(500, { success: false, message: 'Internal server error' });

/** Story 3.5's gate state: the same client living in London (the zone she set on
 *  Personal details, koott-b's clients.time_zone). An override only. */
export const clientProfileAbroad = () => ({ client: { ...CLIENT_PROFILE, time_zone: 'Europe/London' } });

/** The refund the refund details page opens: /profile/refunds/<REFUND_ID>. */
export const REFUND_ID = 'f2b8c1d3-5555-4e4f-a005-000000000001';
/** The refund still on its way (story 3.9's gate state refund-details-open). */
export const OPEN_REFUND_ID = '0c9e8d7b-5555-4e4f-a005-000000000002';

/* Each refund carries its payment's method and paid-at as koott-b answers them since
   3.14 (`payment_method` Razorpay's word in lower case or null, `paid_at` ISO or null):
   the same payments /clients/payments lists (Card on 25 Nov, UPI on 2 Dec). */

export const REFUNDS = [
  {
    id: REFUND_ID,
    session_id: 'e4b5c628-3333-4c2d-9e03-000000000004',
    status: 'refunded',
    currency: 'INR',
    amount_paid: 1200,
    amount_suggested: 1200,
    amount_refunded: 1200,
    created_at: '2026-11-28T10:15:00.000Z',
    decided_at: '2026-11-28T12:40:00.000Z',
    refunded_at: '2026-12-03T09:00:00.000Z',
    updated_at: '2026-12-03T09:00:00.000Z',
    session: sessionById('e4b5c628-3333-4c2d-9e03-000000000004'),
    payment_method: 'card',
    paid_at: '2026-11-25T08:40:00.000Z',
  },
  {
    id: OPEN_REFUND_ID,
    session_id: 'a6d7e84a-3333-4c2d-9e03-000000000006',
    status: 'approved',
    currency: 'INR',
    amount_paid: 1500,
    amount_suggested: 1500,
    amount_refunded: null,
    created_at: '2026-12-07T06:30:00.000Z',
    decided_at: '2026-12-07T09:10:00.000Z',
    refunded_at: null,
    updated_at: '2026-12-07T09:10:00.000Z',
    session: session({
      id: 'a6d7e84a-3333-4c2d-9e03-000000000006',
      status: 'cancelled',
      scheduled_date: '2026-12-09',
      scheduled_time: '10:30:00',
      psychologist_id: MEERA.id,
      psychologist: who(MEERA),
      created_at: '2026-12-02T07:00:00.000Z',
    }),
    payment_method: 'upi',
    paid_at: '2026-12-02T07:00:00.000Z',
  },
];

/** GET /clients/refunds → data (newest first, as koott-b orders them) */
export const clientRefunds = (state = {}) => ({
  refunds: [...(state.addedRefunds || []), ...REFUNDS],
  verifying: state.verifyingRefunds || [], // a cancelled pack session, until staff have decided (story 5.8)
});

/**
 * Story 3.9's gate state refund-details-coupon: the completed refund as if its session
 * had been booked with FIRSTSTEP (₹200 off ₹1,200, so ₹1,000 paid and refunded), and an
 * older payment with no method or paid-at stored (koott-b answers null for both): the
 * words fall back to "the account you paid from" and the IDs block has no "Paid on".
 */
export const clientRefundsCouponNoMethod = (ctx) => ({
  refunds: clientRefunds(ctx.state).refunds.map((r) => (r.id !== REFUND_ID ? r : {
    ...r,
    amount_paid: 1000,
    amount_suggested: 1000,
    amount_refunded: 1000,
    payment_method: null,
    paid_at: null,
    session: { ...r.session, price: 1200, discount_amount: 200, amount: 1000, coupon_code: 'FIRSTSTEP' },
  })),
});

// koott-b utils/sessionCancel.js: the statuses a client can still cancel.
const LIVE = ['booked', 'rescheduled', 'confirmed', 'scheduled', 'upcoming'];
/** The refund an automatic cancel creates, numbered in the order they were made. */
const refundIdFor = (n) => `f2b8c1d3-5555-4e4f-a005-${String(100 + n).padStart(12, '0')}`;

/** GET /clients/sessions/:id/refund: what cancelling brings; a pack's is checked first (story 5.8). */
export function sessionRefund(ctx) {
  const s = sessionById(ctx.params.id, ctx.state);
  if (!s) return ctx.raw(404, { success: false, message: 'Session not found' });
  return { refund: s.package_id || s.package_group_id ? 'after_check' : 'automatic' };
}

/**
 * PUT /clients/sessions/:id/cancel — 24 h or more before the session: cancelled at
 * once and refunded automatically (koott-b clientController.cancelSession). The
 * session turns cancelled and its refund heads the refunds list. One session of a pack
 * is cancelled without a refund: staff decide on it, and until then the client sees it as
 * being verified, without an amount (story 5.8). `now` is the browser's clock (the journeys fix it at FIXED_NOW).
 */
export function cancelSession(ctx, now = FIXED_NOW_MS) {
  const s = sessionById(ctx.params.id, ctx.state);
  if (!s) return ctx.raw(404, { success: false, message: 'Session not found' });
  if (!LIVE.includes(s.status)) return ctx.raw(400, { success: false, message: 'This session cannot be cancelled.' });
  const hoursLeft = (startMs(s) - now) / 3_600_000;
  if (hoursLeft < CHANGE_HOURS) return within24h(ctx, 'cancel', hoursLeft);
  const at = new Date(now).toISOString();
  patchSession(ctx, s.id, { status: 'canceled', updated_at: at }); // cancelSessionCore writes 'canceled'
  if (s.package_id || s.package_group_id) {
    ctx.state.verifyingRefunds = [{ id: refundIdFor(50), session_id: s.id, created_at: at, refund: 'after_check', session: { ...s, status: 'canceled' } }];
    return ctx.raw(200, { success: true, message: 'Your session is cancelled. Once your cancellation is verified, your refund is made automatically.', data: { outcome: 'cancelled', refund: null, sessionId: s.id } });
  }
  const added = ctx.state.addedRefunds || [];
  const amount = Number(s.amount ?? s.price) || 0;
  ctx.state.addedRefunds = [{
    id: refundIdFor(added.length + 1),
    session_id: s.id,
    status: 'approved',
    currency: 'INR',
    amount_paid: amount,
    amount_suggested: amount,
    amount_refunded: null,
    created_at: at,
    decided_at: at,
    refunded_at: null,
    updated_at: at,
    session: { ...s, status: 'canceled' },
    // The payment (UPI, 20 Nov), as koott-b reads it through the session (3.14).
    payment_method: 'upi',
    paid_at: '2026-11-20T11:04:00.000Z',
  }, ...added];
  return ctx.raw(200, {
    success: true,
    message: `Your session is cancelled and ₹${amount.toLocaleString('en-IN')} is refunded. It usually reaches your account in 5–7 working days.`,
    data: { outcome: 'cancelled', refund: { status: 'sent', amount }, sessionId: s.id },
  });
}

/*
 * Story 5.2: the change endpoints as koott-b answers them (clientController: within24h,
 * rescheduleSession, requestSessionChange, switchTherapist; koott-b e3f7332 for the
 * SLOT_TAKEN code). `now` is the journeys' fixed clock. Every body is in the request log.
 */
const CHANGE_HOURS = 24; // koott-b CLIENT_CHANGE_HOURS
const CHANGEABLE = ['booked', 'scheduled', 'rescheduled', 'reschedule_requested', 'pending'];
const patchSession = (ctx, id, patch) => {
  ctx.state.sessionChanges = { ...(ctx.state.sessionChanges || {}), [id]: { ...(ctx.state.sessionChanges?.[id] || {}), ...patch } };
};

/** koott-b's 409 WITHIN_24H, word for word. */
function within24h(ctx, kind, hours) {
  return ctx.raw(409, {
    success: false,
    code: 'WITHIN_24H',
    kind,
    hoursLeft: Math.max(0, Math.round(hours * 10) / 10),
    message: kind === 'cancel'
      ? `Your session is less than ${CHANGE_HOURS} hours away, so it can't be cancelled here and isn't refunded. You can send a request to our team or talk to us on WhatsApp.`
      : `Your session is less than ${CHANGE_HOURS} hours away, so it can't be changed here. You can send a request to our team or talk to us on WhatsApp.`,
  });
}

/** koott-b's taken-slot 409 (with SLOT_TAKEN since e3f7332; switches.slotTakenNoCode: an older koott-b). */
function slotTaken(ctx) {
  const body = { success: false, message: 'That time is no longer available for this session. Please pick another slot.', error: null, statusCode: 400 };
  if (!ctx.state.switches?.slotTakenNoCode) body.code = 'SLOT_TAKEN';
  return ctx.raw(409, body);
}
/** A journey marks a time taken (state.takenSlots: ['2026-12-11 19:30:00']). */
const isTaken = (ctx, date, time) => (ctx.state.takenSlots || []).includes(`${date} ${time}`);

/**
 * PUT /clients/sessions/:id/reschedule — closer than 24 hours: 409 WITHIN_24H; a taken
 * time: 409 SLOT_TAKEN; at 24 hours exactly or from the second reschedule: a request to
 * the admin ("Reschedule request sent to admin for approval"); otherwise moved at once.
 */
export function rescheduleSession(ctx, now = FIXED_NOW_MS) {
  const s = sessionById(ctx.params.id, ctx.state);
  const { new_date: date, new_time: time } = ctx.body || {};
  if (!s) return ctx.raw(404, { success: false, message: 'Session not found' });
  if (!date || !time) return ctx.raw(400, { success: false, message: 'New date and time are required' });
  const at = time.length === 5 ? `${time}:00` : time;
  if (isTaken(ctx, date, at)) return slotTaken(ctx);
  const hours = (startMs(s) - now) / 3_600_000;
  if (hours < CHANGE_HOURS) return within24h(ctx, 'reschedule', hours);
  if (hours <= CHANGE_HOURS || (Number(s.reschedule_count) || 0) >= 1) {
    patchSession(ctx, s.id, { status: 'reschedule_requested' });
    return ctx.raw(200, { success: true, message: 'Reschedule request sent to admin for approval', data: { ...s, status: 'reschedule_requested' } });
  }
  const patch = { status: 'rescheduled', scheduled_date: date, scheduled_time: at, reschedule_count: (Number(s.reschedule_count) || 0) + 1 };
  patchSession(ctx, s.id, patch);
  return ctx.raw(200, { success: true, message: 'Session rescheduled successfully', data: { ...s, ...patch } });
}

/** POST /clients/sessions/:id/change-request { kind, note? } — one open request per session and kind. */
export function requestChange(ctx, now = FIXED_NOW_MS) {
  const kind = String(ctx.body?.kind || '');
  if (!['cancel', 'reschedule', 'switch'].includes(kind)) return ctx.raw(400, { success: false, message: 'Choose what you want to change.' });
  const s = sessionById(ctx.params.id, ctx.state);
  if (!s) return ctx.raw(404, { success: false, message: 'Session not found' });
  if (!CHANGEABLE.includes(String(s.status || '').toLowerCase())) return ctx.raw(400, { success: false, message: 'This session can no longer be changed.' });
  const existing = s.change_request?.kind === kind;
  const requestedAt = existing ? s.change_request.requested_at : new Date(now).toISOString();
  if (!existing) patchSession(ctx, s.id, { change_request: { kind, requested_at: requestedAt } });
  return ctx.raw(existing ? 200 : 201, {
    success: true,
    message: existing ? 'Your request is already with our team. We will contact you soon.' : 'Your request has been sent to our team. We will contact you soon.',
    data: { requested: true, existing, kind, requested_at: requestedAt },
  });
}

/**
 * POST /clients/sessions/:id/switch-therapist { psychologist_id, new_date, new_time } —
 * 24 hours or more before a single session, to a therapist who costs no more than was
 * paid, at a free time; a package session or a pricier therapist: 409 NEEDS_TEAM.
 */
export function switchTherapist(ctx, now = FIXED_NOW_MS) {
  const { psychologist_id: to, new_date: date, new_time: time } = ctx.body || {};
  if (!to || !date || !time) return ctx.raw(400, { success: false, message: 'Choose a therapist and a time.' });
  const s = sessionById(ctx.params.id, ctx.state);
  if (!s) return ctx.raw(404, { success: false, message: 'Session not found' });
  if (!CHANGEABLE.includes(String(s.status || '').toLowerCase())) return ctx.raw(400, { success: false, message: 'This session can no longer be changed.' });
  if (String(to) === String(s.psychologist_id)) return ctx.raw(400, { success: false, message: 'That is already your therapist. To change the time, use Change date & time.' });
  const hours = (startMs(s) - now) / 3_600_000;
  if (hours < CHANGE_HOURS) return within24h(ctx, 'switch', hours);
  if (s.package_group_id || Number(s.session_count) > 1 || String(s.session_type || '').toLowerCase().includes('package')) {
    return ctx.raw(409, { success: false, code: 'NEEDS_TEAM', kind: 'switch', message: 'This session is part of a package with your therapist, so our team needs to arrange the switch. Send a request or talk to us on WhatsApp.' });
  }
  const t = THERAPISTS.find((x) => x.id === to);
  if (!t) return ctx.raw(404, { success: false, message: 'That therapist is not available.' });
  if (Number(t.price) > (Number(s.price) || 0)) {
    return ctx.raw(409, { success: false, code: 'NEEDS_TEAM', kind: 'switch', message: `${t.first_name} ${t.last_name}'s sessions cost more than you paid, so our team needs to arrange this switch. Send a request or talk to us on WhatsApp.` });
  }
  const at = time.length === 5 ? `${time}:00` : time;
  if (isTaken(ctx, date, at)) return ctx.raw(409, { success: false, message: 'That time is no longer available for this session. Please pick another slot.' });
  patchSession(ctx, s.id, { psychologist_id: t.id, psychologist: who(t), scheduled_date: date, scheduled_time: at });
  return ctx.raw(200, { success: true, message: `Your session is now with ${t.first_name}. You'll get the new joining link on WhatsApp and email.`, data: { sessionId: s.id } });
}

/**
 * Story 5.2's fixtures (journeys and the gate, by state or override only): a single
 * session (no pack) with Arjun Varma on Sat 12 Dec, 6:00 PM, which can be switched
 * (₹1,200 paid; Joseph Kurian costs ₹1,000, Meera Nair ₹1,500).
 */
export const SINGLE_UPCOMING = session({
  id: '1a2b3c4d-3333-4c2d-9e03-000000000008',
  status: 'booked',
  scheduled_date: '2026-12-12',
  scheduled_time: '18:00:00',
  psychologist_id: ARJUN.id,
  psychologist: who(ARJUN),
  google_meet_link: 'https://meet.google.com/kot-tegt-ghi',
  price: 1200,
  amount: 1200,
  created_at: '2026-12-01T09:00:00.000Z',
});

/**
 * GET /clients/payments → data (money actually taken, newest first), shaped as koott-b's
 * clientExtrasController.shapePayment answers: `plan_label` in its planLabelOf words
 * ("1 session", "6 session pack"), `method` in its METHOD_LABEL words, `refunded` the
 * rupees back, `refund_pending` and the `state` badge it derives from them.
 */
const PAYMENTS = [
  {
    id: 'd4c3b2a1-6666-4f50-b006-000000000003',
    at: '2026-12-02T07:00:00.000Z',
    amount: 1500,
    currency: 'INR',
    method: 'UPI',
    status: 'success',
    order_id: 'order_Pq7XkE2mT9aZ1c',
    session_id: 'a6d7e84a-3333-4c2d-9e03-000000000006',
    refunded: 0,
    refund_pending: true,
    therapist_name: 'Meera Nair',
    plan_label: '1 session',
    state: 'refund_pending',
  },
  {
    id: 'd4c3b2a1-6666-4f50-b006-000000000002',
    at: '2026-11-25T08:40:00.000Z',
    amount: 1200,
    currency: 'INR',
    method: 'Card',
    status: 'success',
    order_id: 'order_Pm3QwR8sV4bY7d',
    session_id: 'e4b5c628-3333-4c2d-9e03-000000000004',
    refunded: 1200,
    refund_pending: false,
    therapist_name: 'Arjun Varma',
    plan_label: '1 session',
    state: 'refunded',
  },
  {
    id: 'd4c3b2a1-6666-4f50-b006-000000000001',
    at: '2026-11-20T11:04:00.000Z',
    amount: 8100,
    currency: 'INR',
    method: 'UPI',
    status: 'success',
    order_id: 'order_Pk1HnJ5cX2eW8f',
    session_id: 'd93a4b17-3333-4c2d-9e03-000000000003',
    refunded: 0,
    refund_pending: false,
    therapist_name: 'Meera Nair',
    plan_label: '6 session pack',
    state: 'paid',
  },
];
export const clientPayments = () => ({ payments: PAYMENTS });

/**
 * Story 3.8's gate state: a card of every badge. Adds a pack bought on 28 Nov that came
 * partly back (₹1,300 of ₹3,600) and has no session linked (koott-b sends `session_id`
 * null then, so the card has no View Details).
 */
export const PART_REFUNDED_PAYMENT = {
  id: 'd4c3b2a1-6666-4f50-b006-000000000004',
  at: '2026-11-28T04:15:00.000Z',
  amount: 3600,
  currency: 'INR',
  method: 'Net banking',
  status: 'success',
  order_id: 'order_Pn5TgH2kL8qM3r',
  session_id: null,
  refunded: 1300,
  refund_pending: false,
  therapist_name: 'Arjun Varma',
  plan_label: '3 session pack',
  state: 'part_refunded',
};
export const clientPaymentsEveryBadge = () => ({
  payments: [...PAYMENTS.slice(0, 1), PART_REFUNDED_PAYMENT, ...PAYMENTS.slice(1)],
});

/**
 * GET /clients/packages → data. Story 8.2: a plan bought in this mock instance
 * (state.planPurchases, POST /payment/success) comes first, with the sessions
 * booked from it counted (state.planBookings); with an empty state the answer is
 * the fixed data the gate captures.
 */
export const clientPackages = (state = {}) => ({
  clientPackages: [
    ...(state.planPurchases || []).map((row) => planRowNow(row, state)),
    ...(state.heldPackages || []), // packages with a hidden therapist (story 2.4)
    ...PACKAGES(),
  ],
});

/** A plan purchase as koott-b answers it (the mock's own order link left out). */
function planRowNow(row, state) {
  const { payment_order_id: _order, ...out } = row;
  const used = (state.planBookings || []).filter((b) => b.packageId === row.id).length;
  const bound = (state.planBindings || {})[row.id] || null;
  const t = bound ? THERAPISTS.find((x) => x.id === bound) : null;
  const left = Math.max(row.total_sessions - used, 0);
  return {
    ...out,
    psychologist_id: t ? t.id : null,
    psychologist: t ? who(t) : null,
    remaining_sessions: left,
    remaining_sessions_for_booking: left,
  };
}

/** koott-b's book-from-plan refusals (story 8.2, koott-b f961a98). */
export const PLAN_REFUSALS = {
  PSYCHOLOGIST_REQUIRED: [400, 'Pick a therapist to book this plan with.'],
  PLAN_EXPIRED: [400, 'This plan has ended, so its sessions can no longer be booked.'],
  PLAN_EXPIRED_TIME: [400, 'This time is after your plan ends. Please pick an earlier time.'],
  PLAN_USED_UP: [409, 'All sessions in this plan are used.'],
  PLAN_NOT_FOR_THERAPIST: [403, "This plan can't be used with this therapist."],
  NOT_YOUR_PLAN: [403, "This plan isn't on your account."],
};
export const planRefusal = (ctx, key) => {
  const [status, message] = PLAN_REFUSALS[key];
  return ctx.raw(status, { success: false, message, code: key === 'PLAN_EXPIRED_TIME' ? 'PLAN_EXPIRED' : key });
};

/** The session the plan journey books. */
export const PLAN_SESSION_ID = 'b7e1c2d4-8282-4c2d-9e03-0000000000c2';

/**
 * POST /clients/book-remaining-session — as koott-b's bookRemainingSession: a
 * therapist package books its next session (today's path); a plan purchase (story
 * 8.2) is checked first (therapist named, not ended, the time not after its end,
 * a therapist it covers or the one it is bound to, a session left), then books an
 * individual 50-minute session, binds the plan to the therapist on the first
 * booking and answers today's package answer. Every refusal changes nothing.
 */
export function bookRemainingSession(ctx) {
  const b = ctx.body || {};
  const rows = clientPackages(ctx.state).clientPackages;
  const row = rows.find((r) => String(r.id) === String(b.package_id));
  if (!row) return ctx.raw(404, { success: false, message: 'Package not found' });
  if (!b.scheduled_date || !b.scheduled_time) return ctx.raw(400, { success: false, message: 'Missing booking details.' });
  const therapistId = row.plan_id ? (b.psychologist_id || null) : (row.psychologist_id || b.psychologist_id);
  if (row.plan_id) {
    if (!therapistId) return planRefusal(ctx, 'PSYCHOLOGIST_REQUIRED');
    if (new Date(row.expires_at).getTime() < FIXED_NOW_MS) return planRefusal(ctx, 'PLAN_EXPIRED');
    const startsAt = new Date(`${b.scheduled_date}T${String(b.scheduled_time).slice(0, 5)}:00+05:30`).getTime();
    if (startsAt > new Date(row.expires_at).getTime()) return planRefusal(ctx, 'PLAN_EXPIRED_TIME');
    if (row.psychologist_id && String(row.psychologist_id) !== String(therapistId)) return planRefusal(ctx, 'PLAN_NOT_FOR_THERAPIST');
    const t = THERAPISTS.find((x) => x.id === therapistId);
    const types = row.plan_therapist_types || [];
    if (!t || (!row.psychologist_id && types.length && !types.includes(t.specialist_category))) return planRefusal(ctx, 'PLAN_NOT_FOR_THERAPIST');
    if (!(row.remaining_sessions_for_booking > 0)) return planRefusal(ctx, 'PLAN_USED_UP');
  }
  const t = byId(therapistId) || MEERA;
  if (isOff(t, ctx.state)) return ctx.raw(409, NO_LONGER_PACKAGE);
  const number = row.total_sessions - row.remaining_sessions_for_booking + 1;
  const sessionRow = {
    ...session({
      id: row.plan_id ? PLAN_SESSION_ID : `pkg-session-${number}`,
      psychologist_id: t.id,
      psychologist: who(t),
      scheduled_date: b.scheduled_date,
      scheduled_time: String(b.scheduled_time).length === 5 ? `${b.scheduled_time}:00` : b.scheduled_time,
      status: 'booked',
    }),
    package_id: row.plan_id ? null : row.package_id,
    package_group_id: row.id,
    package_session_number: number,
    // A plan session's price is the plan's share (koott-b paidBy: price ÷ sessions, to the paisa).
    price: row.plan_id ? Math.round((row.price / row.total_sessions) * 100) / 100 : 1350,
  };
  sessionRow.amount = sessionRow.price;
  ctx.state.addedSessions = [sessionRow, ...(ctx.state.addedSessions || [])];
  if (row.plan_id) {
    ctx.state.planBookings = [...(ctx.state.planBookings || []), { packageId: row.id, sessionId: sessionRow.id }];
    if (!row.psychologist_id) ctx.state.planBindings = { ...(ctx.state.planBindings || {}), [row.id]: t.id };
  }
  const left = Math.max(row.remaining_sessions_for_booking - 1, 0);
  return ctx.raw(200, {
    success: true,
    message: 'Session booked successfully from package',
    data: {
      session: sessionRow,
      message: 'Session booked successfully from package',
      packageInfo: { totalSessions: row.total_sessions, completedSessions: row.completed_sessions || 0, remainingSessions: left, packageType: 'individual' },
    },
  });
}

/** The therapist packages (the fixed data). */
const PACKAGES = () => ([
    {
      id: CLIENT_PACKAGE_ID,
      package_id: 'a3f1c2d4-pkg-3',
      psychologist_id: MEERA.id,
      psychologist: who(MEERA),
      total_sessions: 6,
      remaining_sessions: 3,
      remaining_sessions_for_booking: 3,
      // koott-b 0045 (story 3.14): how long the pack lasts, and when it runs out.
      validity_days: 90,
      valid_until: '2027-02-18T11:04:00.000Z',
      purchased_at: '2026-11-20T11:04:00.000Z',
      package: { id: 'a3f1c2d4-pkg-3', session_count: 6, package_type: 'package_6', name: '6 sessions', price: 8100 },
    },
]);

/** Session details states (story 3.7): the completed session from the pack, before
 *  it was rated, paid with a coupon (Figma 8063:4315). GET /clients/sessions/:id → data. */
export const RATE_SESSION_ID = 'd93a4b17-3333-4c2d-9e03-000000000003';
export const sessionToRate = (ctx) => ({
  session: { ...sessionById(RATE_SESSION_ID, ctx?.state), rating: null, price: 1300, discount_amount: 200, amount: 1100, coupon_code: 'FIRSTSTEP' },
});
/** A completed single session (no pack) and a cancelled one, as they stand. */
export const SINGLE_SESSION_ID = 'f5c6d739-3333-4c2d-9e03-000000000005';
export const CANCELLED_SESSION_ID = 'e4b5c628-3333-4c2d-9e03-000000000004';

/**
 * GET /clients/receipts → data: an array, one row per receipt of a paid session,
 * as koott-b's receiptController.getClientReceipts composes it (receipt + session
 * + payment + therapist name). The 6-session package paid on 20 Nov (8,100).
 */
export const clientReceipts = () => [
  {
    id: 'r9a8b7c6-7777-4061-c007-000000000001',
    receipt_id: 'r9a8b7c6-7777-4061-c007-000000000001',
    session_id: 'd93a4b17-3333-4c2d-9e03-000000000003',
    receipt_number: 'KT-2026-01842',
    session_date: '2026-11-26',
    session_time: '18:00:00',
    psychologist_name: 'Meera Nair',
    amount: 8100,
    transaction_id: 'pay_Pk1HnJ5cX2eW8f',
    payment_date: '2026-11-20T11:04:00.000Z',
    status: 'completed',
    session_type: 'package',
    package_session_count: 6,
    file_url: null,
    has_receipt_details: true,
  },
];

/** A receipt kept from before on-demand PDFs: a stored file (koott-b answers its link). */
export const LEGACY_RECEIPT = {
  id: 'r9a8b7c6-7777-4061-c007-000000000002',
  receipt_id: 'r9a8b7c6-7777-4061-c007-000000000002',
  session_id: 'f5c6d739-3333-4c2d-9e03-000000000005',
  receipt_number: 'KT-2026-00917',
  session_date: '2026-10-14',
  session_time: '19:30:00',
  psychologist_name: 'Arjun Varma',
  amount: 1200,
  transaction_id: 'pay_Lg2KdW9sP4cR7t',
  payment_date: '2026-10-10T13:00:00.000Z',
  status: 'completed',
  session_type: 'individual',
  package_session_count: null,
  file_url: 'https://files.koott.test/receipts/KT-2026-00917.pdf',
  has_receipt_details: false,
};

/** GET /clients/receipts with the legacy receipt too (story 5.1, by override). */
export const clientReceiptsWithLegacy = () => [...clientReceipts(), LEGACY_RECEIPT];

/** A one-page PDF: what GET /clients/receipts/:id/download answers for a new receipt. */
export const RECEIPT_PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

/**
 * GET /clients/receipts/:id/download — as koott-b's receiptController.downloadReceipt:
 * a receipt built on request answers the PDF itself; a legacy one (a stored file) answers
 * { downloadUrl }; another id 404 "Receipt not found". Each download is logged in
 * state.receiptDownloads.
 */
export function downloadReceipt(ctx) {
  const r = [...clientReceipts(), LEGACY_RECEIPT].find((x) => x.id === ctx.params.id);
  if (!r) return ctx.raw(404, { success: false, message: 'Receipt not found' });
  ctx.state.receiptDownloads = [...(ctx.state.receiptDownloads || []), r.id];
  if (r.file_url) return ctx.raw(200, { success: true, message: 'Download URL generated', data: { downloadUrl: r.file_url } });
  return ctx.raw(200, RECEIPT_PDF, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${r.receipt_number}.pdf"`,
  });
}

/**
 * POST /clients/sessions/:id/feedback — as koott-b's submitSessionFeedback: a rating
 * (1 to 5) is required, the words are optional; a session that already has feedback is
 * refused. The session then carries both (state), so Reports shows "Feedback Submitted".
 */
export function submitFeedback(ctx) {
  const s = sessionById(ctx.params.id, ctx.state);
  if (!s) return ctx.raw(404, { success: false, message: 'Session not found' });
  const { feedback, rating } = ctx.body || {};
  if (rating === undefined || rating === null || rating === '') return ctx.raw(400, { success: false, message: 'Rating is required' });
  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 5) return ctx.raw(400, { success: false, message: 'Rating must be between 1 and 5' });
  if (s.feedback || s.rating) return ctx.raw(400, { success: false, message: 'Feedback already submitted for this session' });
  const patch = { rating: value, ...(feedback ? { feedback: String(feedback).trim() } : {}) };
  ctx.state.sessionChanges = { ...(ctx.state.sessionChanges || {}), [s.id]: { ...(ctx.state.sessionChanges?.[s.id] || {}), ...patch } };
  return ctx.raw(200, { success: true, message: 'Feedback submitted successfully', data: { ...s, ...patch } });
}

/**
 * GET /clients/packages with a plan bought on /pricing (story 8.2's koott-b shape):
 * `plan_id`, `plan_name`, `expires_at`, no therapist yet, no catalogue `package`. By
 * override only, so Account's pack card keeps the therapist pack.
 */
export const clientPackagesWithPlan = () => ({
  clientPackages: [
    {
      id: 'e1a4b7c0-4444-4d3e-8f04-000000000002',
      package_id: null,
      plan_id: '5b0c9d8e-8888-4a1b-9c08-000000000001',
      plan_name: 'Care plan · 4 sessions',
      plan_slug: 'care-plan-4',
      plan_therapist_types: [],
      psychologist_id: null,
      psychologist: null,
      total_sessions: 4,
      remaining_sessions: 4,
      remaining_sessions_for_booking: 4,
      completed_sessions: 0,
      validity_days: 60,
      valid_until: '2027-02-05T06:30:00.000Z',
      expires_at: '2027-02-05T06:30:00.000Z',
      purchased_at: '2026-12-07T06:30:00.000Z',
      total_amount: 5200,
      currency: 'INR',
      package: null,
    },
    ...PACKAGES(),
  ],
});

/** GET /clients/follow-up → data: no suggestion, so Home shows no follow-up sheet. */
export const followUp = () => ({ suggest: false });

/**
 * GET /clients/follow-up → data, the state where Home shows the follow-up sheet
 * (story 3.1's extra gate capture, through an override): the client last saw
 * Meera Nair on 1 Dec and has three free times with her, in koott-b's shape
 * (IST date + time and the absolute `startsAt`).
 */
export const followUpSuggestion = () => ({
  suggest: true,
  therapist: { id: 'a3f1c2d4-1111-4a6b-9c01-000000000001', name: 'Meera Nair', photo: '/avatars/maria-lubin.webp' },
  last_session: { date: '2026-12-01' },
  slots: [
    { date: '2026-12-08', time: '18:00:00', startsAt: '2026-12-08T12:30:00.000Z' },
    { date: '2026-12-09', time: '10:30:00', startsAt: '2026-12-09T05:00:00.000Z' },
    { date: '2026-12-10', time: '15:00:00', startsAt: '2026-12-10T09:30:00.000Z' },
  ],
});
