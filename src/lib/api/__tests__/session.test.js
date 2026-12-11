/** @jest-environment jsdom */
// lib/api/session is the one module that reads and writes the session token
// (story 1.2): same keys and storage as lib/authStorage had.
import {
  REMEMBER_ME_DURATION_MS, authHeader, clearAuthData, endSession, getRefreshTokenCallback, getStoredToken,
  loadAuthData, readLocalToken, readLocalUserJson, setRefreshTokenCallback, storeAuthData,
} from '@/lib/api/session';

const user = { id: 7, role: 'client' };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('lib/api/session', () => {
  it('"Remember me" keeps the token under every key in localStorage for 30 days', () => {
    const now = Date.now();
    storeAuthData({ token: 't1', user, remember: true });
    for (const k of ['authToken', 'accessToken', 'token']) expect(localStorage.getItem(k)).toBe('t1');
    expect(JSON.parse(localStorage.getItem('userData'))).toEqual(user);
    expect(Number(localStorage.getItem('authRememberUntil'))).toBeGreaterThanOrEqual(now + REMEMBER_ME_DURATION_MS);
    expect(sessionStorage.length).toBe(0);
    expect(loadAuthData()).toEqual({ token: 't1', user, remember: true });
    expect(getStoredToken()).toBe('t1');
  });

  it('without "Remember me" the token lives in sessionStorage only', () => {
    storeAuthData({ token: 't2', user, remember: false });
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(sessionStorage.getItem('authToken')).toBe('t2');
    expect(loadAuthData()).toEqual({ token: 't2', user, remember: false });
  });

  it('drops an expired "Remember me" session', () => {
    storeAuthData({ token: 't3', user, remember: true });
    localStorage.setItem('authRememberUntil', String(Date.now() - 1));
    expect(getStoredToken()).toBeNull();
    expect(localStorage.getItem('authToken')).toBeNull();
  });

  it('reads the legacy keys and gives them an expiry', () => {
    localStorage.setItem('token', 'old');
    localStorage.setItem('user', JSON.stringify(user));
    expect(loadAuthData()).toEqual({ token: 'old', user, remember: true });
    expect(localStorage.getItem('authRememberUntil')).not.toBeNull();
  });

  it('clearAuthData removes both stores', () => {
    storeAuthData({ token: 'a', user, remember: true });
    sessionStorage.setItem('authToken', 'b');
    clearAuthData();
    expect(localStorage.getItem('authToken')).toBeNull();
    expect(sessionStorage.getItem('authToken')).toBeNull();
  });

  it('authHeader is the bearer header, or nothing', () => {
    expect(authHeader()).toEqual({});
    storeAuthData({ token: 'x', user, remember: true });
    expect(authHeader()).toEqual({ Authorization: 'Bearer x' });
  });

  it('readLocalToken / readLocalUserJson read localStorage as the old screens did', () => {
    localStorage.setItem('token', 'legacy');
    localStorage.setItem('user', '{"id":1}');
    expect(readLocalToken('token')).toBe('legacy');
    expect(readLocalToken()).toBe('legacy');
    localStorage.setItem('authToken', 'current');
    expect(readLocalToken()).toBe('current');
    expect(readLocalUserJson()).toBe('{"id":1}');
  });

  it('holds the refresh callback AuthContext registers', () => {
    const fn = async () => 'new';
    setRefreshTokenCallback(fn);
    expect(getRefreshTokenCallback()).toBe(fn);
    setRefreshTokenCallback(null);
    expect(getRefreshTokenCallback()).toBeNull();
  });

  it('endSession forgets the session and leaves the message for the login sheet', () => {
    storeAuthData({ token: 'x', user, remember: true });
    // jsdom cannot navigate (it reports "not implemented"); the stored state is what counts.
    jest.spyOn(console, 'error').mockImplementation(() => {});
    endSession('Your session has expired. Please log in again to continue.');
    expect(getStoredToken()).toBeNull();
    expect(localStorage.getItem('auth_error')).toBe('Your session has expired. Please log in again to continue.');
  });
});
