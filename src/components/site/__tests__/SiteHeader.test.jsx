/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { SiteHeader } from '../SiteHeader';
import { frameSessionOf } from '../useFrameSession';

// Story 2.1, requirements 1 and 2: the header's labels and links, Log in in
// place, ?login=1, hide on scroll, and the signed-in state only after hydration.

const mockPush = jest.fn();
let mockPathname = '/faq';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  usePathname: () => mockPathname,
}));

let mockAuth = null;
jest.mock('../../../contexts/AuthContext', () => ({
  useOptionalAuth: () => mockAuth,
}));

// The login popup itself is the existing AuthModal; here it only has to open in place.
jest.mock('../../features/login/AuthModal', () => function MockAuthModal({ open, onClose }) {
  return open ? <div role="dialog" aria-label="Login popup"><button type="button" onClick={onClose}>Shut</button></div> : null;
});

jest.mock('../../../analytics', () => ({ track: jest.fn() }));

const client = { id: 'c1', role: 'client', profile: { first_name: 'Asha', last_name: 'Menon' }, email: 'asha@example.com' };
const admin = { id: 's1', role: 'admin', name: 'Irene Cherian' };
const authFor = (user, extra = {}) => ({ user, isLoading: false, isConfirming: false, logout: jest.fn().mockResolvedValue(), ...extra });

beforeEach(() => {
  mockAuth = null;
  mockPathname = '/faq';
  mockPush.mockClear();
  window.history.replaceState(null, '', '/faq');
  try { sessionStorage.clear(); } catch (_) { /* jsdom */ }
});

describe('SiteHeader: labels and links', () => {
  test('menu button, logo, the four links and Log in', () => {
    render(<SiteHeader />);
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('button', { name: 'Menu' })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Koott home' })).toHaveAttribute('href', '/');
    const nav = within(header).getByRole('navigation', { name: 'Main' });
    const links = within(nav).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
    expect(links).toEqual([
      ['Find a therapist', '/book-malayali-psychologists'],
      ['How it works', '/#how'],
      ['Blog', '/blog'],
      ['About Koott', '/about-us'],
    ]);
    expect(within(header).getByRole('button', { name: 'Log in' })).toBeInTheDocument();
    expect(header).toHaveAttribute('data-site-header', 'solid');
  });

  test("the current page's link has aria-current=page; How it works never does", () => {
    mockPathname = '/blog/some-post';
    render(<SiteHeader />);
    expect(screen.getByRole('link', { name: 'Blog' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'About Koott' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'How it works' })).not.toHaveAttribute('aria-current');
  });

  test('transparent variant', () => {
    render(<SiteHeader variant="transparent" />);
    expect(screen.getByRole('banner')).toHaveAttribute('data-site-header', 'transparent');
    expect(screen.getByRole('link', { name: 'Koott home' }).querySelectorAll('img')[1]).toHaveAttribute('src', '/design/logo/wordmark-light.svg');
  });
});

describe('SiteHeader: Log in', () => {
  test('opens the login popup in place; the page does not change', async () => {
    mockAuth = authFor(null);
    render(<SiteHeader />);
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('dialog', { name: 'Login popup' })).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/faq');
  });

  test('?login=1&next=… opens the popup, keeps next, and tidies the address', () => {
    mockAuth = authFor(null);
    window.history.replaceState(null, '', '/faq?login=1&next=%2Fadmin%2Ftasks&utm=x#top');
    render(<SiteHeader />);
    expect(screen.getByRole('dialog', { name: 'Login popup' })).toBeInTheDocument();
    expect(sessionStorage.getItem('koott_signin_next')).toBe('/admin/tasks');
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/faq?utm=x#top');
  });

  test('?login=1 waits while koott-b confirms a kept profile', () => {
    mockAuth = authFor(null, { isConfirming: true });
    window.history.replaceState(null, '', '/faq?login=1');
    render(<SiteHeader />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.search).toBe('?login=1');
  });

  test('?login=1 with a preview (the kit) does nothing', () => {
    mockAuth = authFor(null);
    window.history.replaceState(null, '', '/kit?login=1');
    render(<SiteHeader position="static" preview={{ kind: 'signed-out' }} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('SiteHeader: signed in', () => {
  test('a client: the avatar, My sessions, and the account menu', async () => {
    mockAuth = authFor(client);
    render(<SiteHeader />);
    expect(screen.queryByRole('button', { name: 'Log in' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My sessions' })).toHaveAttribute('href', '/profile/sessions');
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['My sessions', 'Account', 'Log out']);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Account' }));
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  test('Log out signs out through the AuthProvider and returns to /', async () => {
    mockAuth = authFor(client);
    render(<SiteHeader />);
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
    expect(mockAuth.logout).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  test('staff: Dashboard (their portal) and Log out', async () => {
    mockAuth = authFor(admin);
    render(<SiteHeader />);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('link', { name: 'My sessions' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Dashboard', 'Log out']);
  });

  test('a signed-in staff member opening ?login=1 goes on to their portal, with no popup', () => {
    mockAuth = authFor(admin);
    window.history.replaceState(null, '', '/?login=1');
    // jsdom cannot navigate: location.replace('/admin') only reports that it would.
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<SiteHeader />);
    errors.mockRestore();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.search).toBe('');
  });

  test('the account slot is the same element either way (it keeps its width)', () => {
    mockAuth = authFor(null);
    const { container, rerender } = render(<SiteHeader />);
    const slot = container.querySelector('[data-account-slot]');
    mockAuth = authFor(client);
    rerender(<SiteHeader />);
    expect(container.querySelector('[data-account-slot]')).toBe(slot);
  });
});

describe('SiteHeader: server HTML is never personal (AD-5)', () => {
  test('signed in, the server HTML is the signed-out header; after hydration the avatar shows', async () => {
    mockAuth = authFor(client);
    const html = renderToString(<SiteHeader />);
    expect(html).toContain('Log in');
    for (const personal of ['Asha', 'Menon', 'AM', 'My sessions', 'Account menu', 'client']) {
      expect(html).not.toContain(personal);
    }
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    let root = null;
    try {
      await act(async () => { root = hydrateRoot(host, <SiteHeader />); });
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
      expect(within(host).getByRole('button', { name: 'Account menu' })).toBeInTheDocument();
      expect(within(host).getByRole('link', { name: 'My sessions' })).toBeInTheDocument();
    } finally {
      errors.mockRestore();
      // Unmount the hydrated header (D8): left mounted, its fixed bar kept
      // listening to scroll and answered the later hide-on-scroll tests.
      if (root) await act(async () => { root.unmount(); });
      host.remove();
    }
  });

  test('frameSessionOf: client, staff, signed out', () => {
    expect(frameSessionOf(null)).toEqual({ kind: 'signed-out' });
    expect(frameSessionOf(client)).toEqual({ kind: 'client', name: 'Asha Menon' });
    expect(frameSessionOf(admin)).toEqual({ kind: 'staff', name: 'Irene Cherian', dashboard: '/admin' });
  });
});

describe('SiteHeader: hides on scroll down, back on scroll up', () => {
  const scrollTo = async (y) => {
    window.scrollY = y;
    await act(async () => {
      window.dispatchEvent(new Event('scroll'));
      await new Promise((r) => requestAnimationFrame(r));
    });
  };

  test('down past the top hides it; up shows it; never while the menu is open', async () => {
    render(<SiteHeader />);
    const header = screen.getByRole('banner');
    await scrollTo(0);
    await scrollTo(400);
    expect(header.className).toMatch(/hidden/);
    // D7a: <html> says so, for the bars pinned under it.
    expect(document.documentElement).toHaveAttribute('data-k-header-hidden');
    await scrollTo(300);
    expect(header.className).not.toMatch(/hidden/);
    expect(document.documentElement).not.toHaveAttribute('data-k-header-hidden');

    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    await scrollTo(800);
    expect(header.className).not.toMatch(/hidden/);
  });

  test('position="static" never hides', async () => {
    render(<SiteHeader position="static" />);
    await scrollTo(0);
    await scrollTo(600);
    expect(screen.getByRole('banner').className).not.toMatch(/hidden/);
  });
});
