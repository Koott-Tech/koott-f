/** @jest-environment jsdom */
// Story 10.3, requirement 3: the portal's menu shows the role koott-b returns, even
// when `userData` in storage says admin. AuthContext reports `isConfirming` while a
// kept profile is checked with GET /auth/profile, and the staff shells wait for it.
import { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
// The staff shell every portal uses since story 16.1 (DashboardShell was its old frame).
import AdminShell from '@/components/admin/AdminShell';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: { signOut: jest.fn(async () => ({})) } })) }));
jest.mock('../../analytics', () => ({ identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn() }));
jest.mock('../../lib/observability', () => ({ setUser: jest.fn() }));
jest.mock('../../components/tasks/TaskDock', () => function TaskDock() { return null; });
jest.mock('../../components/ops/RefundRequestsButton', () => function RefundRequestsButton() { return null; });
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => '/operations',
  useParams: () => ({}),
}));

const BASE = process.env.NEXT_PUBLIC_API_URL;
const OPS = { id: 'u-ops', email: 'ops@e2e.test', role: 'operations', name: 'E2E Ops' };
const TAMPERED = { ...OPS, role: 'admin' };

/** GET /auth/profile answers `user` once `release()` is called. */
function slowProfile(user) {
  let release;
  const gate = new Promise((r) => { release = r; });
  global.fetch = jest.fn(async (url) => {
    expect(String(url)).toBe(`${BASE}/auth/profile`);
    await gate;
    const text = JSON.stringify({ success: true, data: { user } });
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => JSON.parse(text), text: async () => text };
  });
  return () => act(async () => { release(); });
}

const keep = (user) => {
  localStorage.setItem('userData', JSON.stringify(user));
  localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
};

const seen = { current: null };
function Probe() {
  const auth = useAuth();
  useEffect(() => { seen.current = auth; });
  return null;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  mockReplace.mockClear();
});
afterEach(() => { delete global.fetch; });

describe('isConfirming', () => {
  it('is true while a kept profile is checked, then false; never true with nothing kept or after a sign-in', async () => {
    keep(OPS);
    const release = slowProfile(OPS);
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(seen.current.isLoading).toBe(false));
    expect(seen.current.isConfirming).toBe(true);
    await release();
    await waitFor(() => expect(seen.current.isConfirming).toBe(false));
  });

  it('is false with no kept profile', async () => {
    global.fetch = jest.fn();
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(seen.current.isLoading).toBe(false));
    expect(seen.current.isConfirming).toBe(false);
    act(() => { seen.current.login(OPS); });
    expect(seen.current.isConfirming).toBe(false);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('a staff shell with userData edited to admin', () => {
  it('shows nothing until koott-b answers, then the role koott-b holds (the Operations menu, no admin menu)', async () => {
    keep(TAMPERED);
    const release = slowProfile(OPS);
    render(<AuthProvider><AdminShell area="operations"><p>page</p></AdminShell></AuthProvider>);
    // While koott-b is asked: no menu, no page, and the stored "admin" shown nowhere.
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(screen.queryByText('page')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Today' })).not.toBeInTheDocument();
    expect(screen.queryByText('Daily work')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin panel')).not.toBeInTheDocument();

    await release();
    expect(await screen.findByText('page')).toBeInTheDocument();
    const menu = within(screen.getByRole('complementary', { name: 'Side menu' }));
    expect(menu.getByRole('link', { name: 'Today' })).toHaveAttribute('href', '/operations');
    expect(menu.getByRole('link', { name: 'Leads' })).toHaveAttribute('href', '/operations/leads');
    expect(menu.queryByText('Daily work')).not.toBeInTheDocument();
    expect(menu.queryByRole('link', { name: 'Home' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(screen.getAllByText('Operations').length).toBeGreaterThan(0);
    expect(screen.queryByText('Admin')).not.toBeInTheDocument();
    expect(screen.queryByText('Admin panel')).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('userData')).role).toBe('operations');
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
