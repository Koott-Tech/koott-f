/** @jest-environment jsdom */
// lib/api/session is the one module that knows how the session travels (stories
// 1.2, 10.2): koott-b's httpOnly cookie, so the browser keeps the user's profile for
// display only — never a token — and every call sends credentials: 'include'.
import {
  REMEMBER_ME_DURATION_MS, SESSION_COOKIE, clearAuthData, endSession, hasSession, loadAuthData,
  removeLegacyTokens, requestCredentials, storeAuthData, storedUser,
} from '@/lib/api/session';

const user = { id: 7, role: 'client' };

const everything = () => JSON.stringify({ ...localStorage, ...sessionStorage });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

describe('lib/api/session', () => {
  it('"Remember me" keeps the profile in localStorage for 30 days, and no token', () => {
    const now = Date.now();
    storeAuthData({ user, remember: true, token: 'should-not-be-kept' });
    expect(JSON.parse(localStorage.getItem('userData'))).toEqual(user);
    expect(Number(localStorage.getItem('authRememberUntil'))).toBeGreaterThanOrEqual(now + REMEMBER_ME_DURATION_MS);
    expect(sessionStorage.getItem('userData')).toBeNull();
    expect(loadAuthData()).toEqual({ user, remember: true });
    expect(storedUser()).toEqual(user);
    expect(hasSession()).toBe(true);
    expect(everything()).not.toMatch(/should-not-be-kept/);
    for (const key of ['authToken', 'accessToken', 'token']) expect(localStorage.getItem(key)).toBeNull();
  });

  it('without "Remember me" the profile lives in sessionStorage only', () => {
    storeAuthData({ user, remember: false });
    expect(localStorage.getItem('userData')).toBeNull();
    expect(JSON.parse(sessionStorage.getItem('userData'))).toEqual(user);
    expect(loadAuthData()).toEqual({ user, remember: false });
  });

  it('drops an expired "Remember me" profile', () => {
    storeAuthData({ user, remember: true });
    localStorage.setItem('authRememberUntil', String(Date.now() - 1));
    expect(loadAuthData()).toBeNull();
    expect(hasSession()).toBe(false);
    expect(localStorage.getItem('userData')).toBeNull();
  });

  it('removes the keys older builds kept a token under, on load and on every read', () => {
    for (const s of [localStorage, sessionStorage]) {
      s.setItem('authToken', 'old.jwt.value');
      s.setItem('accessToken', 'old.jwt.value');
      s.setItem('token', 'old.jwt.value');
      s.setItem('user', JSON.stringify(user));
    }
    // An old token is not a session: with no profile under the current key, nobody is signed in.
    expect(loadAuthData()).toBeNull();
    expect(everything()).not.toMatch(/old\.jwt\.value/);
    for (const s of [localStorage, sessionStorage]) {
      for (const key of ['authToken', 'accessToken', 'token', 'user']) expect(s.getItem(key)).toBeNull();
    }
  });

  it('removeLegacyTokens leaves the profile alone', () => {
    storeAuthData({ user, remember: true });
    localStorage.setItem('authToken', 'old');
    removeLegacyTokens();
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(storedUser()).toEqual(user);
  });

  it('clearAuthData removes both stores', () => {
    storeAuthData({ user, remember: true });
    sessionStorage.setItem('userData', '{}');
    clearAuthData();
    expect(localStorage.getItem('userData')).toBeNull();
    expect(localStorage.getItem('authRememberUntil')).toBeNull();
    expect(sessionStorage.getItem('userData')).toBeNull();
  });

  it('calls carry the cookie: credentials include in the browser', () => {
    expect(requestCredentials()).toBe('include');
    expect(SESSION_COOKIE).toBe('koott_session');
  });

  it('endSession forgets the session and leaves the message for the login sheet', () => {
    storeAuthData({ user, remember: true });
    // jsdom cannot navigate (it reports "not implemented"); the stored state is what counts.
    jest.spyOn(console, 'error').mockImplementation(() => {});
    endSession('Your session has expired. Please log in again to continue.');
    expect(hasSession()).toBe(false);
    expect(localStorage.getItem('auth_error')).toBe('Your session has expired. Please log in again to continue.');
  });
});
