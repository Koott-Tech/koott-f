// A small in-memory koott-b for the e2e tests: page.route answers every call
// the admin Bookings page makes to the backend address in
// playwright.config.mjs, and records the requests so tests can check them.
// Anything else off localhost is refused, so a test can't reach a real service.

export const MOCK_API = 'http://127.0.0.1:5999/api';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** A JWT-shaped token AuthContext accepts (it only reads `exp`). */
export const fakeToken = () => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'u-admin', exp: 4102444800 })}.e2e`;

export const ADMIN = { id: 'u-admin', email: 'admin@e2e.test', role: 'admin', first_name: 'E2E', last_name: 'Admin' };

/** Sign in the way AuthContext restores a remembered session (authStorage keys). */
export async function signIn(page) {
  const token = fakeToken();
  await page.addInitScript(
    ([t, u]) => {
      localStorage.setItem('authToken', t);
      localStorage.setItem('userData', JSON.stringify(u));
      localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
    },
    [token, ADMIN],
  );
}

export const THERAPIST = { id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@e2e.test', individual_session_price: 1500 };
export const CLIENT = { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999', user: { email: 'asha@e2e.test' } };
const CLIENT_USER = { id: 'u-c1', role: 'client', email: 'asha@e2e.test', profile: { id: 'c1', first_name: 'Asha', last_name: 'Menon' } };

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function sessionRow({ id, client = CLIENT, date, time = '10:00:00', status = 'booked', created_at }) {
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
    source: 'admin_manual',
    created_at: created_at || new Date().toISOString(),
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
  };
  const requests = [];

  // Refuse anything that isn't the app or the mock backend.
  await page.route(
    (url) => !/^https?:\/\/(localhost|127\.0\.0\.1):3100\//.test(url.href) && !url.href.startsWith(MOCK_API),
    (route) => route.abort(),
  );

  await page.route(`${MOCK_API}/**`, async (route) => {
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
      return json(200, { success: true, url: 'https://files.e2e.test/receipt.png', filename: 'receipt.png' });
    }
    if (method === 'POST' && path === '/admin/bookings/manual') {
      const s = sessionRow({ id: 's-new', date: body.scheduled_date, time: `${body.scheduled_time}:00` });
      state.sessions.push(s);
      return ok({ session: s });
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
