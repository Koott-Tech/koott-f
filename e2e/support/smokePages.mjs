// The smoke tests' page table (admin redesign Phase 6): every admin page,
// and the staff dashboards that reuse them, with the backend answers each
// needs. One entry per page:
//
//   {
//     path,            the URL to open
//     role,            who opens it (USERS in mockBackend.mjs)
//     title,           the top bar's title (every staff page is in the one
//                      shell, AdminShell, since story 16.1)
//     heading,         the page's own <h1>
//     table,           the table's aria-label, if the page has one
//     shows,           text the main content must show (a row's name, or an
//                      empty state when the page has no rows to mock)
//     drawer,          { query, name }: opening ?<query> shows a dialog
//                      named `name`
//     open,            [{ button, role, name }]: each button (a name or a
//                      RegExp) opens a dialog or menu that the old-green probe
//                      reads, then Escape closes it (story 16.2)
//     api,             { 'GET /path': data | (ctx) => data }: answers on top
//                      of the shared ones (see routeApi)
//   }
//
// The answers use the backend's real shapes: each comes from the page's
// data module (src/components/admin/<page>/*Data.js and friends), and is
// sent wrapped as { success: true, data }.

import * as DAILY from './staffDailyData.mjs';
import { adminPlans, adminTags } from './mock/fixtures/plans.mjs';
import { PRICE_SUGGESTIONS } from './mock/fixtures/priceSuggestions.mjs';

const CREATED = '2026-12-01T10:00:00.000Z';

/**
 * Menu items each role's side menu must show (story 16.1): the smoke test finds
 * the shell (#admin-main) and these links in the Side menu, so each page is
 * proven to open in its role's own menu (and never another role's).
 */
export const ROLE_MENU = {
  admin: ['Home', 'Bookings', 'Leads'],
  superadmin: ['Home', 'Finance overview', 'Psychologist overview'],
  marketing: ['Highlights', 'Blog', 'Tasks'],
  finance: ['Dashboard', 'Targets & Forecast', 'Receipts', 'Salaries', 'Tasks'],
  hr: ['People', 'Onboarding progress', 'Job postings', 'Tasks'],
  operations: ['Today', 'Leads', 'Client timeline', 'Tasks'],
  staff: ['My tasks', 'Training', 'My documents'],
  psychologist: ['Dashboard', 'Sessions', 'Tasks', 'Training', 'Settings'],
};
/** Links a role's side menu must NOT show (another role's menu). */
export const NOT_IN_MENU = {
  finance: ['Home', 'Finance overview', 'People', 'Today'],
  hr: ['Home', 'Dashboard', 'Today', 'My tasks'],
  operations: ['Home', 'Dashboard', 'People', 'My tasks'],
  staff: ['Home', 'Dashboard', 'People', 'Today'],
  psychologist: ['Home', 'Psychologist overview', 'Availability', 'Messages', 'Notifications'],
  marketing: ['Home', 'Dashboard', 'People', 'Today'],
};

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TODAY = ymd(new Date());

/* ------------------------------------------------------------- records */

const CLIENT = {
  id: 'c1',
  first_name: 'Asha',
  last_name: 'Menon',
  phone_number: '+919999999999',
  user: { email: 'asha@e2e.test' },
};
const THERAPIST = { id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@e2e.test', individual_session_price: 1500 };

const SESSION = {
  id: 's1',
  status: 'booked',
  client_id: CLIENT.id,
  psychologist_id: THERAPIST.id,
  client: CLIENT,
  psychologist: { id: THERAPIST.id, first_name: 'Ravi', last_name: 'Rao' },
  scheduled_date: TODAY,
  scheduled_time: '23:30:00',
  session_type: 'individual',
  price: 1500,
  source: 'admin_manual',
  payment_status: 'paid',
  created_at: CREATED,
};

const CLIENT_USER = {
  id: 'u-c1',
  client_id: 'c1',
  role: 'client',
  email: 'asha@e2e.test',
  created_at: CREATED,
  profile: { id: 'c1', client_id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999' },
};

const CLIENT_SUMMARY = {
  client: { id: 'c1', userId: 'u-c1', name: 'Asha Menon', phone: '+919999999999', email: 'asha@e2e.test', createdAt: CREATED },
  stats: { sessions: 1 },
  nextSession: null,
  packages: [],
  recentSessions: [],
  payments: [],
  notes: [],
  leadSource: null,
  timeline: [],
};

const LEAD = {
  id: 'l1',
  name: 'Nila Varma',
  phone: '+918888888888',
  email: 'nila@e2e.test',
  stage: 'new',
  source: 'website',
  created_at: CREATED,
};

const PERSON = {
  key: 'user:u-anu',
  id: 'u-anu',
  type: 'user',
  name: 'Anu Joseph',
  email: 'anu@e2e.test',
  role: 'operations',
  jobTitle: 'Care coordinator',
  active: true,
  teams: [{ id: 't1', name: 'Operations' }],
  calendar: null,
};
const THERAPIST_PERSON = {
  key: 'psychologist:p1',
  id: 'p1',
  type: 'psychologist',
  name: 'Ravi Rao',
  email: 'ravi@e2e.test',
  role: 'psychologist',
  jobTitle: 'Clinical psychologist',
  active: true,
  teams: [],
  calendar: 'needs_reconnect',
};
const PEOPLE = {
  people: [PERSON, THERAPIST_PERSON],
  teams: [{ id: 't1', name: 'Operations' }],
  roles: [{ value: 'operations', label: 'Operations' }, { value: 'hr', label: 'HR' }],
};

const TEAMS = {
  teams: [
    {
      id: 't1',
      name: 'Operations',
      description: 'Bookings and clients',
      members: [{ key: PERSON.key, type: 'user', id: PERSON.id, name: PERSON.name }],
      lead: { key: PERSON.key, type: 'user', id: PERSON.id, name: PERSON.name },
    },
  ],
};

const ONBOARDING = {
  therapists: [
    {
      id: 'p1',
      name: 'Ravi Rao',
      email: 'ravi@e2e.test',
      designation: 'Clinical psychologist',
      steps: [
        { key: 'login', label: 'Login', done: true },
        { key: 'calendar', label: 'Google Calendar', done: false },
      ],
      done: 1,
      total: 2,
      createdAt: CREATED,
    },
  ],
};

const THERAPIST_GROUPS = {
  ready: true,
  groups: [{ id: 'g1', name: 'Group A', color: '#2563EB' }],
  therapists: [{ id: 'p1', name: 'Ravi Rao', designation: 'Clinical psychologist', active: true, groupId: 'g1' }],
};
const GROUPS_REPORT = {
  ready: true,
  dateFrom: '2026-12-01',
  dateTo: '2026-12-31',
  groups: [
    {
      id: 'g1',
      name: 'Group A',
      color: '#2563EB',
      therapistCount: 1,
      sessions: 1,
      revenue: 1500,
      therapists: [{ id: 'p1', name: 'Ravi Rao', sessions: 1, revenue: 1500 }],
    },
  ],
  totals: { sessions: 1, revenue: 1500 },
};

const THERAPISTS_SUMMARY = {
  therapists: [
    {
      name: 'Ravi Rao',
      email: 'ravi@e2e.test',
      bookingsCount: 3,
      completedCount: 2,
      revenue: 4500,
      latestBookingAt: CREATED,
      psychologist: {
        id: 'p1',
        firstName: 'Ravi',
        lastName: 'Rao',
        email: 'ravi@e2e.test',
        designation: 'Clinical psychologist',
        google_calendar_connected: true,
      },
    },
  ],
  summary: { therapists: 1, bookings: 3, revenue: 4500 },
};

const RESCHEDULE_REQUEST = {
  id: 'r1',
  type: 'warning',
  title: 'Reschedule request',
  message: 'Client asked to move the session.',
  is_read: false,
  created_at: CREATED,
  related_id: 's1',
  client: { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999' },
  psychologist: { id: 'p1', first_name: 'Ravi', last_name: 'Rao' },
  session: { ...SESSION },
};

const ASSESSMENT_SESSION = {
  ...SESSION,
  id: 'as1',
  session_type: 'assessment',
  assessment_id: 'a1',
  payment_id: 'pay1',
  session_number: 1,
  assessment: { id: 'a1', hero_title: 'ADHD assessment' },
};

const COURSE = {
  id: 'co1',
  title: 'Safeguarding basics',
  description: 'What to do when a client is at risk.',
  audience: 'everyone',
  required: true,
  is_published: true,
  lessons: [{ id: 'le1', title: 'Spotting risk', position: 1 }],
};

const APPLICATION = {
  id: 'ap1',
  name: 'Meera Pillai',
  email: 'meera@e2e.test',
  phone: '+917777777777',
  career_id: 'ca1',
  career_title: 'Child psychologist',
  stage: 'applied',
  created_at: CREATED,
};
const CAREER = {
  id: 'ca1',
  title: 'Child psychologist',
  slug: 'child-psychologist',
  department: 'Clinical',
  location: 'Kochi',
  employment_type: 'full_time',
  status: 'open',
  short_description: 'Work with children and families.',
  created_at: CREATED,
  updated_at: CREATED,
};

const DOCUMENT = {
  id: 'd1',
  title: 'RCI licence',
  kind: 'licence',
  person_type: 'user',
  person_id: 'u-anu',
  personName: 'Anu Joseph',
  file_name: 'licence.pdf',
  expires_on: '2027-06-30',
  created_at: CREATED,
};

const COUPON = {
  id: 'cp1',
  code: 'WELCOME10',
  description: 'First session discount',
  discount_type: 'percentage',
  discount_value: 10,
  max_discount_amount: null,
  min_order_amount: null,
  max_redemptions: 100,
  per_user_limit: 1,
  used_count: 3,
  is_active: true,
  expires_at: '2027-03-31T18:29:59.000Z',
  created_at: CREATED,
};

const REGISTRATION = {
  id: 'er1',
  event_slug: 'parenting-workshop',
  event_title: 'Parenting workshop',
  full_name: 'Lakshmi Nair',
  email: 'lakshmi@e2e.test',
  country_code: '+91',
  phone: '9666666666',
  whatsapp_e164: '+919666666666',
  attendance_status: null,
  created_at: CREATED,
};
const EVENTS_ANSWER = (ctx) =>
  ctx.query.get('page')
    ? { registrations: [REGISTRATION], pagination: { page: 1, limit: 50, total: 1 } }
    : { events: [{ event_slug: REGISTRATION.event_slug, event_title: REGISTRATION.event_title, registrations: [REGISTRATION] }] };

const ALERT = {
  id: 'al1',
  raisedBy: 'Ravi Rao',
  client_ref: 'C-104',
  summary: 'Client mentioned self-harm in session.',
  status: 'open',
  created_at: CREATED,
};

const LOG_ENTRY = {
  id: 'e1',
  user_id: 'u-anu',
  user_email: 'anu@e2e.test',
  user_role: 'operations',
  action: 'view',
  resource: 'client',
  resource_id: 'c1',
  timestamp: CREATED,
  at: CREATED,
  details: {},
  actor: { id: 'u-anu', email: 'anu@e2e.test', name: 'Anu Joseph', role: 'operations' },
  verb: 'viewed',
  record: 'Asha Menon',
};

const BLOG = {
  id: 'b1',
  title: 'Helping your child sleep',
  slug: 'helping-your-child-sleep',
  excerpt: 'Small steps for calmer nights.',
  author_name: 'Ravi Rao',
  status: 'published',
  created_at: CREATED,
  updated_at: CREATED,
  published_at: CREATED,
};

const EVENT_PAGE = {
  id: 'ep1',
  slug: 'parenting-workshop',
  status: 'published',
  seo_title: 'Parenting workshop',
  seo_description: 'A two-hour workshop for parents.',
  canonical_url: null,
  cms_data: {},
  created_at: CREATED,
  updated_at: CREATED,
};

const STAFF = {
  staff: [
    { id: 'u-anu', name: 'Anu Joseph', email: 'anu@e2e.test', role: 'operations', lastActive: CREATED, isActive: true },
    { id: 'u-super', name: 'E2E Super', email: 'super@e2e.test', role: 'superadmin', lastActive: CREATED, isActive: true, isSelf: true },
  ],
  roles: [
    { role: 'operations', label: 'Operations' },
    { role: 'hr', label: 'HR' },
    { role: 'admin', label: 'Admin' },
  ],
};

const LEAD_SOURCES = {
  from: '2026-09-09',
  to: TODAY,
  sources: [{ source: 'booking', leads: 12, contacted: 9, converted: 4, lost: 2, paying: 3 }],
  lostReasons: [{ reason: 'price', count: 2 }],
  channels: [{ label: 'Website', channel: 'website', leads: 12, contacted: 9, converted: 4, paying: 3 }],
  bookingChannels: [{ label: 'Website', channel: 'website', bookings: 5, clients: 3, revenue: 7500 }],
};

export const TASK = {
  id: 'tk1',
  title: 'Call Asha about her package',
  status: 'todo',
  priority: 'normal',
  deadline: null,
  overdue: false,
  assignee: { type: 'user', id: 'u-admin', name: 'E2E Admin' },
  creator: { type: 'user', id: 'u-admin', name: 'E2E Admin' },
  claimedBy: null,
  checklistDone: 0,
  checklistTotal: 0,
  created_at: CREATED,
};

/** The Tasks pages' answer, for the signed-in person `me`. */
const TASKS_API = (me) => ({ 'GET /tasks': { tasks: [TASK], me: { type: 'user', id: me } } });

// The psychologist pages list only the signed-in user's own sessions.
const MY_SESSION = { ...SESSION, id: 's2', psychologist_id: 'u-super' };
// The same, for the psychologist role (USERS.psychologist is p1).
const PSY_SESSION = { ...SESSION, id: 's2', psychologist_id: 'p1' };

/* ------------------------------------------------------------- finance */

const FORECAST = {
  from: TODAY.slice(0, 7),
  to: TODAY.slice(0, 7),
  method: 'days',
  actual: 15000,
  target: 100000,
  forecast: 60000,
  forecast_pct: 60,
  achieved_pct: 15,
  days_used: 7,
  days_total: 31,
  target_months_set: 1,
  targets_ready: true,
  needed: null,
  months: [{ month: TODAY.slice(0, 7), target: 100000, actual: 15000, forecast: 60000, days_in_month: 31, status: 'current' }],
  days: [{ date: `${TODAY.slice(0, 7)}-01`, sales: 15000, to_date: 15000, forecast: null }],
};

const PROFIT_LOSS = {
  from: `${TODAY.slice(0, 7)}-01`,
  to: TODAY,
  capitalized_expenses: 0,
  income: {
    session_fees: 15000,
    refunds: 0,
    revenue_from_operations: 15000,
    other_income: [],
    other_income_total: 0,
    total: 15000,
  },
  expenses: {
    therapist_fees: 9000,
    operating: [],
    depreciation: 0,
    depreciation_by_category: [],
    loss_on_disposal: 0,
    total: 9000,
  },
  gross_profit: 6000,
  gross_margin_pct: 40,
  net_profit: 6000,
  net_margin_pct: 40,
};

const BALANCE_SHEET = {
  as_of: TODAY,
  ready: { manual_items: false },
  cash_bank_entered: false,
  totals: {
    equity: 0,
    non_current_liabilities: 0,
    current_liabilities: 0,
    equity_and_liabilities: 0,
    non_current_assets: 0,
    current_assets: 0,
    assets: 0,
    difference: 0,
  },
  equity: [],
  liabilities: { current: [], non_current: [] },
  assets: { current: [], non_current: [] },
  fixed_assets: [],
};

const TDS = {
  label: 'FY 2026-27',
  deposits_ready: true,
  months: [],
  quarters: [],
  totals: { gross: 0, tds: 0, deposited: 0, outstanding: 0 },
  next_due: null,
  overdue_count: 0,
};

/* --------------------------------------------------------------- pages */

const PEOPLE_API = { 'GET /people': PEOPLE };
const TEAMS_API = { 'GET /teams': TEAMS, 'GET /tasks/people': { people: [] } };
const DOCUMENTS_API = { 'GET /documents': { documents: [DOCUMENT], kinds: [{ value: 'licence', label: 'Licence' }] }, 'GET /tasks/people': { people: [] } };
const ONBOARDING_API = { 'GET /people/therapist-onboarding': ONBOARDING };
const THERAPISTS_API = { 'GET /admin/therapists/summary': THERAPISTS_SUMMARY, 'GET /admin/therapist-groups': THERAPIST_GROUPS };
const PRICE_SUGGESTIONS_API = { 'GET /admin/price-suggestions': { suggestions: [PRICE_SUGGESTIONS[0]], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } } };
const PROFILE_CHANGE = { id: 'pc1', field: 'card_intro', status: 'open', old_value: 'Hello', new_value: 'Calm, practical help', outdated: false, therapist: { id: 'p1', name: 'Ravi Rao' }, suggested_at: CREATED, decided_at: null, decided_by: null, note: null };
const PROFILE_CHANGES_API = { 'GET /admin/profile-changes': { changes: [PROFILE_CHANGE], pagination: { page: 1, limit: 100, total: 1, totalPages: 1 } } };
const CONCERNS_API = { 'GET /admin/tags': { tags: { expertise: [{ value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 10, isActive: true, conditions: [], keywords: ['Social anxiety'] }] }, ready: true } };
const GROUPS_API = {
  'GET /therapist-groups/report': GROUPS_REPORT,
  'GET /admin/therapist-groups': THERAPIST_GROUPS,
  'GET /admin/therapist-listing-pattern': { pattern: [] },
};
const TRAINING_API = {
  'GET /training': { courses: [COURSE], canManage: true },
  'GET /training/progress': {
    courses: [COURSE],
    people: [{ key: PERSON.key, name: PERSON.name, roleLabel: 'Operations', courses: [{ id: COURSE.id, done: 1, total: 1 }] }],
  },
};
const CAREERS_API = { 'GET /careers/admin': { careers: [CAREER], pagination: { page: 1, limit: 500, total: 1 } } };
const CAREER_EDIT_API = { 'GET /careers/admin/ca1': CAREER };
const APPLICATIONS_API = {
  'GET /careers/admin/applications': { applications: [APPLICATION], stages: [], pagination: { page: 1, limit: 50, total: 1 } },
  ...CAREERS_API,
};
const LEAD_SOURCES_API = { 'GET /leads/sources': LEAD_SOURCES };
const BLOGS_API = { 'GET /blogs/admin': { blogs: [BLOG], pagination: { page: 1, limit: 200, total: 1 } } };
const BLOG_EDIT_API = { 'GET /blogs/admin/b1': { ...BLOG, content: '<p>Small steps for calmer nights.</p>', tags: ['sleep'], categories: ['Parenting'] } };
const EVENT_PAGES_API = { 'GET /event-pages/admin': { pages: [EVENT_PAGE], pagination: { page: 1, limit: 200, total: 1 } } };
const EVENT_PAGE_EDIT_API = { 'GET /event-pages/admin/ep1': EVENT_PAGE };
// S7.3: koott-b blogCalendarController.calendar and leadsController.eventResults.
export const BLOG_CALENDAR_API = {
  'GET /blog-calendar': {
    items: [
      { kind: 'plan', stage: 'planned', id: 'tp1', title: 'Exam stress', date: `${TODAY}T04:30:00.000Z`, taskId: 'tp1' },
      { kind: 'post', stage: 'drafted', id: 'b2', slug: 'sleep-teens', title: 'Sleep and teens', status: 'draft', date: `${TODAY}T05:00:00.000Z`, reviewer: null, reviewTaskId: null },
      { kind: 'post', stage: 'published', id: 'b1', slug: 'child-sleep', title: 'Helping your child sleep', status: 'published', date: CREATED, reviewer: null, reviewTaskId: null },
    ],
  },
};
export const EVENT_RESULTS_API = {
  'GET /leads/event-results': {
    events: [{ slug: 'mindful-parenting', title: 'Mindful parenting', registrations: 10, attended: 6, converted: 3, paying: 2, first: CREATED, last: CREATED }],
  },
};
export const ASSESSMENT_PAGES_API = {
  'GET /assessments/admin': {
    assessments: [{ id: 'a1', slug: 'adhd', hero_title: 'ADHD assessment', seo_title: 'ADHD assessment', status: 'published', category: 'Child', menu_order: 0, created_at: CREATED, updated_at: CREATED }],
    pagination: { page: 1, limit: 200, total: 1, totalPages: 1 },
  },
};
export const BETTER_PARENTING_API = {
  'GET /better-parenting/admin': {
    pages: [{ id: 'bp1', slug: 'toddlers', hero_title: 'Parenting toddlers', hero_subtext: 'Calm mornings', status: 'draft', menu_order: 0, created_at: CREATED, updated_at: CREATED }],
    pagination: { page: 1, limit: 200, total: 1, totalPages: 1 },
  },
};
// Story 16.3c: the Better Parenting and Assessment page builders open a page by its id.
const BETTER_PARENTING_EDIT_API = {
  'GET /better-parenting/admin/bp1': { id: 'bp1', slug: 'toddlers', hero_title: 'Parenting toddlers', hero_subtext: 'Calm mornings', status: 'draft', menu_order: 0, faqs: [], created_at: CREATED, updated_at: CREATED },
};
const ASSESSMENT_EDIT_API = {
  'GET /assessments/admin/a1': { id: 'a1', slug: 'adhd', hero_title: 'ADHD assessment', seo_title: 'ADHD assessment', status: 'published', category: 'adhd', menu_order: 0, created_at: CREATED, updated_at: CREATED },
};
const EVENTS_API = { 'GET /admin/event-registrations': EVENTS_ANSWER };
const BOOKINGS_API = {
  'GET /admin/sessions/all': { sessions: [SESSION], pagination: { total: 1, page: 1, limit: 50 } },
  'GET /admin/psychologists': [THERAPIST],
  'GET /admin/sessions/s1': { session: SESSION },
};
const CLIENTS_API = {
  'GET /admin/users': { users: [CLIENT_USER], pagination: { total: 1, page: 1, limit: 50 } },
  'GET /admin/clients/c1/summary': CLIENT_SUMMARY,
};
const LEADS_API = {
  'GET /leads': { leads: [LEAD], counts: { new: 1 } },
  'GET /leads/l1': { lead: LEAD },
};
const RESCHEDULE_API = { 'GET /admin/reschedule-requests': [RESCHEDULE_REQUEST] };

// /marketing analytics (S7.2): /marketing/meta once, then each section's own
// calls. Shapes from koott-b controllers/marketingController.js (report/*,
// live, saved), marketingOpsReports.js (ops/*) and pagesController.js.
const STAT = (value) => ({ value, prev: Math.max(0, value - 3), spark: [1, 3, 2, 4, value], today: 2, yesterday: 1 });
export const MARKETING_HIGHLIGHTS = {
  keyStats: {
    sessions: STAT(120), contactClicks: STAT(8), totalSales: STAT(45000), totalOrders: STAT(30),
    uniqueVisitors: STAT(90), bookings: STAT(28), postViews: STAT(64),
  },
  sales: { topSelling: [], bySource: [{ label: 'Instagram', revenue: 30000, prev: 20000 }] },
  visitors: {
    sessionsOverTime: [{ day: '2026-12-01', sessions: 40 }, { day: '2026-12-02', sessions: 80 }],
    topSources: [{ label: 'Google', sessions: 70, prev: 50 }],
    countries: [{ country: 'India', sessions: 110 }],
  },
  engagement: {
    topPages: [{ path: '/online-child-psychologist', sessions: 60, prev: 40 }],
    stats: { current: { pagesPerSession: 2.1, avgDuration: 95, bounceRate: 0.4 }, previous: { pagesPerSession: 1.9, avgDuration: 80, bounceRate: 0.45 } },
    buttons: [],
  },
  marketing: { search: { configured: false }, meta: { sending: false, prepared: 0, held: 0, sent: 0, holdReason: 'Not set up', pixelConfigured: false } },
  blog: { posts: [], heatmap: Array.from({ length: 7 }, () => Array(12).fill(0)) },
};
export const MARKETING_TRAFFIC = {
  sessions: 120, prevSessions: 100, visitors: 90, prevVisitors: 80,
  sessionsOverTime: [{ day: '2026-12-01', sessions: 40, previous: 30 }, { day: '2026-12-02', sessions: 80, previous: 60 }],
  sources: [{ label: 'Google', sessions: 70, prev: 50 }, { label: 'Instagram', sessions: 50, prev: 40 }],
  avgByDay: Array.from({ length: 7 }, (_, dow) => ({ dow, avg: 10 + dow })),
  newVsReturning: { total: 90, new: 60, returning: 30 },
  devices: [{ device: 'mobile', sessions: 80 }, { device: 'desktop', sessions: 35 }, { device: 'tablet', sessions: 5 }],
  countries: [{ country: 'India', sessions: 110 }, { country: 'United Arab Emirates', sessions: 10 }],
  insights: [{ kind: 'rise', path: '/online-child-psychologist', before: 20, now: 60 }],
};
const NOW = new Date();
const minutesAgo = (m) => new Date(NOW.getTime() - m * 60_000).toISOString();
export const MARKETING_LIVE = {
  activeNow: 2,
  events: [
    { id: 12, name: 'booking_started', at: minutesAgo(1), page: 'booking', channel: 'direct', region: 'India', device: 'mobile', value: null, method: null },
    { id: 11, name: 'page_view', at: minutesAgo(2), page: 'listing', channel: 'organic_search', region: 'India', device: 'desktop', value: null, method: null },
  ],
};
export const MARKETING_REALTIME = {
  minutes: 15,
  generatedAt: NOW.toISOString(),
  summary: { sessions: 2, visitors: 2, inBooking: 1, booked: 0 },
  byPage: [{ key: '/book-malayali-psychologists', sessions: 1 }, { key: '/online-child-psychologist/anxiety-and-panic-attacks-in-teenagers-kerala', sessions: 1 }],
  byChannel: [{ key: 'organic_search', sessions: 1 }, { key: 'direct', sessions: 1 }],
  rows: [
    {
      session: 'c0ffee00-1111-4222-8333-444455556666', startedAt: minutesAgo(9), lastAt: minutesAgo(1), seconds: 480,
      landing: '/', current: '/book/ravi-rao', previous: '/therapists', pages: 4, events: 9, lastEvent: 'booking_started',
      stage: 'Started booking', furthest: 3, channel: 'direct', campaign: null, device: 'mobile', region: 'India',
    },
  ],
};
export const MARKETING_FUNNEL = {
  filters: { channel: null, device: null, therapist: null },
  summary: { entered: 40, completed: 12, conversion: 0.3, abandoned: 28, abandonRate: 0.7 },
  rows: [
    { step: 'counsellor_list_view', label: 'Viewed the therapist list', order: 1, sessions: 120, visitors: 100, prevSessions: 90, toPrevious: null, ofEntry: 1, dropped: null },
    { step: 'booking_started', label: 'Started booking', order: 3, sessions: 40, visitors: 38, prevSessions: 30, toPrevious: 0.33, ofEntry: 0.33, dropped: 80 },
    { step: 'booking_completed', label: 'Paid — booking confirmed', order: 10, sessions: 12, visitors: 12, prevSessions: 9, toPrevious: 0.3, ofEntry: 0.1, dropped: 28 },
  ],
  stopped: [{ step: 'booking_started', label: 'Started booking', order: 3, sessions: 20 }],
};
const BANDS = (peak) => Array.from({ length: 12 }, (_, i) => ({
  band: i * 2,
  label: `${(i * 2) % 12 || 12} ${i * 2 < 12 ? 'AM' : 'PM'}–${(i * 2 + 2) % 12 || 12} ${i * 2 + 2 < 12 || i * 2 + 2 === 24 ? 'AM' : 'PM'}`,
  sessions: i === peak ? 6 : i > 3 ? 1 : 0,
}));
export const OPS_OVERVIEW = {
  kpis: {
    sessions: 14, newClients: 5, returningClients: 6, slotsOpened: 30, slotsOpenedByPeople: 4,
    slotsBookable: 22, slotsScheduled: 40, peakBookingHour: '2 PM–4 PM', peakSessionHour: '8 PM–10 PM',
  },
  bookingTime: { total: 14, hours: [], bands: BANDS(7), peak: { label: '2 PM–4 PM', sessions: 6 } },
  sessionTime: { total: 14, undated: 0, hours: [], bands: BANDS(10), peak: { label: '8 PM–10 PM', sessions: 6 } },
  clients: {
    sessions: { total: 14, new: 5, returning: 9 },
    clients: { total: 11, new: 5, returning: 6 },
    byStatus: [{ status: 'completed', sessions: 10 }],
    activeStatuses: ['booked', 'completed'],
  },
  slotOpenings: {
    total: 2, byActor: { system: 1, therapist: 1, admin: 0, client: 0 }, openedByPeople: 1,
    byDay: [{ date: TODAY, slots: 2 }],
    leadTime: { sameDay: 1, within3: 1, within7: 0, beyond7: 0 },
    perTherapist: [{ psychologistId: 'p1', slots: 2 }],
    openings: [
      { psychologistId: 'p1', slotDate: TODAY, slotTime: '18:00:00', openedDate: TODAY, openedAt: NOW.toISOString(), actor: 'therapist', leadDays: 0, sameDay: true },
    ],
    trackingSince: '2026-01-01T00:00:00Z',
  },
  slots: { scheduledInPeriod: 40, bookable: 22, booked: 18, byDay: [{ date: TODAY, slots: 8, bookable: 5 }], perTherapist: [{ psychologistId: 'p1', slots: 8, bookable: 5 }] },
  comparison: {
    groupBy: 'team',
    rows: [
      { id: 't1', name: 'Group A', sessions: 10, newClients: 3, returningClients: 4, slotsScheduled: 30, slotsBookable: 15, slotsOpened: 20, slotsOpenedByPeople: 3 },
      { id: 'ungrouped', name: 'Ungrouped', sessions: 4, newClients: 2, returningClients: 2, slotsScheduled: 10, slotsBookable: 7, slotsOpened: 10, slotsOpenedByPeople: 1 },
    ],
  },
};
const SITE_PAGES = {
  summary: { total: 2, good: 1, needsAttention: 1, critical: 0, missingTitle: 1, noindex: 0 },
  pages: [
    { key: 'site_home', name: 'Home', path: '/', pageType: 'static', seoStatus: 'good', seoScore: 92, indexable: true, seo: { title: 'Koott', description: 'Online therapy' }, updatedAt: '2026-11-20T10:00:00Z', updatedBy: 'mkt@e2e.test' },
    { key: 'site_about', name: 'About', path: '/about-us', pageType: 'static', seoStatus: 'needs_attention', seoScore: 61, indexable: true, seo: {}, updatedAt: null, updatedBy: null },
  ],
};
export const MARKETING_API = {
  'GET /marketing/meta': { today: TODAY, environments: { production: 1 } },
  'GET /marketing/highlights': MARKETING_HIGHLIGHTS,
  'GET /marketing/traffic': MARKETING_TRAFFIC,
  'GET /marketing/live': MARKETING_LIVE,
  'GET /marketing/report/realtime': MARKETING_REALTIME,
  'GET /marketing/report/booking-funnel': MARKETING_FUNNEL,
  'GET /marketing/saved': { reports: [] },
  'GET /marketing/ops/teams': [
    { id: 't1', name: 'Group A', color: null, sort_order: 0, therapists: 1 },
    { id: 'ungrouped', name: 'Ungrouped', color: null, sort_order: 9999, therapists: 1 },
  ],
  'GET /marketing/ops/therapists': [{ id: 'p1', name: 'Ravi Rao', team: 't1' }],
  'GET /marketing/ops/overview': OPS_OVERVIEW,
  'GET /pages': SITE_PAGES,
};

export const ADMIN_PAGES = [
  /* Daily work */
  {
    path: '/admin',
    title: 'Home',
    heading: 'Home',
    shows: 'Leads to call',
    api: {
      'GET /admin/sessions/all': { sessions: [SESSION], pagination: { total: 1, page: 1, limit: 100 } },
      'GET /leads': { leads: [LEAD], counts: { new: 1 } },
      'GET /tasks': { tasks: [], me: {} },
    },
  },
  { path: '/admin/tasks', title: 'Tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, open: [{ button: /New task/, role: 'dialog' }], api: DAILY.TASKS_API('u-admin') },

  /* Clients & sessions */
  {
    path: '/admin/bookings',
    title: 'Bookings',
    heading: 'Bookings',
    table: 'Bookings',
    shows: 'Asha Menon',
    drawer: { query: 'booking=s1', name: 'Asha Menon' },
    api: BOOKINGS_API,
  },
  {
    path: '/admin/users',
    title: 'Clients',
    heading: 'Clients',
    table: 'Clients',
    shows: 'Asha Menon',
    drawer: { query: 'client=c1', name: 'Asha Menon' },
    api: CLIENTS_API,
  },
  {
    path: '/admin/rescheduling',
    title: 'Rescheduling',
    heading: 'Rescheduling requests',
    table: 'Reschedule requests',
    shows: 'Asha Menon',
    drawer: { query: 'request=r1', name: 'Asha Menon' },
    api: RESCHEDULE_API,
  },
  {
    path: '/admin/assessment-sessions',
    title: 'Assessment sessions',
    heading: 'Assessment sessions',
    table: 'Assessment sessions',
    shows: 'Asha Menon',
    drawer: { query: 'assessment=a1_c1_pay1', name: 'Asha Menon' },
    api: { 'GET /admin/sessions/all': { sessions: [ASSESSMENT_SESSION], pagination: { total: 1 } } },
  },

  /* Therapists */
  {
    path: '/admin/therapists',
    title: 'Therapists',
    heading: 'Therapists',
    table: 'Therapists',
    shows: 'Ravi Rao',
    drawer: { query: 'therapist=p1', name: 'Ravi Rao' },
    api: THERAPISTS_API,
  },
  { path: '/admin/price-suggestions', title: 'Price suggestions', heading: 'Price suggestions', table: 'Price suggestions', shows: 'Tara Sample', api: PRICE_SUGGESTIONS_API },
  { path: '/admin/profile-changes', title: 'Profile changes', heading: 'Profile changes', shows: 'Ravi Rao', api: PROFILE_CHANGES_API },
  { path: '/admin/concerns', title: 'Concerns', heading: 'Concerns', table: 'Concerns', shows: 'Anxiety disorders', api: CONCERNS_API },
  { path: '/admin/therapist-groups', title: 'Groups', heading: 'Therapist groups', table: 'Therapists and their groups', shows: 'Ravi Rao', api: GROUPS_API },
  { path: '/admin/calendar', title: 'Calendar sync', heading: 'Calendar sync', table: 'Calendar sync', shows: 'Ravi Rao', api: PEOPLE_API },
  {
    path: '/admin/therapist-onboarding',
    title: 'Onboarding',
    heading: 'Therapist onboarding',
    table: 'Therapist onboarding',
    shows: 'Ravi Rao',
    drawer: { query: 'onboarding=p1', name: 'Ravi Rao' },
    api: ONBOARDING_API,
  },

  /* Growth */
  {
    path: '/admin/leads',
    title: 'Leads',
    heading: 'Leads',
    shows: 'Nila Varma',
    drawer: { query: 'lead=l1', name: 'Nila Varma' },
    api: LEADS_API,
  },
  { path: '/admin/lead-sources', title: 'Lead sources', heading: 'Lead sources', table: 'Leads by source', shows: 'Booking form', api: LEAD_SOURCES_API },
  {
    path: '/admin/coupons',
    title: 'Coupons',
    heading: 'Discount coupons',
    table: 'Coupons',
    shows: 'WELCOME10',
    drawer: { query: 'coupon=cp1', name: 'WELCOME10' },
    api: { 'GET /coupons/admin': { coupons: [COUPON] }, 'GET /coupons/admin/cp1/redemptions': { redemptions: [] } },
  },
  // Story 8.1: the plans the Pricing page sells (8.1-B's shapes, the mock's seed); Edit opens the form.
  {
    path: '/admin/plans',
    title: 'Plans',
    heading: 'Plans',
    table: 'Plans',
    shows: 'Wellbeing +',
    open: [{ button: 'New plan', role: 'dialog' }],
    api: { 'GET /admin/plans': adminPlans({}), 'GET /admin/tags': adminTags() },
  },
  {
    path: '/admin/events',
    title: 'Events',
    heading: 'Event registrations',
    table: 'Event registrations',
    shows: 'Lakshmi Nair',
    drawer: { query: 'registration=er1', name: 'Lakshmi Nair' },
    api: EVENTS_API,
  },

  /* Team */
  {
    path: '/admin/people',
    title: 'People',
    heading: 'People',
    table: 'People',
    shows: 'Anu Joseph',
    drawer: { query: 'person=user:u-anu', name: 'Anu Joseph' },
    api: PEOPLE_API,
  },
  {
    path: '/admin/teams',
    title: 'Teams',
    heading: 'Teams',
    table: 'Teams',
    shows: 'Operations',
    drawer: { query: 'team=t1', name: 'Operations' },
    api: TEAMS_API,
  },
  {
    path: '/admin/training',
    title: 'Training',
    heading: 'Training',
    table: 'Training progress',
    shows: 'Anu Joseph',
    drawer: { query: 'course=co1', name: 'Safeguarding basics' },
    api: TRAINING_API,
  },
  {
    path: '/admin/applications',
    title: 'Job applications',
    heading: 'Job applications',
    table: 'Job applications',
    shows: 'Meera Pillai',
    drawer: { query: 'application=ap1', name: 'Meera Pillai' },
    api: APPLICATIONS_API,
  },
  {
    path: '/admin/documents',
    title: 'Documents',
    heading: 'Documents',
    table: 'Documents',
    shows: 'RCI licence',
    drawer: { query: 'document=d1', name: 'RCI licence' },
    api: DOCUMENTS_API,
  },
  // Admins get the title but not the page (Phase 4: superadmins only).
  { path: '/admin/roles', title: 'Roles & access', shows: 'Superadmins only' },
  {
    path: '/admin/roles',
    role: 'superadmin',
    title: 'Roles & access',
    heading: 'Roles and access',
    table: 'Staff',
    shows: 'Anu Joseph',
    drawer: { query: 'staff=u-anu', name: 'Anu Joseph' },
    api: {
      'GET /superadmin/staff': STAFF,
      'GET /superadmin/roles': {
        roles: [
          { role: 'operations', label: 'Operations', dashboard: '/operations', areas: [{ area: 'sessions', view: true, change: true }] },
          { role: 'admin', label: 'Admin', dashboard: '/admin', allAdminAreas: true },
        ],
        areas: ['sessions', 'users'],
      },
    },
  },

  /* Content */
  {
    path: '/admin/blogs',
    title: 'Blogs',
    heading: 'Blog posts',
    table: 'Blog posts',
    shows: 'Helping your child sleep',
    drawer: { query: 'blog=b1', name: 'Helping your child sleep' },
    api: BLOGS_API,
  },
  // Story 16.3b: the blog editor (one page; /marketing re-exports it).
  { path: '/admin/blogs/new', title: 'Blogs', shows: 'New Post' },
  { path: '/admin/blogs/b1/edit', title: 'Blogs', shows: 'Published', api: BLOG_EDIT_API },
  {
    path: '/admin/careers',
    title: 'Careers',
    heading: 'Job postings',
    table: 'Job postings',
    shows: 'Child psychologist',
    drawer: { query: 'career=ca1', name: 'Child psychologist' },
    api: CAREERS_API,
  },
  // Story 16.3a: the careers editor (one page; /hr re-exports it).
  { path: '/admin/careers/new', title: 'Careers', heading: 'Create New Job' },
  { path: '/admin/careers/ca1/edit', title: 'Careers', heading: 'Edit Job', shows: 'Child psychologist', api: CAREER_EDIT_API },
  {
    path: '/admin/events-cms',
    title: 'Event pages',
    heading: 'Event pages',
    table: 'Event pages',
    shows: 'Parenting workshop',
    drawer: { query: 'eventPage=ep1', name: 'Parenting workshop' },
    api: EVENT_PAGES_API,
  },
  // Story 16.3d: the event page editor (one page each; /marketing re-exports them).
  { path: '/admin/events-cms/create', title: 'Event pages', heading: 'New event page' },
  { path: '/admin/events-cms/ep1/edit', title: 'Event pages', shows: '/event-details/parenting-workshop', api: EVENT_PAGE_EDIT_API },
  // S7.3: kit lists; shapes from koott-b assessmentsController /
  // betterParentingController (select('*'), { assessments | pages, pagination }).
  // Story 9.2: the superadmin's menu links these /admin pages (the old
  // /superadmin copies are 308s), so superadmin opens them here.
  {
    path: '/admin/assessments',
    role: 'superadmin',
    title: 'Assessment pages',
    heading: 'Assessment pages',
    table: 'Assessment pages',
    shows: 'ADHD assessment',
    drawer: { query: 'assessmentPage=a1', name: 'ADHD assessment' },
    api: ASSESSMENT_PAGES_API,
  },
  {
    path: '/admin/better-parenting',
    role: 'superadmin',
    title: 'Better Parenting',
    heading: 'Better Parenting',
    table: 'Better Parenting',
    shows: 'Parenting toddlers',
    drawer: { query: 'parentingPage=bp1', name: 'Parenting toddlers' },
    api: BETTER_PARENTING_API,
  },
  { path: '/admin/assessments', title: 'Assessment pages', heading: 'Assessment pages', table: 'Assessment pages', shows: 'ADHD assessment', api: ASSESSMENT_PAGES_API },
  { path: '/admin/better-parenting', title: 'Better Parenting', heading: 'Better Parenting', table: 'Better Parenting', shows: 'Parenting toddlers', api: BETTER_PARENTING_API },
  // Story 16.3c: the page builders (one page each; /marketing re-exports the assessment one).
  { path: '/admin/better-parenting/create', title: 'Better Parenting', shows: 'Better Parenting - Page Builder' },
  { path: '/admin/better-parenting/edit/bp1', title: 'Better Parenting', shows: 'Parenting toddlers', api: BETTER_PARENTING_EDIT_API },
  { path: '/admin/assessments/create', title: 'Assessment pages', shows: 'New Assessment Page' },
  { path: '/admin/assessments/edit/a1', title: 'Assessment pages', shows: '/assessments/adhd', api: ASSESSMENT_EDIT_API },

  /* Compliance */
  {
    path: '/admin/safety',
    title: 'Safety alerts',
    heading: 'Safety alerts',
    table: 'Safety alerts',
    shows: 'Client mentioned self-harm in session.',
    drawer: { query: 'alert=al1', name: 'Ravi Rao · client C-104' },
    api: {
      'GET /safety/alerts': { alerts: [ALERT], canAct: true, pagination: { page: 1, limit: 50, total: 1 } },
      'GET /safety/lead': { lead: { name: 'Dr. Lead', email: 'lead@e2e.test' } },
    },
  },
  {
    path: '/admin/access-log',
    title: 'Access log',
    heading: 'Access log',
    table: 'Access log',
    shows: 'Anu Joseph',
    drawer: { query: 'entry=e1' },
    api: { 'GET /leads/access-log': { entries: [LOG_ENTRY], pagination: { page: 1, limit: 50, total: 1 } } },
  },

  /* The BoardUI kit (every part, story 9.1's old-green probe walks it) */
  { path: '/admin/kit', title: 'BoardUI kit', heading: 'BoardUI kit' },
  { path: '/admin/kit/table', title: 'Table demo', heading: 'Table demo' },
];

// The superadmin's Finance and Psychologist items open the portals' own pages
// (story 16.1, K1; /superadmin/finance/* and /superadmin/psychologist/* are
// 308s), with the superadmin's menu and its labels as titles.
export const FINANCE_PAGES = [
  {
    path: '/finance',
    title: 'Finance overview',
    heading: 'Finance overview',
    shows: 'Total sessions',
    api: { 'GET /finance/forecast': FORECAST },
  },
  { path: '/finance/targets', title: 'Targets & forecast', shows: 'Sales so far', api: { 'GET /finance/forecast': FORECAST } },
  {
    path: '/finance/sessions',
    title: 'Session revenue',
    heading: 'Session revenue',
    shows: 'Asha Menon',
    api: { 'GET /finance/sessions': { sessions: [SESSION], total: 1 } },
  },
  { path: '/finance/payouts', title: 'Payouts', heading: 'Payouts & Payments', shows: 'Pending payouts' },
  { path: '/finance/doctors', title: 'Therapist earnings', heading: 'Therapist earnings', shows: 'Date range' },
  { path: '/finance/groups', title: 'Group earnings', heading: 'Therapist groups', table: 'Group performance', shows: 'Group A', api: GROUPS_API },
  { path: '/finance/expenses', title: 'Expenses', heading: 'Expense Management', shows: 'Razorpay settlements' },
  { path: '/finance/income', title: 'Income', heading: 'Income', shows: 'No income entries in this period.', api: { 'GET /finance/income': { income: [] } } },
  {
    path: '/finance/profit-loss',
    title: 'Profit & loss',
    shows: 'Revenue from operations',
    api: { 'GET /finance/reports/profit-loss': PROFIT_LOSS, 'GET /finance/expense-groups': { categories: [], groups: [], editable: true } },
  },
  { path: '/finance/balance-sheet', title: 'Balance sheet', shows: 'Balance Sheet as at', api: { 'GET /finance/reports/balance-sheet': BALANCE_SHEET } },
  { path: '/finance/assets', title: 'Fixed assets', heading: 'Fixed Assets', shows: 'Things bought to use for years' },
  { path: '/finance/tds', title: 'TDS', shows: 'TDS deducted', api: { 'GET /finance/tds': TDS } },
].map((p) => ({ role: 'superadmin', ...p }));

export const PSYCHOLOGIST_PAGES = [
  { path: '/psychologist', title: 'Psychologist overview', shows: 'Total sessions', api: { 'GET /psychologists/sessions': { sessions: [MY_SESSION] } } },
  {
    path: '/psychologist/sessions',
    title: 'My sessions',
    heading: 'Sessions',
    shows: 'Asha',
    api: { 'GET /psychologists/sessions': { sessions: [MY_SESSION] }, 'GET /psychologists/private-notes/status': { hasPassword: false } },
  },
  { path: '/psychologist/assessments', title: 'My assessments', heading: 'Assessments', shows: 'No assessment sessions', api: { 'GET /psychologists/sessions': { sessions: [] } } },
  { path: '/psychologist/availability', title: 'Availability', heading: 'Availability', shows: 'Recurring blocks' },
  { path: '/psychologist/messages', title: 'Messages', heading: 'Messages', shows: 'No conversations yet', api: { 'GET /messages/conversations': { conversations: [] } } },
  {
    path: '/psychologist/notifications',
    title: 'Notifications',
    shows: 'Session booked',
    api: {
      'GET /notifications': {
        notifications: [{ id: 'n1', title: 'Session booked', message: 'Asha Menon booked a session.', type: 'info', is_read: false, created_at: CREATED }],
      },
      'GET /notifications/unread-count': { unread_count: 1 },
    },
  },
  { path: '/psychologist/settings', title: 'Settings', heading: 'Calendar & Availability', shows: 'Google Calendar' },
].map((p) => ({ role: 'superadmin', ...p }));

/**
 * The other dashboards (HR, marketing, operations, staff), each page as its own
 * role, in the one shell with that role's menu (story 16.1; /marketing since S7.1).
 */
export const DASHBOARD_PAGES = [
  { path: '/hr', role: 'hr', title: 'People', heading: 'People', table: 'People', shows: 'Anu Joseph', drawer: { query: 'person=user:u-anu', name: 'Anu Joseph' }, api: PEOPLE_API },
  { path: '/hr/teams', role: 'hr', title: 'Teams', heading: 'Teams', table: 'Teams', shows: 'Operations', api: TEAMS_API },
  { path: '/hr/documents', role: 'hr', title: 'Documents', heading: 'Documents', table: 'Documents', shows: 'RCI licence', api: DOCUMENTS_API },
  { path: '/hr/onboarding', role: 'hr', title: 'Onboarding progress', heading: 'Therapist onboarding', table: 'Therapist onboarding', shows: 'Ravi Rao', api: ONBOARDING_API },
  { path: '/hr/therapists', role: 'hr', title: 'Therapists', heading: 'Therapists', table: 'Therapists', shows: 'Ravi Rao', api: THERAPISTS_API },
  { path: '/hr/price-suggestions', role: 'hr', title: 'Price suggestions', heading: 'Price suggestions', table: 'Price suggestions', shows: 'Tara Sample', api: PRICE_SUGGESTIONS_API },
  { path: '/hr/profile-changes', role: 'hr', title: 'Profile changes', heading: 'Profile changes', shows: 'Ravi Rao', api: PROFILE_CHANGES_API },
  { path: '/hr/concerns', role: 'hr', title: 'Concerns', heading: 'Concerns', table: 'Concerns', shows: 'Anxiety disorders', api: CONCERNS_API },
  { path: '/hr/therapist-groups', role: 'hr', title: 'Therapist groups', heading: 'Therapist groups', table: 'Therapists and their groups', shows: 'Ravi Rao', api: GROUPS_API },
  { path: '/hr/calendar', role: 'hr', title: 'Calendar sync', heading: 'Calendar sync', table: 'Calendar sync', shows: 'Ravi Rao', api: PEOPLE_API },
  { path: '/hr/training', role: 'hr', title: 'Training', heading: 'Training', table: 'Training progress', shows: 'Anu Joseph', api: TRAINING_API },
  { path: '/hr/careers', role: 'hr', title: 'Job postings', heading: 'Job postings', table: 'Job postings', shows: 'Child psychologist', api: CAREERS_API },
  { path: '/hr/careers/new', role: 'hr', title: 'Job postings', heading: 'Create New Job' },
  { path: '/hr/careers/ca1/edit', role: 'hr', title: 'Job postings', heading: 'Edit Job', shows: 'Child psychologist', api: CAREER_EDIT_API },
  { path: '/hr/tasks', role: 'hr', title: 'Tasks', heading: 'Tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, api: DAILY.TASKS_API('u-hr') },
  { path: '/hr/applications', role: 'hr', title: 'Applications', heading: 'Job applications', table: 'Job applications', shows: 'Meera Pillai', api: APPLICATIONS_API },
  // /marketing is in the admin shell (S7.1), with the marketing nav.
  { path: '/marketing', role: 'marketing', title: 'Highlights', heading: 'Highlights', shows: 'Key stats', api: MARKETING_API },
  { path: '/marketing/traffic', role: 'marketing', title: 'Traffic', heading: 'Traffic', shows: 'Sessions by device', api: MARKETING_API },
  { path: '/marketing/real-time', role: 'marketing', title: 'Real-time', heading: 'Real-time', table: 'Sessions right now', shows: 'Started booking', api: MARKETING_API },
  { path: '/marketing/live', role: 'marketing', title: 'Live feed', heading: 'Live feed', shows: 'A visitor started a booking.', api: MARKETING_API },
  { path: '/marketing/reports', role: 'marketing', title: 'Reports', heading: 'Reports', shows: 'Booking Funnel', api: MARKETING_API },
  { path: '/marketing/reports/booking-funnel', role: 'marketing', title: 'Reports', heading: 'Booking Funnel', table: 'Booking Funnel', shows: 'Started booking', api: MARKETING_API },
  { path: '/marketing/reports/nope', role: 'marketing', title: 'Reports', heading: 'Report not found', api: MARKETING_API },
  { path: '/marketing/bookings', role: 'marketing', title: 'Bookings & slots', heading: 'Bookings & slots', table: 'Teams', shows: 'Group A', api: MARKETING_API },
  { path: '/marketing/pages', role: 'marketing', title: 'Edit pages', heading: 'Edit pages', table: 'Site pages', shows: 'Home', api: MARKETING_API },
  { path: '/marketing/lead-sources', role: 'marketing', title: 'Lead sources', heading: 'Lead sources', table: 'Leads by source', shows: 'Booking form', api: LEAD_SOURCES_API },
  { path: '/marketing/blogs', role: 'marketing', title: 'Blog', heading: 'Blog posts', table: 'Blog posts', shows: 'Helping your child sleep', api: BLOGS_API },
  { path: '/marketing/blogs/new', role: 'marketing', title: 'Blog', shows: 'New Post' },
  { path: '/marketing/blogs/b1/edit', role: 'marketing', title: 'Blog', shows: 'Published', api: BLOG_EDIT_API },
  { path: '/marketing/events-cms', role: 'marketing', title: 'Event pages', heading: 'Event pages', table: 'Event pages', shows: 'Parenting workshop', api: EVENT_PAGES_API },
  { path: '/marketing/events-cms/create', role: 'marketing', title: 'Event pages', heading: 'New event page' },
  { path: '/marketing/events-cms/ep1/edit', role: 'marketing', title: 'Event pages', shows: '/event-details/parenting-workshop', api: EVENT_PAGE_EDIT_API },
  { path: '/marketing/event-registrations', role: 'marketing', title: 'Event registrations', heading: 'Event registrations', table: 'Event registrations', shows: 'Lakshmi Nair', api: EVENTS_API },
  { path: '/marketing/blog-calendar', role: 'marketing', title: 'Blog calendar', heading: 'Blog calendar', shows: 'Sleep and teens', api: BLOG_CALENDAR_API },
  { path: '/marketing/blog-calendar?view=month', role: 'marketing', title: 'Blog calendar', heading: 'Blog calendar', shows: 'Sleep and teens', api: BLOG_CALENDAR_API },
  { path: '/marketing/event-results', role: 'marketing', title: 'Event results', heading: 'Event results', table: 'Event results', shows: 'Mindful parenting', api: EVENT_RESULTS_API },
  { path: '/marketing/assessments', role: 'marketing', title: 'Assessments', heading: 'Assessment pages', table: 'Assessment pages', shows: 'ADHD assessment', drawer: { query: 'assessmentPage=a1', name: 'ADHD assessment' }, api: ASSESSMENT_PAGES_API },
  { path: '/marketing/assessments/create', role: 'marketing', title: 'Assessments', shows: 'New Assessment Page' },
  { path: '/marketing/assessments/edit/a1', role: 'marketing', title: 'Assessments', shows: '/assessments/adhd', api: ASSESSMENT_EDIT_API },
  { path: '/marketing/tasks', role: 'marketing', title: 'Tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, api: DAILY.TASKS_API('u-mkt') },
  // Admins open /marketing in the same shell, with "Marketing › Highlights".
  { path: '/marketing', role: 'admin', title: 'Highlights', heading: 'Highlights', shows: 'Key stats', api: MARKETING_API },
  { path: '/marketing/traffic', role: 'admin', title: 'Traffic', heading: 'Traffic', shows: 'Sessions by device', api: MARKETING_API },
  { path: '/marketing/reports', role: 'admin', title: 'Reports', heading: 'Reports', shows: 'Booking Funnel', api: MARKETING_API },
  { path: '/marketing/reports/booking-funnel', role: 'admin', title: 'Reports', heading: 'Booking Funnel', table: 'Booking Funnel', shows: 'Started booking', api: MARKETING_API },
  { path: '/marketing/real-time', role: 'admin', title: 'Real-time', heading: 'Real-time', shows: 'Pages they are on', api: MARKETING_API },
  { path: '/marketing/blog-calendar', role: 'admin', title: 'Blog calendar', heading: 'Blog calendar', shows: 'Sleep and teens', api: BLOG_CALENDAR_API },
  { path: '/marketing/event-results', role: 'admin', title: 'Event results', heading: 'Event results', table: 'Event results', shows: 'Mindful parenting', api: EVENT_RESULTS_API },
  { path: '/marketing/bookings', role: 'admin', title: 'Bookings & slots', heading: 'Bookings & slots', table: 'Teams', shows: 'Group A', api: MARKETING_API },
  { path: '/operations/bookings', role: 'operations', title: 'Bookings & sessions', heading: 'Bookings', table: 'Bookings', shows: 'Asha Menon', drawer: { query: 'booking=s1', name: 'Asha Menon' }, api: BOOKINGS_API },
  { path: '/operations/clients', role: 'operations', title: 'Clients', heading: 'Clients', table: 'Clients', shows: 'Asha Menon', drawer: { query: 'client=c1', name: 'Asha Menon' }, api: CLIENTS_API },
  { path: '/operations/leads', role: 'operations', title: 'Leads', heading: 'Leads', shows: 'Nila Varma', api: LEADS_API },
  { path: '/operations/rescheduling', role: 'operations', title: 'Rescheduling', heading: 'Rescheduling requests', table: 'Reschedule requests', shows: 'Asha Menon', api: RESCHEDULE_API },
  { path: '/operations', role: 'operations', title: 'Today', heading: 'Today', shows: 'No sessions today.', api: TASKS_API('u-ops') },
  // Today with its cards filled, and the top bar's refund requests and notifications open.
  {
    path: '/operations?day=filled',
    role: 'operations',
    title: 'Today',
    heading: 'Today',
    shows: 'Asha Menon',
    open: [{ button: /Refund requests/, role: 'dialog' }, { button: /^Notifications/, role: 'dialog', name: 'Notifications' }],
    api: { ...DAILY.TASKS_API('u-ops'), ...DAILY.OPS_TODAY, ...DAILY.REFUNDS },
  },
  { path: '/operations/timeline', role: 'operations', title: 'Client timeline', heading: 'Client timeline' },
  { path: '/operations/timeline?client=c1', role: 'operations', title: 'Client timeline', heading: 'Client timeline', shows: 'Asha Menon', api: DAILY.TIMELINE },
  { path: '/operations/tasks', role: 'operations', title: 'Tasks', heading: 'Tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, open: [{ button: /New task/, role: 'dialog' }, { button: 'Quick add a task', role: 'dialog' }, { button: 'Report a problem', role: 'dialog' }], api: DAILY.TASKS_API('u-ops') },
  // Staff's home is its Tasks page.
  { path: '/staff', role: 'staff', title: 'My tasks', heading: 'Your tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, api: DAILY.TASKS_API('u-staff') },
  { path: '/staff/training', role: 'staff', title: 'Training', heading: 'Training', shows: 'Safeguarding basics', api: TRAINING_API },
  { path: '/staff/documents', role: 'staff', title: 'My documents', heading: 'My documents', table: 'My documents', shows: 'RCI licence', api: DOCUMENTS_API },
];

/**
 * Every /finance page as the finance role, with its own menu's titles (story
 * 16.1). The superadmin opens the same pages in FINANCE_PAGES.
 */
export const FINANCE_ROLE_PAGES = [
  { path: '/finance', title: 'Dashboard', heading: 'Finance overview', shows: 'Total sessions', open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }], api: { 'GET /finance/forecast': FORECAST } },
  { path: '/finance/targets', title: 'Targets & Forecast', shows: 'Sales so far', api: { 'GET /finance/forecast': FORECAST } },
  { path: '/finance/sessions', title: 'Sessions', heading: 'Session revenue', shows: 'Asha Menon', open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }, { button: 'More actions', role: 'menu' }], api: { 'GET /finance/sessions': { sessions: [SESSION], total: 1 } } },
  { path: '/finance/doctors', title: 'Doctors', heading: 'Therapist earnings', shows: 'Date range', open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }] },
  // A therapist's finance page with its rows (story 16.2).
  { path: '/finance/doctors/p1?rows=1', title: 'Doctors', heading: 'Ravi Rao', shows: 'Session breakdown', open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }], api: DAILY.DOCTOR },
  {
    path: '/finance/doctors/p1',
    title: 'Doctors',
    shows: 'Ravi Rao',
    api: {
      'GET /finance/doctors/p1/profile': {
        doctor: { name: 'Ravi Rao', email: THERAPIST.email },
        summary: {
          total_sessions: 0, completed_sessions: 0, upcoming_sessions: 0, cancelled_sessions: 0, gross_revenue: 0,
          doctor_earnings: 0, company_earnings: 0, payout_paid: 0, payout_pending: 0, payout_not_due: 0,
        },
        sessions: [],
      },
    },
  },
  { path: '/finance/groups', title: 'Groups', heading: 'Therapist groups', table: 'Group performance', shows: 'Group A', api: GROUPS_API },
  { path: '/finance/users', title: 'Users', heading: 'Users', shows: 'Asha Menon', open: [{ button: 'More actions', role: 'menu' }, { button: 'Add User', role: 'dialog', name: 'Add User' }], api: DAILY.USERS },
  { path: '/finance/expenses', title: 'Expenses', heading: 'Expense Management', shows: 'Razorpay settlements' },
  {
    path: '/finance/profit-loss',
    title: 'Profit & Loss',
    shows: 'Revenue from operations',
    api: { 'GET /finance/reports/profit-loss': PROFIT_LOSS, 'GET /finance/expense-groups': { categories: [], groups: [], editable: true } },
  },
  { path: '/finance/balance-sheet', title: 'Balance Sheet', shows: 'Balance Sheet as at', api: { 'GET /finance/reports/balance-sheet': BALANCE_SHEET } },
  { path: '/finance/assets', title: 'Fixed Assets', heading: 'Fixed Assets', shows: 'Things bought to use for years' },
  { path: '/finance/tds', title: 'TDS', shows: 'TDS deducted', api: { 'GET /finance/tds': TDS } },
  { path: '/finance/income', title: 'Income', heading: 'Income', shows: 'No income entries in this period.', api: { 'GET /finance/income': { income: [] } } },
  { path: '/finance/payouts', title: 'Payouts', heading: 'Payouts & Payments', shows: 'Pending payouts', open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }] },
  { path: '/finance/receipts', title: 'Receipts', shows: 'Payout Receipt - 2026', api: DAILY.RECEIPTS },
  { path: '/finance/salaries', title: 'Salaries', heading: 'Salaries', shows: 'Anu Joseph', api: DAILY.SALARIES },
  { path: '/finance/tasks', title: 'Tasks', heading: 'Tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, api: DAILY.TASKS_API('u-fin') },
].map((p) => ({ role: 'finance', ...p }));

/**
 * Every /psychologist page as the psychologist role (story 16.1): the five in
 * its menu, and the four it opens by address (titles from the superadmin's
 * items, 9.3), and Blog review (from a task).
 */
export const PSYCHOLOGIST_ROLE_PAGES = [
  { path: '/psychologist', title: 'Dashboard', shows: 'Total sessions', open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }, { button: 'Urgent safety concern', role: 'dialog', name: 'Urgent safety concern' }], api: { 'GET /psychologists/sessions': { sessions: [PSY_SESSION] } } },
  {
    path: '/psychologist/sessions',
    title: 'Sessions',
    heading: 'Sessions',
    shows: 'Asha',
    open: [{ button: / - |All dates|Select date range/, role: 'dialog', name: 'Date range' }],
    api: { 'GET /psychologists/sessions': { sessions: [PSY_SESSION] }, 'GET /psychologists/private-notes/status': { hasPassword: false } },
  },
  { path: '/psychologist/tasks', title: 'Tasks', heading: 'Tasks', shows: 'Call Asha about her package', drawer: { query: 'task=tk1', name: 'Call Asha about her package' }, api: DAILY.TASKS_API('p1') },
  { path: '/psychologist/profile', title: 'My profile', heading: 'My profile', shows: 'Waiting for approval', api: { 'GET /psychologists/profile/own': { profile: { first_name: 'Ravi', last_name: 'Rao', card_intro: 'Hello' }, changes: [PROFILE_CHANGE], tags: {} } } },
  { path: '/psychologist/training', title: 'Training', heading: 'Training', shows: 'Safeguarding basics', api: TRAINING_API },
  { path: '/psychologist/settings', title: 'Settings', heading: 'Calendar & Availability', shows: 'Google Calendar' },
  // Off the psychologist's menu (9.3, OQ-6), open by address: titles from the superadmin's items.
  { path: '/psychologist/assessments', title: 'My assessments', heading: 'Assessments', shows: 'No assessment sessions', api: { 'GET /psychologists/sessions': { sessions: [] } } },
  { path: '/psychologist/availability', title: 'Availability', heading: 'Availability', shows: 'Recurring blocks' },
  { path: '/psychologist/messages', title: 'Messages', heading: 'Messages', shows: 'No conversations yet', api: { 'GET /messages/conversations': { conversations: [] } } },
  {
    path: '/psychologist/notifications',
    title: 'Notifications',
    shows: 'Session booked',
    api: {
      'GET /notifications': {
        notifications: [{ id: 'n1', title: 'Session booked', message: 'Asha Menon booked a session.', type: 'info', is_read: false, created_at: CREATED }],
      },
      'GET /notifications/unread-count': { unread_count: 1 },
    },
  },
  { path: '/psychologist/blog-review', title: 'Blog review' },
  { path: '/psychologist/blog-review?task=tb1', title: 'Blog review', shows: 'Helping your child sleep', api: DAILY.BLOG_REVIEW },
].map((p) => ({ role: 'psychologist', ...p }));
