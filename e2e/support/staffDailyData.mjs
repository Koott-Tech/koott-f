// Staff pages with something on them (story 16.2): tasks, a task with comments,
// people to give tasks to, training, Operations' Today, a client timeline, a blog
// to review, receipts, users, salaries and a therapist's finance profile. Answers
// for routeApi (smoke.mjs openAs → setApi): { 'METHOD /path': data }. Used by the
// daily-pages smoke entries and the request tests in staff-daily-calls.spec.mjs.

export const CREATED = '2026-12-01T10:00:00.000Z';
export const TODAY_IST = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const inDays = (n, hhmm = '18:00') => new Date(new Date(`${TODAY_IST}T${hhmm}:00+05:30`).getTime() + n * 86400000).toISOString();

const ADMIN_PERSON = { type: 'user', id: 'u-admin', key: 'user:u-admin', name: 'E2E Admin' };
const base = { assignee: ADMIN_PERSON, creator: ADMIN_PERSON, claimedBy: null, checklistDone: 0, checklistTotal: 0, created_at: CREATED, updated_at: CREATED, deadline_has_time: false, recurrence: null };
export const TASKS = [
  { ...base, id: 'tk1', title: 'Call Asha about her package', status: 'todo', priority: 'high', deadline: inDays(2, '15:30'), deadline_has_time: true, overdue: false, link_type: 'client', link_label: 'Asha Menon' },
  { ...base, id: 'tk2', title: 'Send the November payout receipts', status: 'in_progress', priority: 'urgent', deadline: inDays(-3), overdue: true, checklistDone: 1, checklistTotal: 3 },
  { ...base, id: 'tk3', title: 'Check the parenting blog draft', status: 'waiting', priority: 'normal', deadline: inDays(5), overdue: false, recurrence: 'weekly:1', creator: { type: 'system', name: 'Koott' } },
  { ...base, id: 'tk4', title: 'Update the clinic phone list', status: 'done', priority: 'low', deadline: null, overdue: false },
];
export const TASK_DETAIL = {
  task: {
    ...TASKS[0],
    assignee: { type: 'user', id: 'u-staff', key: 'user:u-staff', name: 'E2E Staff' },
    creator: { ...ADMIN_PERSON },
    details: 'Ask whether she wants to move to the 6-session pack.',
    checklist: [{ id: 'a', text: 'Find her package', done: true }, { id: 'b', text: 'Call her after 5 pm', done: false }],
  },
  comments: [{ id: 'cm1', authorName: 'E2E Admin', body: 'She prefers evening calls.', created_at: CREATED }],
  history: [{ id: 'h1', actorName: 'E2E Admin', action: 'created', created_at: CREATED }, { id: 'h2', actorName: 'E2E Admin', action: 'priority', to_value: 'high', created_at: CREATED }],
};
export const PEOPLE_FOR_TASKS = {
  people: [
    { key: 'user:u-staff', type: 'user', id: 'u-staff', name: 'E2E Staff', roleLabel: 'Staff', teams: [] },
    { key: 'user:u-admin', type: 'user', id: 'u-admin', name: 'E2E Admin', roleLabel: 'Admin', teams: [{ id: 't1', name: 'Operations' }] },
    { key: 'psychologist:p1', type: 'psychologist', id: 'p1', name: 'Ravi Rao', roleLabel: 'Therapist', teams: [] },
  ],
  teams: [{ key: 'team:t1', type: 'team', id: 't1', name: 'Operations' }],
  templates: [{ key: 'onboarding', title: 'New client onboarding', steps: 4 }],
};
export const TASKS_API = (me) => ({
  'GET /tasks': { tasks: TASKS, me: { type: 'user', id: me, key: `user:${me}` } },
  'GET /tasks/tk1': TASK_DETAIL,
  'GET /tasks/tk1/attachments': { attachments: [{ id: 'f1', name: 'package-terms.pdf', size: 20480 }] },
  'GET /tasks/people': PEOPLE_FOR_TASKS,
  'GET /tasks/notifications': { notifications: [{ id: 'n1', task_id: 'tk1', kind: 'assigned', message: 'E2E Admin gave you a task', created_at: CREATED, read_at: null, task: { title: 'Call Asha about her package' } }], unread: 1 },
  'GET /refunds/count': { open: 2 },
});

export const TRAINING = {
  'GET /training': {
    courses: [
      {
        id: 'co1', title: 'Safeguarding basics', description: 'What to do when a client is at risk.', required: true, done: 1, total: 2,
        lessons: [
          { id: 'l1', title: 'Spotting risk', body: 'Listen for words about hopelessness.\nWrite down what was said.', completedAt: CREATED },
          { id: 'l2', title: 'Who to call', body: 'Call the clinical lead first.', video_url: 'https://example.com/video', resource_url: 'https://example.com/guide.pdf', completedAt: null },
        ],
      },
      { id: 'co2', title: 'Using the booking system', description: 'Booking, moving and cancelling sessions.', required: false, done: 0, total: 1, lessons: [{ id: 'l3', title: 'Booking a session', body: 'Open Bookings.', completedAt: null }] },
    ],
  },
};

export const OPS_TODAY = {
  ...TASKS_API('u-ops'),
  'GET /tasks': { tasks: [TASKS[1]], me: { type: 'user', id: 'u-ops' } },
  'GET /admin/sessions/all': {
    sessions: [
      { id: 's1', scheduled_date: TODAY_IST, scheduled_time: '10:00:00', status: 'booked', client: { first_name: 'Asha', last_name: 'Menon' }, psychologist: { first_name: 'Ravi', last_name: 'Rao' }, google_meet_link: 'https://meet.google.com/abc-defg-hij' },
      { id: 's2', scheduled_date: TODAY_IST, scheduled_time: '15:30:00', status: 'pending_payment', client: { first_name: 'Joseph', last_name: 'K' }, psychologist: { first_name: 'Ravi', last_name: 'Rao' } },
    ],
  },
  'GET /leads': {
    leads: [
      { id: 'l1', name: 'Nila Varma', source: 'website', stage: 'new', waitingTooLong: true },
      { id: 'l2', name: 'Joseph K', source: 'booking', source_detail: 'Child therapy', stage: 'contacted', followUpDue: true },
    ],
  },
};

export const TIMELINE = {
  'GET /refunds/count': { open: 2 },
  'GET /leads/client-timeline/c1': {
    client: { name: 'Asha Menon', email: 'asha@e2e.test', phone: '+919999999999' },
    counts: { sessions: 3, payments: 2, tasks: 1 },
    attribution: { label: 'Instagram ads', first: 'Instagram ads', firstChannel: 'paid_social', last: 'Google search', campaign: 'Winter parenting', landing: '/online-child-psychologist', from: 'booking', device: 'mobile' },
    events: [
      { kind: 'session', text: 'Session with Ravi Rao: completed', at: CREATED, detail: '₹1,500' },
      { kind: 'payment', text: 'Paid ₹1,500', at: CREATED },
      { kind: 'task', id: 'tk1', text: 'Call Asha about her package', at: CREATED },
      { kind: 'lead', text: 'Lead from the website', at: CREATED },
      { kind: 'account', text: 'Account created', at: CREATED },
    ],
  },
};

export const BLOG_REVIEW = {
  'GET /blog-calendar/review/tb1': {
    blog: { title: 'Helping your child sleep', excerpt: 'Small steps for calmer nights.', content: '<p>Children sleep better with a routine.</p><h2>Start early</h2><p>Dim the lights an hour before bed.</p>' },
    task: { status: 'todo' },
  },
};

export const RECEIPTS = {
  'GET /finance/psychologists': { psychologists: [{ id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@e2e.test', designation: 'Clinical psychologist' }] },
  'GET /finance/settings/salary-employees': { employees: [], source: 'database' },
};

/** What koott-b answers for the saved salary employees (story 5.11): one without an email. */
export const SALARY_PEOPLE = {
  'GET /finance/settings/salary-employees': {
    employees: [
      { id: 'e1', employeeId: 'T-001', name: 'Asha Varma', email: 'asha@example.com', designation: 'Care manager', location: 'Calicut, India' },
      { id: 'e2', employeeId: 'T-002', name: 'Biju Nair', email: null, designation: 'Accountant', location: 'Kochi, India' },
    ],
    source: 'database',
  },
};

export const USERS = {
  'GET /admin/users': {
    users: [
      { id: 'u-c1', name: 'Asha Menon', email: 'asha@e2e.test', role: 'client', created_at: CREATED, profile: { first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999', child_name: 'Anu', child_age: 7, client_id: 'c1' } },
      { id: 'u-c2', email: 'joseph@e2e.test', role: 'client', created_at: CREATED, profile: { first_name: 'Joseph', last_name: 'K' } },
    ],
    pagination: { total: 23 },
  },
};

export const SALARIES = {
  'GET /people': {
    people: [
      { key: 'user:u-anu', id: 'u-anu', type: 'user', name: 'Anu Joseph', email: 'anu@e2e.test', role: 'operations', roleLabel: 'Operations', jobTitle: 'Care coordinator', active: true, salaryMonthly: 32000, teams: [{ id: 't1', name: 'Operations' }] },
      { key: 'psychologist:p1', id: 'p1', type: 'psychologist', name: 'Ravi Rao', email: 'ravi@e2e.test', role: 'psychologist', roleLabel: 'Therapist', jobTitle: 'Clinical psychologist', active: true, salaryMonthly: null, teams: [] },
    ],
    teams: [],
    roles: [],
  },
};

export const DOCTOR = {
  'GET /finance/doctors/p1/profile': {
    doctor: { name: 'Ravi Rao', email: 'ravi@e2e.test' },
    summary: { total_sessions: 2, completed_sessions: 1, upcoming_sessions: 1, cancelled_sessions: 0, gross_revenue: 3000, doctor_earnings: 1800, company_earnings: 1200, payout_paid: 0, payout_pending: 900, payout_not_due: 900 },
    sessions: [
      { session_id: 's1', session_date: '2026-12-02', session_time: '10:00:00', client_name: 'Asha Menon', client_email: 'asha@e2e.test', status: 'completed', session_amount: 1500, doctor_amount: 900, company_amount: 600, payout_status: 'pending', source: 'website', session_sequence_label: 'First session', booked_at: CREATED },
      { session_id: 's2', session_date: '2026-12-20', session_time: '15:30:00', client_name: 'Joseph K', client_email: 'joseph@e2e.test', status: 'booked', session_amount: 1500, doctor_amount: 900, company_amount: 600, payout_status: 'not_due', source: 'admin_manual', booked_at: CREATED },
    ],
  },
};

/** Two refund requests: a paid cancellation (Razorpay) and a client's request to cancel within 24 h. */
export const REFUNDS = {
  'GET /refunds/count': { open: 2 },
  'GET /refunds': {
    requests: [
      {
        id: 'rf1', kind: 'cancellation', status: 'pending', clientName: 'Asha Menon', clientRef: 'K-1A2B3C', clientPhone: '+919999999999', clientEmail: 'asha@e2e.test',
        session: { date: '2026-12-20', time: '10:00', type: 'Individual' }, therapistName: 'Ravi Rao', requestedBy: 'Client', created_at: CREATED,
        reason: 'Travelling', amount_paid: 1500, amount_suggested: 1500, payment: { method: 'upi', paidAt: CREATED }, razorpay_payment_id: 'pay_E2E1', canRefund: true,
      },
      {
        id: 'rf2', kind: 'cancel_request', sessionLive: true, status: 'pending', clientName: 'Joseph K', clientRef: 'K-9Z8Y7X',
        session: { date: '2026-12-19', time: '15:30', type: 'Individual' }, therapistName: 'Ravi Rao', requestedBy: 'Client', created_at: CREATED,
        amount_paid: 1200, amount_suggested: 600, razorpay_payment_id: null, canRefund: false,
      },
    ],
  },
};
