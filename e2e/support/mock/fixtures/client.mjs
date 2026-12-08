// The signed-in client, Asha Menon, and everything her account pages read:
//   CLIENT_USER         what sign-in stores (AuthContext's `user`); used by signIn(…, 'client')
//   clientProfile()     GET /clients/profile
//   clientSessions()    GET /clients/sessions          and GET /clients/sessions/:id (sessionById)
//   clientRefunds()     GET /clients/refunds
//   clientPayments()    GET /clients/payments
//   clientPackages()    GET /clients/packages
//   clientReceipts()    GET /clients/receipts
//   followUp()          GET /clients/follow-up
// All dates are literals around clock.mjs's FIXED_NOW (Tue 8 Dec 2026, 10:00 IST).

import { THERAPISTS } from './therapists.mjs';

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
  }),
];

export const sessionById = (id) => SESSIONS.find((s) => s.id === id) || null;

/** GET /clients/sessions → data */
export const clientSessions = () => ({ sessions: SESSIONS, pagination: { page: 1, limit: 100, total: SESSIONS.length } });

/** GET /clients/profile → data */
export const clientProfile = () => ({ client: CLIENT_PROFILE });

/** The refund the refund details page opens: /profile/refunds/<REFUND_ID>. */
export const REFUND_ID = 'f2b8c1d3-5555-4e4f-a005-000000000001';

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
  },
  {
    id: '0c9e8d7b-5555-4e4f-a005-000000000002',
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
  },
];

/** GET /clients/refunds → data */
export const clientRefunds = () => ({ refunds: REFUNDS });

/** GET /clients/payments → data (money actually taken, newest first) */
export const clientPayments = () => ({
  payments: [
    {
      id: 'd4c3b2a1-6666-4f50-b006-000000000003',
      order_id: 'order_Pq7XkE2mT9aZ1c',
      amount: 1500,
      currency: 'INR',
      state: 'refund_pending',
      at: '2026-12-02T07:00:00.000Z',
      plan_label: 'Single session',
      therapist_name: 'Meera Nair',
      session_id: 'a6d7e84a-3333-4c2d-9e03-000000000006',
    },
    {
      id: 'd4c3b2a1-6666-4f50-b006-000000000002',
      order_id: 'order_Pm3QwR8sV4bY7d',
      amount: 1200,
      currency: 'INR',
      state: 'refunded',
      at: '2026-11-25T08:40:00.000Z',
      plan_label: 'Single session',
      therapist_name: 'Arjun Varma',
      session_id: 'e4b5c628-3333-4c2d-9e03-000000000004',
    },
    {
      id: 'd4c3b2a1-6666-4f50-b006-000000000001',
      order_id: 'order_Pk1HnJ5cX2eW8f',
      amount: 8100,
      currency: 'INR',
      state: 'paid',
      at: '2026-11-20T11:04:00.000Z',
      plan_label: '6 sessions',
      therapist_name: 'Meera Nair',
      session_id: 'd93a4b17-3333-4c2d-9e03-000000000003',
    },
  ],
});

/** GET /clients/packages → data */
export const clientPackages = () => ({
  clientPackages: [
    {
      id: CLIENT_PACKAGE_ID,
      package_id: 'a3f1c2d4-pkg-3',
      psychologist_id: MEERA.id,
      psychologist: who(MEERA),
      total_sessions: 6,
      remaining_sessions: 3,
      remaining_sessions_for_booking: 3,
      purchased_at: '2026-11-20T11:04:00.000Z',
      package: { id: 'a3f1c2d4-pkg-3', session_count: 6, package_type: 'package_6', name: '6 sessions', price: 8100 },
    },
  ],
});

/** GET /clients/receipts → data */
export const clientReceipts = () => ({
  receipts: [
    {
      id: 'r9a8b7c6-7777-4061-c007-000000000001',
      session_id: 'd93a4b17-3333-4c2d-9e03-000000000003',
      receipt_number: 'KT-2026-01842',
      amount: 8100,
      file_url: null,
      created_at: '2026-11-20T11:04:00.000Z',
    },
  ],
});

/** GET /clients/follow-up → data: no suggestion, so Home shows no follow-up sheet. */
export const followUp = () => ({ suggest: false });
