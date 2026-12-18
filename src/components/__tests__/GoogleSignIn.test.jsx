/** @jest-environment jsdom */
// Story 10.1 (requirement 1): the Google button no longer tells the callback
// where to post (no sourceOrigin); the popup's result carries no token, so the
// session comes from lib/api/session. Story 10.6 (requirements 3, 4): the button
// makes a random attempt id, puts it in the callback address with mode=popup and
// listens on the same-origin sign-in channel, acting only on its own attempt; it
// no longer listens to window message events or closes the popup itself. A
// blocked popup (or a browser with no channel) goes to Google in this tab.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import GoogleSignIn from '@/components/features/login/GoogleSignIn';
import { GOOGLE_SIGN_IN_CHANNEL, GOOGLE_SIGN_IN_RESULT } from '@/lib/googleSignInChannel';

const mockAuth = {
  signInWithOAuth: jest.fn(async () => ({ data: { url: 'https://supabase.test/auth/v1/authorize?provider=google' }, error: null })),
};
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth })) }));
const mockLogin = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ login: mockLogin, isRemembered: true }) }));
const mockRefresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mockRefresh, push: jest.fn() }) }));

const USER = { id: 'u-c1', role: 'client', email: 'asha@e2e.test' };

/** jsdom has no BroadcastChannel: an in-memory one (another tab's callback posts on it). */
class FakeChannel {
  static open = new Set();
  static created = [];
  constructor(name) {
    this.name = name;
    this.onmessage = null;
    this.closed = false;
    FakeChannel.open.add(this);
    FakeChannel.created.push(this);
  }
  postMessage() {}
  close() {
    this.closed = true;
    FakeChannel.open.delete(this);
  }
}
/** What the callback in the popup would announce. */
const announce = (data) => act(async () => {
  for (const c of [...FakeChannel.open]) if (c.name === GOOGLE_SIGN_IN_CHANNEL) c.onmessage?.({ data: JSON.parse(JSON.stringify(data)) });
});
const result = (attempt, over = {}) => ({ type: GOOGLE_SIGN_IN_RESULT, attempt, success: true, payload: { user: USER, returnUrl: '/dev/google-sign-in' }, ...over });

let popup;
/** Press the button; returns the callback address it sent to Supabase. */
async function press() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Continue with Google' })[0]);
  await waitFor(() => expect(mockAuth.signInWithOAuth).toHaveBeenCalledTimes(1));
  return new URL(mockAuth.signInWithOAuth.mock.calls[0][0].options.redirectTo);
}

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.clearAllMocks();
  FakeChannel.open.clear();
  FakeChannel.created = [];
  window.BroadcastChannel = FakeChannel;
  window.history.replaceState({}, '', '/dev/google-sign-in');
  popup = { location: {}, focus: jest.fn(), close: jest.fn(), closed: false };
  jest.spyOn(window, 'open').mockReturnValue(popup);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  delete window.BroadcastChannel;
});

const signedInStorage = () => {
  localStorage.setItem('userData', JSON.stringify(USER));
  localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
};

describe('GoogleSignIn', () => {
  it('sends mode=popup, a fresh attempt id and the return path, and no sourceOrigin, to the callback', async () => {
    render(<GoogleSignIn />);
    const redirectTo = await press();
    expect(redirectTo.origin).toBe(window.location.origin);
    expect(redirectTo.pathname).toBe('/auth/callback');
    expect(redirectTo.searchParams.get('mode')).toBe('popup');
    expect(redirectTo.searchParams.get('attempt')).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(redirectTo.searchParams.has('sourceOrigin')).toBe(false);
    expect(redirectTo.searchParams.get('returnUrl')).toBeTruthy();
    await waitFor(() => expect(popup.location.href).toBe('https://supabase.test/auth/v1/authorize?provider=google'));
    expect(FakeChannel.open.size).toBe(1);
    expect([...FakeChannel.open][0].name).toBe(GOOGLE_SIGN_IN_CHANNEL);
  });

  it('each press makes a new attempt id and replaces the old listener', async () => {
    render(<GoogleSignIn />);
    const first = (await press()).searchParams.get('attempt');
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(mockAuth.signInWithOAuth).toHaveBeenCalledTimes(2));
    const second = new URL(mockAuth.signInWithOAuth.mock.calls[1][0].options.redirectTo).searchParams.get('attempt');
    expect(second).not.toBe(first);
    expect(FakeChannel.open.size).toBe(1);
    await announce(result(first));
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('its own success signs in with the user the callback stored (the session is the cookie), not a token from the message', async () => {
    signedInStorage();
    const onSuccess = jest.fn();
    render(<GoogleSignIn onSuccess={onSuccess} />);
    const attempt = (await press()).searchParams.get('attempt');
    await announce(result(attempt, { payload: { user: USER, token: 'forged', returnUrl: '/dev/google-sign-in' } }));
    expect(mockLogin).toHaveBeenCalledTimes(1);
    expect(mockLogin.mock.calls[0][0]).toEqual(USER);
    expect(mockLogin.mock.calls[0][1]).toEqual({ remember: true });
    expect(JSON.stringify(mockLogin.mock.calls)).not.toContain('forged');
    expect(onSuccess).toHaveBeenCalledTimes(1);
    // Back on the page it started from: refreshed in place.
    expect(mockRefresh).toHaveBeenCalled();
    // The opener no longer closes the popup (it closes itself); the listener closed once answered.
    expect(popup.close).not.toHaveBeenCalled();
    expect(FakeChannel.open.size).toBe(0);
    // A second answer for the same attempt changes nothing.
    await announce(result(attempt));
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('its own failure calls onError with the callback\'s words, or the same fallback as before', async () => {
    const onError = jest.fn();
    render(<GoogleSignIn onError={onError} />);
    const attempt = (await press()).searchParams.get('attempt');
    await announce(result(attempt, { success: false, payload: { error: 'Google sign-in failed. Please try again.' } }));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe('Google sign-in failed. Please try again.');
    expect(mockLogin).not.toHaveBeenCalled();
    expect(FakeChannel.open.size).toBe(0);
  });

  it('a failure with no words says "Google Sign-In failed."', async () => {
    const onError = jest.fn();
    render(<GoogleSignIn onError={onError} />);
    const attempt = (await press()).searchParams.get('attempt');
    await announce(result(attempt, { success: false, payload: {} }));
    expect(onError.mock.calls[0][0].message).toBe('Google Sign-In failed.');
  });

  it.each([
    ['another attempt id', (a) => result(`${a.slice(0, -4)}zzzz`)],
    ['no attempt id', () => result(undefined)],
    ['a type it does not know', (a) => result(a, { type: 'supabase:auth-result' })],
  ])('a message with %s changes nothing, and it keeps listening', async (_name, make) => {
    signedInStorage();
    const onSuccess = jest.fn();
    const onError = jest.fn();
    render(<GoogleSignIn onSuccess={onSuccess} onError={onError} />);
    const attempt = (await press()).searchParams.get('attempt');
    await announce(make(attempt));
    expect(mockLogin).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(FakeChannel.open.size).toBe(1);
  });

  it('no longer listens to window message events, from its own origin or any other', async () => {
    signedInStorage();
    render(<GoogleSignIn />);
    const attempt = (await press()).searchParams.get('attempt');
    const data = { type: 'supabase:auth-result', success: true, payload: { user: USER, returnUrl: '/' } };
    await act(async () => {
      for (const origin of [window.location.origin, 'https://supabase.test', 'https://attacker.example']) {
        window.dispatchEvent(new MessageEvent('message', { origin, data }));
        window.dispatchEvent(new MessageEvent('message', { origin, data: result(attempt) }));
      }
    });
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('a page that did not press the button acts on nothing (another tab\'s sign-in)', async () => {
    signedInStorage();
    const pressed = jest.fn();
    const other = jest.fn();
    render(<><GoogleSignIn onSuccess={pressed} /><GoogleSignIn onSuccess={other} /></>);
    const attempt = (await press()).searchParams.get('attempt');
    await announce(result(attempt));
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it('closes the channel on unmount', async () => {
    const { unmount } = render(<GoogleSignIn />);
    await press();
    expect(FakeChannel.open.size).toBe(1);
    unmount();
    expect(FakeChannel.open.size).toBe(0);
  });

  it('a blocked popup goes to Google in this tab, with no mode or attempt (the callback\'s full-page path)', async () => {
    window.open.mockReturnValue(null);
    render(<GoogleSignIn />);
    const redirectTo = await press();
    expect(redirectTo.searchParams.has('mode')).toBe(false);
    expect(redirectTo.searchParams.has('attempt')).toBe(false);
    expect(redirectTo.searchParams.get('returnUrl')).toBeTruthy();
    expect(FakeChannel.created).toHaveLength(0);
  });

  it('a browser with no BroadcastChannel opens no popup and takes the full-page path', async () => {
    delete window.BroadcastChannel;
    render(<GoogleSignIn />);
    const redirectTo = await press();
    expect(window.open).not.toHaveBeenCalled();
    expect(redirectTo.searchParams.has('mode')).toBe(false);
    expect(redirectTo.searchParams.has('attempt')).toBe(false);
  });

  it('if Supabase cannot start, it closes its own blank popup and the listener, and calls onError', async () => {
    mockAuth.signInWithOAuth.mockResolvedValueOnce({ data: null, error: new Error('provider is not enabled') });
    const onError = jest.fn();
    render(<GoogleSignIn onError={onError} />);
    await press();
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(popup.close).toHaveBeenCalledTimes(1);
    expect(FakeChannel.open.size).toBe(0);
  });
});
