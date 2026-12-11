/** @jest-environment jsdom */
// Story 10.1 (requirements 1, 2, 5): the Google sign-in callback answers only a
// fresh OAuth result, posts only to its own origin, never hands the Supabase
// token to the opener, keeps returnUrl on Koott, and trades the Supabase token
// once at koott-b's exchange for a koott-b session. Supabase is mocked: no real
// Supabase or Google call.
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const SUPABASE_ACCESS = 'sb-access-token-from-google-redirect';
const SUPABASE_REFRESH = 'sb-refresh-token-from-google-redirect';
const KOOTT_TOKEN = 'koott-b-session-token';
const KOOTT_USER = { id: 'u-c1', email: 'asha@e2e.test', role: 'client', profile_picture_url: null, profile: { id: 'c1', first_name: 'Asha' } };
const SUPABASE_SESSION = {
  access_token: SUPABASE_ACCESS,
  refresh_token: SUPABASE_REFRESH,
  user: { id: 'sb-user', email: 'asha@e2e.test', user_metadata: { full_name: 'Asha Menon' } },
};

const mockAuth = {
  getSession: jest.fn(),
  signOut: jest.fn(),
  signInWithOAuth: jest.fn(),
};
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth })) }));

const mockLogin = jest.fn();
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ login: mockLogin }) }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

// eslint-disable-next-line import/first
import AuthCallback from '@/app/auth/callback/page';

let postMessage;
let fetchCalls;
let storedAtSignOut;

function fakeFetch() {
  return jest.fn((url, init = {}) => {
    const u = String(url);
    fetchCalls.push({ url: u, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    let data = {};
    if (u.endsWith('/auth/google-login')) data = { user: KOOTT_USER };
    else if (u.endsWith('/auth/profile')) data = { user: { ...KOOTT_USER } };
    else if (u.endsWith('/clients/profile')) data = { first_name: 'Asha', last_name: 'Menon', phone_number: '+919876543210', child_name: 'Kid', child_age: 7 };
    const body = JSON.stringify({ success: true, data });
    return Promise.resolve({
      ok: true, status: 200, statusText: 'OK',
      headers: { get: () => null },
      json: () => Promise.resolve(JSON.parse(body)),
      text: () => Promise.resolve(body),
    });
  });
}

/** Open the callback at `query` (with the OAuth result in `hash`, if any). */
function openCallback(query, hash = '') {
  window.history.replaceState({}, '', `/auth/callback?${query}${hash}`);
  return render(<AuthCallback />);
}

const freshHash = `#access_token=${SUPABASE_ACCESS}&refresh_token=${SUPABASE_REFRESH}&expires_in=3600&token_type=bearer`;
const popupQuery = (extra = {}) => {
  const q = new URLSearchParams({ mode: 'popup', ...extra });
  return q.toString();
};
const exchangeCalls = () => fetchCalls.filter((c) => c.url.endsWith('/auth/google-login'));

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
});

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  fetchCalls = [];
  storedAtSignOut = null;
  global.fetch = fakeFetch();
  // The browser holds a stored Supabase session either way: a stale one, or the fresh one.
  mockAuth.getSession.mockResolvedValue({ data: { session: SUPABASE_SESSION }, error: null });
  mockAuth.signOut.mockImplementation(async () => {
    storedAtSignOut = JSON.parse(localStorage.getItem('userData') || 'null');
    return { error: null };
  });
  mockLogin.mockReset();
  postMessage = jest.fn();
  Object.defineProperty(window, 'opener', { value: { postMessage }, configurable: true, writable: true });
  window.close = jest.fn();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('/auth/callback with no fresh OAuth result', () => {
  // The page goes home 2 s after its message; a fake clock keeps that inside the test.
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('posts nothing and exchanges nothing for a foreign sourceOrigin, even with a stored Supabase session', async () => {
    openCallback(popupQuery({ sourceOrigin: 'https://attacker.example', returnUrl: '/account' }));
    expect(await screen.findByText('No active session found. Please log in again.')).toBeInTheDocument();
    expect(postMessage).not.toHaveBeenCalled();
    expect(exchangeCalls()).toHaveLength(0);
    expect(mockLogin).not.toHaveBeenCalled();
    expect(localStorage.getItem('authToken')).toBeNull();
  });

  it('shows the same message in full-page mode', async () => {
    openCallback('returnUrl=%2Faccount');
    expect(await screen.findByText('No active session found. Please log in again.')).toBeInTheDocument();
    expect(exchangeCalls()).toHaveLength(0);
  });
});

describe('/auth/callback with a fresh OAuth result (popup)', () => {
  it('posts only to its own origin, whatever sourceOrigin says, with the user and returnUrl and no token', async () => {
    openCallback(popupQuery({ sourceOrigin: 'https://attacker.example', returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(postMessage).toHaveBeenCalledTimes(1);
    const [message, targetOrigin] = postMessage.mock.calls[0];
    expect(targetOrigin).toBe(window.location.origin);
    expect(message).toMatchObject({ type: 'supabase:auth-result', success: true, payload: { user: KOOTT_USER, returnUrl: '/account?tab=sessions' } });
    const sent = JSON.stringify(message);
    expect(sent).not.toContain(SUPABASE_ACCESS);
    expect(sent).not.toContain(SUPABASE_REFRESH);
    expect(sent).not.toContain(KOOTT_TOKEN);
  });

  it('trades the Supabase token once at POST /auth/google-login (koott-b sets the cookie) and stores only the user', async () => {
    openCallback(popupQuery({ returnUrl: '%2F' }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(exchangeCalls()).toEqual([expect.objectContaining({ method: 'POST', body: { idToken: SUPABASE_ACCESS } })]);
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(JSON.parse(localStorage.getItem('userData'))).toEqual(KOOTT_USER);
    // The exchange carries no other credential; the cookie it sets travels with credentials: 'include'.
    const exchange = global.fetch.mock.calls.find(([u]) => String(u).endsWith('/auth/google-login'));
    expect(exchange[1].headers?.Authorization).toBeUndefined();
    expect(exchange[1].credentials).toBe('include');
  });

  it('signs out of Supabase once the koott-b user is stored', async () => {
    openCallback(popupQuery(), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
    expect(storedAtSignOut).toEqual(KOOTT_USER);
  });

  it('never stores the Supabase token as the session', async () => {
    openCallback(popupQuery(), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    for (const store of [localStorage, sessionStorage]) {
      for (let i = 0; i < store.length; i += 1) expect(store.getItem(store.key(i))).not.toContain(SUPABASE_ACCESS);
    }
  });

  it('accepts a fresh ?code result too', async () => {
    openCallback(`${popupQuery()}&code=abc123`);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(exchangeCalls()).toHaveLength(1);
  });

  it('a refused exchange posts a failure to its own origin, with no token, and stores nothing', async () => {
    global.fetch = jest.fn((url, init = {}) => {
      fetchCalls.push({ url: String(url), method: init.method || 'GET' });
      const body = JSON.stringify({ success: false, message: 'Google sign-in failed. Please try again.' });
      return Promise.resolve({ ok: false, status: 401, statusText: 'Unauthorized', headers: { get: () => null }, json: () => Promise.resolve(JSON.parse(body)), text: () => Promise.resolve(body) });
    });
    openCallback(popupQuery({ sourceOrigin: 'https://attacker.example' }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(postMessage).toHaveBeenCalledTimes(1);
    const [message, targetOrigin] = postMessage.mock.calls[0];
    expect(targetOrigin).toBe(window.location.origin);
    expect(message).toMatchObject({ type: 'supabase:auth-result', success: false });
    expect(JSON.stringify(message)).not.toContain(SUPABASE_ACCESS);
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});

describe('/auth/callback returnUrl only accepts Koott paths (popup hand-off)', () => {
  const BAD = ['//evil.example', '/\\evil.example', 'https://evil.example/x', '/\t/evil.example', '/\n/evil.example', 'javascript:alert(1)'];

  it.each(BAD)('hands the opener "/" for %j', async (bad) => {
    openCallback(popupQuery({ returnUrl: encodeURIComponent(bad) }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(postMessage.mock.calls[0][0].payload.returnUrl).toBe('/');
  });

  it('keeps /account?tab=sessions as it is', async () => {
    openCallback(popupQuery({ returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(postMessage.mock.calls[0][0].payload.returnUrl).toBe('/account?tab=sessions');
  });
});
