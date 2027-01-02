/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { sheetManager } from '@/components/primitives/Sheet';
import { NAV_GROUPS } from '../links';
import { SiteHeader } from '../SiteHeader';
import { SiteMenu } from '../SiteMenu';

// Story 2.1, requirement 3: SiteMenu's groups (the navbar's own, 2 January 2027), the
// signed-out and signed-in ends, and the Sheet behaviour (focus trapped, Esc
// and "Close menu" close it, focus returns, a link closes it, no page scroll).

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/faq',
}));
let mockAuth = null;
jest.mock('../../../contexts/AuthContext', () => ({ useOptionalAuth: () => mockAuth }));
jest.mock('../../features/login/AuthModal', () => function MockAuthModal({ open }) {
  return open ? <div role="dialog" aria-label="Login popup" /> : null;
});
const mockTrack = jest.fn();
jest.mock('../../../analytics', () => ({ track: (...a) => mockTrack(...a) }));

afterEach(() => {
  sheetManager.closeAll();
  mockAuth = null;
});

function Opener({ preview, onLogIn }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open it</button>
      <SiteMenu isOpen={open} onOpenChange={setOpen} preview={preview} onLogIn={onLogIn} />
    </>
  );
}

const openMenu = async (props) => {
  render(<Opener {...props} />);
  const opener = screen.getByRole('button', { name: 'Open it' });
  await userEvent.click(opener);
  return { opener, menu: await screen.findByRole('dialog', { name: 'Menu' }) };
};

describe('SiteMenu', () => {
  test('holds the navbar\'s own groups, in order, each closed and with a chevron; Book a session under them', async () => {
    const { menu } = await openMenu();
    const nav = within(menu).getByRole('navigation', { name: 'Menu' });
    const groups = within(nav).getAllByRole('button');
    expect(groups.map((b) => b.textContent.trim())).toEqual(['Experts', 'Services', 'Conditions', 'About us']);
    for (const group of groups) {
      expect(group).toHaveAttribute('aria-expanded', 'false');
      expect(group.querySelectorAll('svg')).toHaveLength(1);
    }
    expect(within(menu).getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });

  test('a group opens and closes; its chevron turns (⌄ closed, ⌃ open)', async () => {
    const { menu } = await openMenu();
    const experts = within(menu).getByRole('button', { name: 'Experts' });
    const chevron = experts.querySelector('svg');
    const first = within(menu).getByRole('link', { name: 'Consultant Psychologist' });
    expect(first.closest('[inert]')).not.toBeNull(); // out of reach while closed
    expect(chevron.getAttribute('class')).not.toMatch(/chevronOpen/);
    await userEvent.click(experts);
    expect(experts).toHaveAttribute('aria-expanded', 'true');
    expect(first.closest('[inert]')).toBeNull();
    expect(chevron.getAttribute('class')).toMatch(/chevronOpen/);
    expect(within(menu).getByRole('button', { name: 'About us' })).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(experts);
    expect(experts).toHaveAttribute('aria-expanded', 'false');
    expect(chevron.getAttribute('class')).not.toMatch(/chevronOpen/);
  });

  test('each group holds the navbar\'s links', async () => {
    const { menu } = await openMenu();
    for (const { label, children } of NAV_GROUPS) {
      const group = within(menu).getByRole('button', { name: label }).nextElementSibling;
      expect([...group.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual(children.map((c) => [c.label, c.href]));
    }
  });

  test('signed out it ends with Log in and Chat with us (WhatsApp from lib/contact, tracked)', async () => {
    const onLogIn = jest.fn();
    const { menu } = await openMenu({ onLogIn });
    const chat = within(menu).getByRole('link', { name: 'Chat with us' });
    expect(chat).toHaveAttribute('href', `https://wa.me/918606040400?text=${encodeURIComponent("Hi Koott, I'd like to know more about your services.")}`);
    await userEvent.click(chat);
    expect(mockTrack).toHaveBeenCalledWith('contact_clicked', { method: 'whatsapp' });
    await userEvent.click(within(menu).getByRole('button', { name: 'Log in' }));
    expect(onLogIn).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument());
  });

  test('without onLogIn, Log in opens the login popup itself', async () => {
    const { menu } = await openMenu();
    await userEvent.click(within(menu).getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('dialog', { name: 'Login popup' })).toBeInTheDocument();
  });

  test('signed in as a client it ends with My sessions, Account and Log out', async () => {
    mockAuth = { user: { id: 'c1', role: 'client', name: 'Asha Menon' }, logout: jest.fn().mockResolvedValue() };
    const { menu } = await openMenu();
    expect(within(menu).queryByRole('button', { name: 'Log in' })).not.toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'My sessions' })).toHaveAttribute('href', '/profile/sessions');
    expect(within(menu).getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/profile');
    await userEvent.click(within(menu).getByRole('button', { name: 'Log out' }));
    expect(mockAuth.logout).toHaveBeenCalled();
  });

  test('staff see Dashboard and Log out', async () => {
    const { menu } = await openMenu({ preview: { kind: 'staff', name: 'Irene', dashboard: '/finance' } });
    expect(within(menu).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/finance');
    expect(within(menu).getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  test('focus is trapped, Esc closes it and focus returns to the opener', async () => {
    const { opener, menu } = await openMenu();
    expect(menu.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 20; i += 1) {
      await userEvent.tab();
      expect(menu.contains(document.activeElement)).toBe(true);
    }
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  test('"Close menu" closes it; following a link closes it', async () => {
    const { menu } = await openMenu();
    await userEvent.click(within(menu).getByRole('button', { name: 'Close menu' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Open it' }));
    const again = await screen.findByRole('dialog', { name: 'Menu' });
    await userEvent.click(within(again).getByRole('button', { name: 'About us' }));
    const careers = within(again).getByRole('link', { name: 'Careers' });
    careers.addEventListener('click', (e) => e.preventDefault()); // jsdom does not navigate
    await userEvent.click(careers);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument());
  });

  test('the page behind does not scroll while it is open', async () => {
    await openMenu();
    expect(document.documentElement.style.overflow).toBe('hidden');
  });

  test("the header's Menu button opens it, and focus goes back to the button", async () => {
    render(<SiteHeader />);
    const button = screen.getByRole('button', { name: 'Menu' });
    await userEvent.click(button);
    const menu = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(menu).getByRole('link', { name: 'Koott home' })).toHaveAttribute('href', '/');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus());
  });
});
