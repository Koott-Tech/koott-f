/** @jest-environment jsdom */
// Story 10.1 (requirement 1): the Google button no longer tells the callback
// where to post (no sourceOrigin), and listens only to its own origin; the
// popup's message carries no token, so the session comes from lib/api/session.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import GoogleSignIn from '@/components/GoogleSignIn';

const mockAuth = {
  signInWithOAuth: jest.fn(async () => ({ data: { url: 'https://supabase.test/auth/v1/authorize?provider=google' }, error: null })),
};
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth })) }));
const mockLogin = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ login: mockLogin, isRemembered: true }) }));
const mockRefresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mockRefresh, push: jest.fn() }) }));

const USER = { id: 'u-c1', role: 'client', email: 'asha@e2e.test' };
const message = (origin, data) => new MessageEvent('message', { origin, data });

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.clearAllMocks();
  window.history.replaceState({}, '', '/dev/google-sign-in');
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('GoogleSignIn', () => {
  it('sends no sourceOrigin to the callback', async () => {
    const popup = { location: {}, focus: jest.fn(), close: jest.fn(), closed: false };
    jest.spyOn(window, 'open').mockReturnValue(popup);
    render(<GoogleSignIn />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(mockAuth.signInWithOAuth).toHaveBeenCalledTimes(1));
    const redirectTo = new URL(mockAuth.signInWithOAuth.mock.calls[0][0].options.redirectTo);
    expect(redirectTo.origin).toBe(window.location.origin);
    expect(redirectTo.pathname).toBe('/auth/callback');
    expect(redirectTo.searchParams.get('mode')).toBe('popup');
    expect(redirectTo.searchParams.has('sourceOrigin')).toBe(false);
    expect(redirectTo.searchParams.get('returnUrl')).toBeTruthy();
    await waitFor(() => expect(popup.location.href).toBe('https://supabase.test/auth/v1/authorize?provider=google'));
  });

  it('ignores a result from any other origin, Supabase\'s included', async () => {
    render(<GoogleSignIn />);
    const data = { type: 'supabase:auth-result', success: true, payload: { user: USER, token: 'forged', returnUrl: '/' } };
    await act(async () => {
      window.dispatchEvent(message('https://supabase.test', data));
      window.dispatchEvent(message('https://attacker.example', data));
    });
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('takes the user the callback stored (the session is the cookie), not a token from the message', async () => {
    localStorage.setItem('userData', JSON.stringify(USER));
    localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
    const onSuccess = jest.fn();
    render(<GoogleSignIn onSuccess={onSuccess} />);
    await act(async () => {
      window.dispatchEvent(message(window.location.origin, {
        type: 'supabase:auth-result', success: true, payload: { user: USER, token: 'forged', returnUrl: '/dev/google-sign-in' },
      }));
    });
    expect(mockLogin).toHaveBeenCalledTimes(1);
    expect(mockLogin.mock.calls[0][0]).toEqual(USER);
    expect(mockLogin.mock.calls[0][1]).toEqual({ remember: true });
    expect(JSON.stringify(mockLogin.mock.calls)).not.toContain('forged');
    expect(onSuccess).toHaveBeenCalled();
    // Back on the page it started from: refreshed in place.
    expect(mockRefresh).toHaveBeenCalled();
  });
});
