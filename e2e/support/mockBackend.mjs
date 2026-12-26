// A small in-memory koott-b for the e2e tests: page.route answers every call
// the admin Bookings page makes to the backend address in
// playwright.config.mjs, and records the requests so tests can check them.
// Anything else off localhost is refused, so a test can't reach a real service.

import { CLIENT_USER as CLIENT_ACCOUNT } from './mock/fixtures/client.mjs';
import { isMockApi } from './mock/hosts.mjs';
import { SESSION_COOKIE, cookieDomain, maxAgeFor, sessionToken } from './mock/session.mjs';

export const MOCK_API = 'http://127.0.0.1:5999/api';
/** Where the browser calls the shared mock (mock/api.mjs MOCK_BROWSER_ORIGIN): the session cookie's host. */
const COOKIE_ORIGINS = ['http://localhost:5999', 'http://127.0.0.1:5999'];

export const ADMIN = { id: 'u-admin', email: 'admin@e2e.test', role: 'admin', first_name: 'E2E', last_name: 'Admin' };

/**
 * A signed-in user for each staff role the smoke tests use, and `client`: Asha
 * Menon, the client whose account the fixed-data backend (mock/) serves.
 */
export const USERS = {
  admin: ADMIN,
  superadmin: { id: 'u-super', email: 'super@e2e.test', role: 'superadmin', first_name: 'E2E', last_name: 'Super' },
  operations: { id: 'u-ops', email: 'ops@e2e.test', role: 'operations', first_name: 'E2E', last_name: 'Ops' },
  hr: { id: 'u-hr', email: 'hr@e2e.test', role: 'hr', first_name: 'E2E', last_name: 'HR' },
  marketing: { id: 'u-mkt', email: 'mkt@e2e.test', role: 'marketing', first_name: 'E2E', last_name: 'Marketing' },
  staff: { id: 'u-staff', email: 'staff@e2e.test', role: 'staff', first_name: 'E2E', last_name: 'Staff' },
  finance: { id: 'u-fin', email: 'finance@e2e.test', role: 'finance', first_name: 'E2E', last_name: 'Finance' },
  // The therapist whose sessions fixtures/psychologistSessions.mjs serves (story 11.1).
  psychologist: { id: 'p1', email: 'ravi@e2e.test', role: 'psychologist', first_name: 'Ravi', last_name: 'Rao' },
  client: CLIENT_ACCOUNT,
};


/**
 * Sign in as the mock backend's login answer leaves the browser (story 10.2): the
 * httpOnly `koott_session` cookie (SameSite=Lax, Path=/, host-only on the mock API's
 * host, Max-Age as "Remember me" gives it), and the user's profile in localStorage
 * for display, as AuthContext keeps it. No token is written to storage. `target` is
 * a page or a browser context; `role` picks from USERS (`'client'` for the client
 * pages). This is the one place tests sign in.
 */
export async function signIn(target, role = 'admin') {
  const user = USERS[role];
  const context = typeof target.context === 'function' ? target.context() : target;
  const expires = Math.floor(Date.now() / 1000) + maxAgeFor(user.role);
  const places = cookieDomain() ? [{ domain: `.${cookieDomain()}`, path: '/' }] : COOKIE_ORIGINS.map((url) => ({ url }));
  await context.addCookies(places.map((place) => ({
    name: SESSION_COOKIE, value: sessionToken(user), ...place, httpOnly: true, sameSite: 'Lax', secure: false, expires,
  })));
  await target.addInitScript(
    (u) => {
      localStorage.setItem('userData', JSON.stringify(u));
      localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
    },
    user,
  );
}

export const THERAPIST = { id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@e2e.test', individual_session_price: 1500 };
/** koott-b's sentence for PACKAGE_MAYBE_SPLIT (adminController.bookPackageNextSession). */
export const MAYBE_SPLIT = 'This client has more sessions of a package of this size with this therapist, and nothing says whether they are one package or several. Please check what the client bought. If this session is a package of its own, confirm that and book again. If they belong together, have them joined first.';
export const CLIENT = { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999', user: { email: 'asha@e2e.test' } };
const CLIENT_USER = { id: 'u-c1', role: 'client', email: 'asha@e2e.test', profile: { id: 'c1', first_name: 'Asha', last_name: 'Menon' } };

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function sessionRow({ id, client = CLIENT, date, time = '10:00:00', status = 'booked', created_at, ...more }) {
  return {
    id,
    status,
    client_id: client.id,
    psychologist_id: THERAPIST.id,
    client,
    psychologist: { id: THERAPIST.id, first_name: THERAPIST.first_name, last_name: THERAPIST.last_name },
    scheduled_date: date,
    scheduled_time: time,
    session_type: 'individual',
    price: 1500,
    booked_by: 'staff', // story 5.3: website, staff or record
    created_at: created_at || new Date().toISOString(),
    ...more,
  };
}

/**
 * Install the mock backend on a page. Returns { state, requests, find(method, path) }.
 * state.sessions starts with one other upcoming booking (Kiran Das, s-other).
 */
export async function mockBackend(page, { today = new Date() } = {}) {
  const later = new Date(today);
  later.setDate(later.getDate() + 5);
  const state = {
    sessions: [
      sessionRow({
        id: 's-other',
        client: { id: 'c2', first_name: 'Kiran', last_name: 'Das', phone_number: '+918888888888', user: { email: 'kiran@e2e.test' } },
        date: ymd(later),
        time: '16:00:00',
        created_at: '2026-01-01T10:00:00.000Z',
      }),
    ],
    changes: [], // { id, field, from, to } for revert
    manualKeys: {}, // request_key → the booking it made (POST /admin/bookings/manual)
    failNextManual: false,
  };
  const requests = [];

  // Refuse anything that isn't the app or the mock backend.
  await page.route(
    (url) => !isOwn(url.href),
    (route) => route.abort(),
  );

  await page.route((url) => isMockApi(url.href), async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');
    const method = req.method();
    let body = null;
    try {
      body = req.postDataJSON();
    } catch {
      body = null;
    }
    requests.push({ method, path, query: Object.fromEntries(url.searchParams), body });
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    const ok = (data) => json(200, { success: true, data });
    const find = (id) => state.sessions.find((s) => s.id === id);
    let m;

    if (method === 'OPTIONS') return route.fulfill({ status: 204 });
    if (path.startsWith('/socket.io')) return route.abort();

    if (method === 'GET' && path === '/admin/sessions/all') {
      const list = [...state.sessions].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      return ok({ sessions: list, pagination: { total: list.length, page: 1, limit: 50 } });
    }
    if (method === 'GET' && path === '/admin/psychologists' && url.searchParams.get('limit')) {
      return ok([THERAPIST]);
    }
    if (method === 'GET' && (m = path.match(/^\/admin\/psychologists\/([^/]+)\/availability$/))) {
      const date = url.searchParams.get('startDate');
      return ok({ availability: [{ date, is_available: true, available_slots: ['10:00 AM', '11:00 AM', '3:00 PM'] }] });
    }
    if (method === 'GET' && path === '/admin/users') return ok({ users: [CLIENT_USER] });
    if (method === 'POST' && path === '/admin/upload/image') {
      // koott-b's answer for a private bucket since story 11.2: the /api/files link.
      return json(200, { success: true, url: '/api/files/manual-bookings/0b7e1a00-0005-4c1d-9a00-000000000005.png', bucket: 'manual-bookings', filename: 'receipt.png' });
    }
    if (method === 'POST' && path === '/admin/bookings/manual') {
      // koott-b 6cf7e86 (story 12.1): a repeat of a request_key answers the first
      // booking with duplicate_submission: true and books nothing. `state.failNextManual`
      // makes the next attempt fail first (a failed attempt releases its key).
      const key = body?.request_key;
      if (key && state.manualKeys[key]) {
        return json(201, { success: true, message: 'Manual booking created successfully', data: state.manualKeys[key], duplicate_submission: true });
      }
      if (state.failNextManual) {
        state.failNextManual = false;
        return json(500, { success: false, message: 'Something went wrong. Please try again.' });
      }
      const s = sessionRow({ id: 's-new', date: body.scheduled_date, time: `${body.scheduled_time}:00` });
      state.sessions.push(s);
      if (key) state.manualKeys[key] = { session: s };
      return ok({ session: s });
    }
    // Story 5.3: Add record for a new client, and the next session of a package.
    if (method === 'POST' && path === '/admin/users') {
      if (state.clientInUse) {
        return json(409, { success: false, code: 'CLIENT_EXISTS', message: 'A client with this phone number already exists.', existing_clients: [state.clientInUse] });
      }
      state.newClient = { id: 'c-new', first_name: body.first_name, last_name: body.last_name, phone_number: body.phone_number, user: { email: body.email } };
      return json(201, { success: true, data: { user: { id: 'u-new', email: body.email, role: 'client', profile: state.newClient } } });
    }
    if (method === 'POST' && path === '/admin/bookings/record-only') {
      const s = sessionRow({ id: 's-record', client: state.newClient, date: body.scheduled_date, time: `${body.scheduled_time}:00`, status: body.status, booked_by: 'record' });
      state.sessions.push(s);
      return json(201, { success: true, data: { session: s } });
    }
    if (method === 'GET' && path === '/admin/bookings/packages-with-remaining') return ok({ packages: state.packages ?? [] });
    if (method === 'POST' && path === '/admin/bookings/book-package-next-session') {
      if (state.otherSessions && body.separate_package !== true) {
        return json(409, { success: false, code: 'PACKAGE_MAYBE_SPLIT', message: MAYBE_SPLIT, other_sessions: state.otherSessions });
      }
      return json(201, { success: true, data: { session: { id: 's-next' } } });
    }
    if ((m = path.match(/^\/admin\/sessions\/([^/]+)$/))) {
      const s = find(m[1]);
      if (!s) return json(404, { success: false, message: 'Not found' });
      if (method === 'GET') return ok({ session: s });
      if (method === 'PUT') {
        Object.assign(s, {
          scheduled_date: body.scheduled_date ?? s.scheduled_date,
          scheduled_time: body.scheduled_time ?? s.scheduled_time,
          status: body.status ?? s.status,
          session_type: body.session_type ?? s.session_type,
          session_count: body.session_count ?? s.session_count,
        });
        return ok(s);
      }
    }
    if (method === 'POST' && (m = path.match(/^\/admin\/sessions\/([^/]+)\/complete$/))) {
      const s = find(m[1]);
      state.changes.push({ id: s.id, field: 'status', from: s.status, to: 'completed' });
      s.status = 'completed';
      return ok({ session: s });
    }
    if (method === 'PUT' && (m = path.match(/^\/admin\/sessions\/([^/]+)\/no-show$/))) {
      const s = find(m[1]);
      state.changes.push({ id: s.id, field: 'status', from: s.status, to: 'no_show' });
      s.status = 'no_show';
      s.no_show_by = body?.no_show_by;
      return ok({ session: s });
    }
    if (method === 'POST' && (m = path.match(/^\/admin\/sessions\/([^/]+)\/revert$/))) {
      const s = find(m[1]);
      const last = [...state.changes].reverse().find((c) => c.id === s.id);
      if (!last || last.from !== body.to) return json(409, { success: false, code: 'not_previous_value', message: 'Not the previous value.' });
      const from = s.status;
      s.status = body.to;
      state.changes = state.changes.filter((c) => c !== last);
      return ok({ session: { id: s.id, status: s.status, psychologist_id: s.psychologist_id }, reverted: { field: 'status', from, to: body.to } });
    }
    if (method === 'GET' && path === '/admin/views') return ok({ shared: [], mine: [] });
    if (method === 'GET' && path === '/leads/access-log') return ok({ logs: [] });
    // The shell's own calls (nav counts, inbox, …): empty but successful.
    return ok({});
  });

  return {
    state,
    requests,
    find: (method, pathPattern) => requests.filter((r) => r.method === method && (typeof pathPattern === 'string' ? r.path === pathPattern : pathPattern.test(r.path))),
  };
}

/* ----------------------------------------------------------- smoke tests */

// The app: `next dev` for npm run e2e (:3100), the production build for journeys (:3300), and the
// one that serves two addresses (:3950, story 8.1). The backend, by each of its names: mock/api.mjs.
const APP_ORIGIN = /^https?:\/\/((localhost|127\.0\.0\.1):(3100|3300)|(www\.koott|mykoott)\.localhost:3950)\//;
const isOwn = (url) => APP_ORIGIN.test(url) || isMockApi(url);

/** Answers every page gets unless its fixture says otherwise (the shell's own calls, History, saved views). */
const SHARED_API = {
  'GET /admin/views': { shared: [], mine: [] },
  'GET /leads/access-log': { entries: [], pagination: { page: 1, limit: 50, total: 0 } },
  'GET /finance/settings/couple-rate': { on: true, changed_at: null, changed_by: null, changes: [], old_system_until: null },
};

/**
 * A data-driven mock backend for the smoke tests. `getApi()` returns the
 * current test's answers: { 'GET /path': data | (ctx) => data }, matched on
 * the exact path (no query). data is sent as { success: true, data }; a
 * function may return { status, body } through `ctx.raw(status, body)`.
 * Anything unlisted gets { success: true, data: {} }, which the shell's
 * calls (nav counts, inbox, refunds count) take as "nothing". Every request
 * is recorded in `requests` ({ method, path, query, body? }: body is the
 * JSON a POST/PATCH/PUT sent, when it sent one).
 */
export async function routeApi(target, getApi) {
  const requests = [];
  await target.route((url) => !isOwn(url.href), (route) => route.abort());
  await target.route((url) => isMockApi(url.href), async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204 });
    let body;
    try { body = req.postDataJSON() ?? undefined; } catch { body = undefined; }
    requests.push({ method, path, query: Object.fromEntries(url.searchParams), ...(body !== undefined ? { body } : {}) });
    const api = { ...SHARED_API, ...(getApi() || {}) };
    let answer = api[`${method} ${path}`];
    const raw = (status, body) => ({ __raw: true, status, body });
    if (typeof answer === 'function') answer = answer({ url, path, method, query: url.searchParams, body, raw });
    if (answer && answer.__raw) {
      return route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: answer ?? {} }) });
  });
  return requests;
}

/**
 * Console errors that are not the page's fault, each with its reason. A
 * test fails on any other console error and on every uncaught page error.
 */
export const KNOWN_NOISE = [
  {
    // routeApi aborts every request off localhost (PostHog, Google fonts,
    // analytics…) so a test can't reach a real service; Chrome logs each one.
    reason: 'third-party request aborted by the mock',
    test: (msg) => /Failed to load resource/.test(msg.text()) && !isOwn(msg.location()?.url || ''),
  },
];

/** Collect uncaught errors and unexpected console errors on a page. Returns a live array. */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    if (KNOWN_NOISE.some((n) => n.test(msg))) return;
    errors.push(`console.error: ${msg.text().slice(0, 500)} (${msg.location()?.url || 'no url'})`);
  });
  return errors;
}
