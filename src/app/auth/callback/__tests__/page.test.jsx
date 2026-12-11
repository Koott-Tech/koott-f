/** @jest-environment jsdom */
// Story 10.1 (requirements 1, 2, 5): the Google sign-in callback answers only a
// fresh OAuth result, never hands over the Supabase token, keeps returnUrl on
// Koott, and trades the Supabase token once at koott-b's exchange for a koott-b
// session. Story 10.6 (requirements 2, 4): in popup mode it announces the result
// on the same-origin sign-in channel with the attempt id from its address, never
// through its opener, closes itself, and goes on by itself if still open a second
// later; with no valid attempt id it takes the full-page path. Supabase is mocked:
// no real Supabase or Google call.
import { act, render, screen, waitFor } from '@testing-library/react';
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

// The full-page path's target, seen without navigating jsdom.
jest.mock('../../../../lib/returnUrl', () => {
  const actual = jest.requireActual('../../../../lib/returnUrl');
  return { ...actual, callbackRedirect: jest.fn(actual.callbackRedirect) };
});

import AuthCallback from '@/app/auth/callback/page';
import { callbackRedirect } from '@/lib/returnUrl';
import { GOOGLE_SIGN_IN_CHANNEL, GOOGLE_SIGN_IN_RESULT } from '@/lib/googleSignInChannel';

const ATTEMPT = 'Zq3xV8mN2pL5tR7wY1cB4dF6';

/** jsdom has no BroadcastChannel: an in-memory one records what is posted on each name. */
class FakeChannel {
  static posted = [];
  constructor(name) { this.name = name; }
  postMessage(data) { FakeChannel.posted.push({ name: this.name, data: JSON.parse(JSON.stringify(data)) }); }
  close() {}
}
const channelMessages = () => FakeChannel.posted;

let openerReads;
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
  const q = new URLSearchParams({ mode: 'popup', attempt: ATTEMPT, ...extra });
  for (const [k, v] of Object.entries(extra)) if (v === undefined) q.delete(k);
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
  FakeChannel.posted = [];
  window.BroadcastChannel = FakeChannel;
  // An opener that would take a message: the callback must never look at it.
  openerReads = 0;
  postMessage = jest.fn();
  Object.defineProperty(window, 'opener', { get: () => { openerReads += 1; return { postMessage }; }, configurable: true });
  window.close = jest.fn();
  Object.defineProperty(window, 'closed', { value: false, configurable: true, writable: true });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  // Timers are fake: the popup's one-second fallback and the error page's 2 s go home run only when a test says so.
  jest.useFakeTimers();
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
  delete window.BroadcastChannel;
});

describe('/auth/callback with no fresh OAuth result', () => {
  it.each([
    ['a foreign sourceOrigin and an attempt id', { sourceOrigin: 'https://attacker.example', returnUrl: '/account' }],
    ['no attempt id', { attempt: undefined }],
    ['a bad attempt id', { attempt: 'x' }],
  ])('posts nothing and exchanges nothing with %s, even with a stored Supabase session', async (_name, extra) => {
    openCallback(popupQuery(extra));
    expect(await screen.findByText('No active session found. Please log in again.')).toBeInTheDocument();
    expect(channelMessages()).toEqual([]);
    expect(postMessage).not.toHaveBeenCalled();
    expect(exchangeCalls()).toHaveLength(0);
    expect(mockLogin).not.toHaveBeenCalled();
    expect(window.close).not.toHaveBeenCalled();
    expect(localStorage.getItem('authToken')).toBeNull();
  });

  it('shows the same message in full-page mode', async () => {
    openCallback('returnUrl=%2Faccount');
    expect(await screen.findByText('No active session found. Please log in again.')).toBeInTheDocument();
    expect(exchangeCalls()).toHaveLength(0);
    expect(channelMessages()).toEqual([]);
  });
});

/** The one message the popup announced. */
const announced = () => {
  expect(channelMessages()).toHaveLength(1);
  expect(channelMessages()[0].name).toBe(GOOGLE_SIGN_IN_CHANNEL);
  return channelMessages()[0].data;
};

describe('/auth/callback with a fresh OAuth result (popup)', () => {
  it('announces on the sign-in channel with its attempt id, the user and the checked returnUrl, and no token', async () => {
    openCallback(popupQuery({ sourceOrigin: 'https://attacker.example', returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    const message = announced();
    expect(message).toEqual({ type: GOOGLE_SIGN_IN_RESULT, attempt: ATTEMPT, success: true, payload: { user: KOOTT_USER, returnUrl: '/account?tab=sessions' } });
    const sent = JSON.stringify(message);
    expect(sent).not.toContain(SUPABASE_ACCESS);
    expect(sent).not.toContain(SUPABASE_REFRESH);
    expect(sent).not.toContain(KOOTT_TOKEN);
  });

  it('never reads its opener nor posts to it', async () => {
    openCallback(popupQuery({ returnUrl: '%2F' }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(openerReads).toBe(0);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('with no returnUrl it announces returnUrl null', async () => {
    openCallback(popupQuery(), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(announced().payload.returnUrl).toBeNull();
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

  it('a refused exchange announces a failure with its attempt id and the error, no token, and stores nothing', async () => {
    global.fetch = jest.fn((url, init = {}) => {
      fetchCalls.push({ url: String(url), method: init.method || 'GET' });
      const body = JSON.stringify({ success: false, message: 'Google sign-in failed. Please try again.' });
      return Promise.resolve({ ok: false, status: 401, statusText: 'Unauthorized', headers: { get: () => null }, json: () => Promise.resolve(JSON.parse(body)), text: () => Promise.resolve(body) });
    });
    openCallback(popupQuery({ sourceOrigin: 'https://attacker.example' }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    const message = announced();
    expect(message).toEqual({ type: GOOGLE_SIGN_IN_RESULT, attempt: ATTEMPT, success: false, payload: { error: 'Google sign-in failed. Please try again.' } });
    expect(JSON.stringify(message)).not.toContain(SUPABASE_ACCESS);
    expect(openerReads).toBe(0);
    expect(postMessage).not.toHaveBeenCalled();
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});

describe('/auth/callback popup that cannot close itself (requirement 4)', () => {
  it('a closed popup does nothing more', async () => {
    window.close = jest.fn(() => { window.closed = true; });
    openCallback(popupQuery({ returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    act(() => { jest.advanceTimersByTime(5000); });
    expect(callbackRedirect).not.toHaveBeenCalled();
  });

  it('still open one second later, it goes to the checked return path as the full page does, with no new words', async () => {
    openCallback(popupQuery({ returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    act(() => { jest.advanceTimersByTime(999); });
    expect(callbackRedirect).not.toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(1); });
    expect(callbackRedirect).toHaveBeenCalledTimes(1);
    expect(callbackRedirect.mock.results[0].value).toBe('/account?tab=sessions');
    expect(document.body.textContent).toBe('');
  });

  it('still open one second after a failure, it shows the full page\'s failure screen', async () => {
    global.fetch = jest.fn(() => {
      const body = JSON.stringify({ success: false, message: 'Google sign-in failed. Please try again.' });
      return Promise.resolve({ ok: false, status: 401, statusText: 'Unauthorized', headers: { get: () => null }, json: () => Promise.resolve(JSON.parse(body)), text: () => Promise.resolve(body) });
    });
    openCallback(popupQuery(), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(screen.queryByText('Authentication failed. Please try again.')).toBeNull();
    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText('Authentication failed. Please try again.')).toBeInTheDocument();
  });
});

describe('/auth/callback with no valid attempt id takes the full-page path (requirement 2)', () => {
  it.each([
    ['missing', undefined],
    ['15 characters', 'a'.repeat(15)],
    ['65 characters', 'a'.repeat(65)],
    ['a dot', `${'a'.repeat(20)}.x`],
    ['a slash', `${'a'.repeat(20)}/x`],
  ])('attempt id %s: no message, no close, back to the checked return path', async (_name, attempt) => {
    openCallback(popupQuery({ attempt, returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(callbackRedirect).toHaveBeenCalled());
    expect(exchangeCalls()).toHaveLength(1);
    expect(channelMessages()).toEqual([]);
    expect(window.close).not.toHaveBeenCalled();
    expect(callbackRedirect.mock.results[0].value).toBe('/account?tab=sessions');
  });

  it('a browser with no BroadcastChannel takes the full-page path too', async () => {
    delete window.BroadcastChannel;
    openCallback(popupQuery({ returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(callbackRedirect).toHaveBeenCalled());
    expect(window.close).not.toHaveBeenCalled();
    expect(callbackRedirect.mock.results[0].value).toBe('/account?tab=sessions');
  });

  it('full-page mode refuses a return path off Koott', async () => {
    openCallback(`returnUrl=${encodeURIComponent(encodeURIComponent('//evil.example'))}`, freshHash);
    await waitFor(() => expect(callbackRedirect).toHaveBeenCalled());
    expect(callbackRedirect.mock.results[0].value).toBe('/');
  });
});

describe('/auth/callback returnUrl only accepts Koott paths (popup hand-off)', () => {
  const BAD = ['//evil.example', '/\\evil.example', 'https://evil.example/x', '/\t/evil.example', '/\n/evil.example', 'javascript:alert(1)'];

  it.each(BAD)('announces "/" for %j', async (bad) => {
    openCallback(popupQuery({ returnUrl: encodeURIComponent(bad) }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(announced().payload.returnUrl).toBe('/');
  });

  it('keeps /account?tab=sessions as it is', async () => {
    openCallback(popupQuery({ returnUrl: encodeURIComponent('/account?tab=sessions') }), freshHash);
    await waitFor(() => expect(window.close).toHaveBeenCalled());
    expect(announced().payload.returnUrl).toBe('/account?tab=sessions');
  });
});
