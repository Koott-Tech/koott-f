/** @jest-environment jsdom */
// Story 10.2 (requirements 6, 7, 11): the session is koott-b's httpOnly cookie.
// useAuth() exposes no token; on load the stored profile is shown and checked with
// GET /auth/profile (a 401 forgets it); the old token keys go on the first load; Log
// out calls POST /auth/logout through lib/api first, then forgets the user and signs
// out of Supabase; nothing logged carries a token.
import { useEffect } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

const mockAuth = { signOut: jest.fn(async () => ({ error: null })) };
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth })) }));
jest.mock('../../analytics', () => ({ identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn() }));
jest.mock('../../lib/observability', () => ({ setUser: jest.fn() }));

const BASE = process.env.NEXT_PUBLIC_API_URL;
const USER = { id: 'u1', role: 'client', email: 'asha@example.test', profile: { first_name: 'Asha' } };
const OLD_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.old-signature-value';

let calls;
let events;
function fetchAnswering(answers) {
  return jest.fn((url, init = {}) => {
    const path = String(url).replace(BASE, '');
    calls.push({ path, method: init.method || 'GET', init });
    events.push(`fetch ${init.method || 'GET'} ${path}`);
    const [status, body] = answers[`${init.method || 'GET'} ${path}`] || [404, { success: false }];
    const text = JSON.stringify(body);
    return Promise.resolve({
      ok: status >= 200 && status < 300, status, statusText: '', headers: { get: () => null },
      json: () => Promise.resolve(JSON.parse(text)), text: () => Promise.resolve(text),
    });
  });
}

const seen = { current: null };
function Probe() {
  const auth = useAuth();
  useEffect(() => { seen.current = auth; });
  return <button type="button" onClick={() => auth.logout()}>{auth.user ? `Signed in as ${auth.user.id}` : 'Signed out'}</button>;
}

const remember = (user = USER) => {
  localStorage.setItem('userData', JSON.stringify(user));
  localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
};

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.clearAllMocks();
  calls = [];
  events = [];
});
afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

describe('AuthContext with the cookie session', () => {
  it('exposes no token, and login keeps only the user', async () => {
    global.fetch = fetchAnswering({});
    render(<AuthProvider><Probe /></AuthProvider>);
    await screen.findByRole('button', { name: 'Signed out' });
    expect(seen.current).not.toHaveProperty('token');
    expect(seen.current).not.toHaveProperty('refreshToken');
    act(() => { seen.current.login(USER, { remember: true, method: 'email' }); });
    expect(await screen.findByRole('button', { name: 'Signed in as u1' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('userData'))).toEqual(USER);
    for (const key of ['authToken', 'accessToken', 'token']) expect(localStorage.getItem(key)).toBeNull();
    // Nobody was signed in on load: no profile call.
    expect(calls).toEqual([]);
  });

  it('on load shows the stored profile and confirms it with GET /auth/profile (cookie, no header)', async () => {
    remember();
    const fresh = { ...USER, profile: { first_name: 'Asha', last_name: 'Menon' } };
    global.fetch = fetchAnswering({ 'GET /auth/profile': [200, { success: true, data: { user: fresh } }] });
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByRole('button', { name: 'Signed in as u1' })).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem('userData'))).toEqual(fresh));
    expect(calls).toHaveLength(1);
    expect(calls[0].init.credentials).toBe('include');
    expect(JSON.stringify(calls[0].init.headers || {})).not.toMatch(/authorization/i);
  });

  it('a 401 from /auth/profile on load signs the browser out quietly (no redirect, no message)', async () => {
    remember();
    global.fetch = fetchAnswering({ 'GET /auth/profile': [401, { success: false, code: 'UNAUTHORIZED', message: 'Session ended' }] });
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    expect(localStorage.getItem('userData')).toBeNull();
    expect(localStorage.getItem('auth_error')).toBeNull();
  });

  it('koott-b unreachable on load: the profile stays (the server decides on the next call)', async () => {
    remember();
    global.fetch = jest.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Signed in as u1' })).toBeInTheDocument();
    expect(localStorage.getItem('userData')).not.toBeNull();
  });

  it('removes the old token keys on the first load; an old token alone signs nobody in', async () => {
    for (const s of [localStorage, sessionStorage]) {
      s.setItem('authToken', OLD_TOKEN);
      s.setItem('accessToken', OLD_TOKEN);
      s.setItem('token', OLD_TOKEN);
    }
    global.fetch = fetchAnswering({});
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    for (const s of [localStorage, sessionStorage]) {
      for (const key of ['authToken', 'accessToken', 'token']) expect(s.getItem(key)).toBeNull();
    }
  });

  it('Log out calls POST /auth/logout first (keepalive, cookie), then forgets the user, then signs out of Supabase', async () => {
    remember();
    global.fetch = fetchAnswering({
      'GET /auth/profile': [200, { success: true, data: { user: USER } }],
      'POST /auth/logout': [200, { success: true, message: 'Logged out successfully', data: null }],
    });
    mockAuth.signOut.mockImplementation(async () => { events.push('supabase signOut'); return { error: null }; });
    render(<AuthProvider><Probe /></AuthProvider>);
    const button = await screen.findByRole('button', { name: 'Signed in as u1' });
    await waitFor(() => expect(calls).toHaveLength(1));
    const original = Storage.prototype.removeItem;
    const clear = jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(function remove(key) {
      if (key === 'userData') events.push('forget user');
      return original.call(this, key);
    });
    await act(async () => { button.click(); });
    await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalled());
    clear.mockRestore();
    expect(await screen.findByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    const logout = calls.find((c) => c.path === '/auth/logout');
    expect(logout).toMatchObject({ method: 'POST' });
    expect(logout.init.credentials).toBe('include');
    expect(logout.init.keepalive).toBe(true);
    expect(JSON.stringify(logout.init.headers || {})).not.toMatch(/authorization/i);
    const order = events.filter((e) => e !== 'fetch GET /auth/profile');
    expect(order.indexOf('fetch POST /auth/logout')).toBe(0);
    expect(order.indexOf('forget user')).toBeGreaterThan(0);
    expect(order.indexOf('supabase signOut')).toBeGreaterThan(order.indexOf('forget user'));
  });

  it('Log out still forgets the user when koott-b cannot be reached', async () => {
    remember();
    global.fetch = jest.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    render(<AuthProvider><Probe /></AuthProvider>);
    const button = await screen.findByRole('button', { name: 'Signed in as u1' });
    await act(async () => { button.click(); });
    expect(await screen.findByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    expect(localStorage.getItem('userData')).toBeNull();
  });
});

// Story 5.10: a password reset ends the sign-ins of its account, perhaps this browser's.
describe('recheckSession', () => {
  const answers = (profile) => { global.fetch = fetchAnswering({ 'GET /auth/profile': profile }); };
  const ok = [200, { success: true, data: { user: USER } }];

  it('forgets a sign-in that has ended, quietly, and keeps one that has not', async () => {
    remember();
    answers(ok);
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(seen.current.isConfirming).toBe(false));
    await act(async () => { await seen.current.recheckSession(); });
    expect(screen.getByRole('button', { name: 'Signed in as u1' })).toBeInTheDocument();
    answers([401, { success: false }]);
    await act(async () => { await seen.current.recheckSession(); });
    expect(screen.getByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    expect(localStorage.getItem('userData')).toBeNull();
    expect(localStorage.getItem('auth_error')).toBeNull();
  });

  it('nobody signed in: no call', async () => {
    answers(ok);
    render(<AuthProvider><Probe /></AuthProvider>);
    await act(async () => { await seen.current.recheckSession(); });
    expect(calls).toEqual([]);
  });

  it('a late answer about the old sign-in does not undo a log out', async () => {
    remember();
    answers(ok);
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(seen.current.isConfirming).toBe(false));
    let answer;
    global.fetch = jest.fn((url) => (String(url).endsWith('/auth/profile') ? new Promise((r) => { answer = r; })
      : Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({}), text: async () => '{}' })));
    let check;
    act(() => { check = seen.current.recheckSession(); });
    await act(async () => { await seen.current.logout(); });
    await act(async () => { answer({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ success: true, data: { user: { ...USER, id: 'u1', role: 'admin' } } }) }); await check; });
    expect(screen.getByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    expect(localStorage.getItem('userData')).toBeNull();
  });

  it('a late 401 about the old sign-in does not undo a new one', async () => {
    remember();
    answers(ok);
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(seen.current.isConfirming).toBe(false));
    let answer;
    global.fetch = jest.fn(() => new Promise((r) => { answer = r; }));
    let check;
    act(() => { check = seen.current.recheckSession(); });
    act(() => { seen.current.login({ ...USER, id: 'u2' }, { remember: true, method: 'email' }); });
    await act(async () => { answer({ ok: false, status: 401, headers: { get: () => null }, json: async () => ({}) }); await check; });
    expect(screen.getByRole('button', { name: 'Signed in as u2' })).toBeInTheDocument();
  });
});
