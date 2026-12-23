/** @jest-environment jsdom */
// Story 10.1 (requirement 5): the session is koott-b's, not a Supabase token.
// Log out also signs out of Supabase, so a Supabase session left in the browser
// can't sign anyone back in; AuthContext no longer refreshes a Supabase token.
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

const mockAuth = {
  getSession: jest.fn(async () => ({ data: { session: null }, error: null })),
  refreshSession: jest.fn(async () => ({ data: { session: null }, error: null })),
  signOut: jest.fn(async () => ({ error: null })),
};
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: mockAuth })) }));
jest.mock('../../analytics', () => ({ identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn() }));
jest.mock('../../lib/observability', () => ({ setUser: jest.fn() }));
const mockClearClientReads = jest.fn();
jest.mock('../../lib/api/useApi', () => ({ clearClientReads: (...a) => mockClearClientReads(...a) }));

function LogOutButton() {
  const { logout, user } = useAuth();
  return <button type="button" onClick={logout}>{user ? 'Log out' : 'Signed out'}</button>;
}

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('AuthContext and Supabase', () => {
  it('log out signs out of Supabase too', async () => {
    localStorage.setItem('authToken', 'koott-token');
    localStorage.setItem('userData', JSON.stringify({ id: 'u1', role: 'client' }));
    localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
    render(<AuthProvider><LogOutButton /></AuthProvider>);
    const button = await screen.findByRole('button', { name: 'Log out' });
    await act(async () => { button.click(); });
    expect(await screen.findByRole('button', { name: 'Signed out' })).toBeInTheDocument();
    await act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('authToken')).toBeNull();
    // Story 5.1: the cached account reads (sessions, packages, receipts) go too.
    expect(mockClearClientReads).toHaveBeenCalledTimes(1);
  });

  it('log out leaves Supabase alone in a direct build, even with its settings there (story 4.1)', async () => {
    process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = 'direct';
    try {
      localStorage.setItem('userData', JSON.stringify({ id: 'u1', role: 'client' }));
      localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
      render(<AuthProvider><LogOutButton /></AuthProvider>);
      const button = await screen.findByRole('button', { name: 'Log out' });
      await act(async () => { button.click(); await new Promise((r) => { setTimeout(r, 0); }); });
      expect(screen.getByRole('button', { name: 'Signed out' })).toBeInTheDocument();
      expect(mockAuth.signOut).not.toHaveBeenCalled();
    } finally {
      delete process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN;
    }
  });

  it('never asks Supabase for or refreshes a session on load', async () => {
    localStorage.setItem('authToken', 'koott-token');
    localStorage.setItem('userData', JSON.stringify({ id: 'u1', role: 'client' }));
    localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
    render(<AuthProvider><LogOutButton /></AuthProvider>);
    await screen.findByRole('button', { name: 'Log out' });
    const { createClient } = jest.requireMock('@supabase/supabase-js');
    expect(createClient).not.toHaveBeenCalled();
    expect(mockAuth.refreshSession).not.toHaveBeenCalled();
    expect(mockAuth.getSession).not.toHaveBeenCalled();
  });
});
