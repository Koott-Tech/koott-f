// Finishing a session (story 5.2), in the shapes the story gives koott-b: booked sessions
// for the therapist (USERS.psychologist, id p1) and for the admin's Bookings, and
// GET /psychologists/sessions/:id/completion-prefill. All people are made up. Used by the
// session-completion journeys through `overrides`; the shared route table is unchanged.

const person = (id, first_name, last_name) => ({ id, first_name, last_name, phone_number: '+919800000000', user: { email: `${first_name.toLowerCase()}@example.test` } });

const session = (n, client, extra = {}) => ({
  id: `5e551052-0000-4000-8000-00000000000${n}`,
  psychologist_id: 'p1',
  client_id: client.id,
  client,
  psychologist: { id: 'p1', first_name: 'Ravi', last_name: 'Rao' },
  psychologist_name: 'Ravi Rao',
  scheduled_date: '2026-12-08',
  scheduled_time: `0${n + 5}:00:00`,
  status: 'booked',
  session_type: 'individual',
  has_private_notes: false,
  created_at: `2026-12-0${n}T09:00:00.000Z`,
  ...extra,
});

export const MEERA = session(1, person('c-meera', 'Meera', 'Nair')); // a follow-up
export const DEVAN = session(2, person('c-devan', 'Devan', 'Pillai')); // a first session, nothing stored
export const ANU = session(3, person('c-anu', 'Anu', 'Thomas'), { session_type: 'couple' }); // a couple's first session

export const NILA = session(4, person('c-nila', 'Nila', 'Menon')); // completed before, and undone
const ALL = [MEERA, DEVAN, ANU, NILA];

export const bookedSessions = () => ({ sessions: ALL, pagination: { total: ALL.length, page: 1, limit: 50 } });

export const MEERA_INTAKE = {
  condition: 'Trouble sleeping',
  concern_duration: '3-6 months',
  therapy_trigger: 'A new job with night shifts',
  therapy_awareness: 'Somewhat aware',
  tried_therapy_before: 'No',
  therapy_hesitation: 'Being judged by the family',
  client_opening_statement: 'I am tired all the time',
};
/** What Nila's session still has from its first completion; its report as koott-b stores it. */
export const NILA_OWN = {
  client_status: 'Resumed after a pause',
  summary: 'We spoke about sleep and rest',
  message_to_therapists: 'The sleep diary helps',
  message_to_operations: 'Please book the next one',
  attachments: [{ filename: 'plan.pdf', url: '/api/files/session-attachments/plan.pdf' }],
  intake: { ...MEERA_INTAKE, condition: 'Worry about exams' },
};
const NILA_REPORT = `${NILA_OWN.message_to_therapists}\n\n--- Message to Operations ---\n${NILA_OWN.message_to_operations}\n\n--- Client Opening Statement ---\n${NILA_OWN.intake.client_opening_statement}\n\n--- Operation Attachments ---\n- [plan.pdf]: ${NILA_OWN.attachments[0].url}`;
const NO_CLIENT = { sex: null, pronouns: null, age: null, age_group: null, location: null, partner_sex: null, partner_age_group: null, partner_location: null };

/** GET /psychologists/sessions/:id/completion-prefill → data, by session */
export const PREFILL = {
  [MEERA.id]: {
    session_id: MEERA.id,
    client: { ...NO_CLIENT, sex: 'Female', age_group: '25-34', location: 'Kochi' },
    previous: { session_id: '5e551052-0000-4000-8000-000000000009', date: '2026-12-01T05:30:00.000Z', intake: MEERA_INTAKE },
    own: null,
    has_private_notes: false,
  },
  [DEVAN.id]: { session_id: DEVAN.id, client: NO_CLIENT, previous: null, own: null, has_private_notes: false },
  [ANU.id]: { session_id: ANU.id, client: { ...NO_CLIENT, location: 'Thrissur' }, previous: null, own: null, has_private_notes: false },
  [NILA.id]: {
    session_id: NILA.id,
    client: { ...NO_CLIENT, sex: 'Female', age_group: '18-24', location: 'Kannur' },
    previous: { session_id: '5e551052-0000-4000-8000-000000000008', date: '2026-12-01T05:30:00.000Z', intake: MEERA_INTAKE },
    own: NILA_OWN,
    has_private_notes: false,
  },
};

/** Overrides (exact paths) that answer each session's pre-fill. */
export const prefillOverrides = (answer = (s) => PREFILL[s.id]) => Object.fromEntries(
  ALL.map((s) => [`GET /psychologists/sessions/${s.id}/completion-prefill`, (ctx) => answer(s, ctx)]),
);

/** GET /admin/sessions/:id → session. The list's rows do not hold any of this. */
const NO_ANSWERS = { client_status: null, to_operation: null, ...Object.fromEntries(Object.keys(MEERA_INTAKE).map((f) => [f, null])) };
const RECORD = {
  [NILA.id]: {
    client_status: NILA_OWN.client_status, session_summary: NILA_OWN.summary, report: NILA_REPORT,
    to_operation: NILA_OWN.message_to_operations, ...NILA_OWN.intake, has_private_notes: true,
  },
};
export const adminRecord = (s) => ({ ...s, ...NO_ANSWERS, client: { ...s.client, ...PREFILL[s.id].client }, ...RECORD[s.id] });

/** Overrides for the admin's Bookings with these sessions, whose completion `complete` answers. */
export const adminOverrides = (complete = (s) => ({ session: { ...s, status: 'completed' } })) => ({
  'GET /admin/sessions/all': bookedSessions(),
  'GET /leads/access-log': { entries: [], pagination: { page: 1, limit: 50, total: 0 } },
  ...Object.fromEntries(ALL.flatMap((s) => [
    [`GET /admin/sessions/${s.id}`, { session: adminRecord(s) }],
    [`POST /admin/sessions/${s.id}/complete`, (ctx) => complete(s, ctx)],
  ])),
});
