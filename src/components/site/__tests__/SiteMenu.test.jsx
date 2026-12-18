/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { sheetManager } from '@/components/primitives/Sheet';
import { SiteHeader } from '../SiteHeader';
import { SiteMenu } from '../SiteMenu';

// Story 2.1, requirement 3 (and D1.2, M1–M2 of 18 Dec): SiteMenu's items in order, its groups, the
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
  test('lists the items in order (M1, M2): page links with no arrow, groups with a chevron', async () => {
    const { menu } = await openMenu();
    const nav = within(menu).getByRole('navigation', { name: 'Menu' });
    const rows = within(nav).getAllByRole('listitem').filter((li) => li.parentElement.parentElement === nav);
    expect(rows.map((li) => li.firstElementChild.textContent.trim())).toEqual([
      'Find a therapist', 'Therapy types', 'How it works', 'Pricing', 'Blog', 'About Koott',
    ]);
    const href = (name) => within(nav).getByRole('link', { name }).getAttribute('href');
    expect(href('Find a therapist')).toBe('/book-malayali-psychologists');
    expect(href('How it works')).toBe('/#how');
    expect(href('Pricing')).toBe('/plans-pricing');
    // A page link has no icon; each group's button has exactly one (the chevron).
    for (const name of ['Find a therapist', 'How it works', 'Pricing']) {
      expect(within(nav).getByRole('link', { name }).querySelector('svg')).toBeNull();
    }
    for (const name of ['Therapy types', 'Blog', 'About Koott']) {
      const group = within(nav).getByRole('button', { name });
      expect(group).toHaveAttribute('aria-expanded', 'false'); // every group starts closed
      expect(group.querySelectorAll('svg')).toHaveLength(1);
    }
  });

  test('a group opens and closes; its chevron turns (⌄ closed, ⌃ open)', async () => {
    const { menu } = await openMenu();
    const blog = within(menu).getByRole('button', { name: 'Blog' });
    const chevron = blog.querySelector('svg');
    expect(chevron.getAttribute('class')).not.toMatch(/chevronOpen/);
    await userEvent.click(blog);
    expect(blog).toHaveAttribute('aria-expanded', 'true');
    expect(chevron.getAttribute('class')).toMatch(/chevronOpen/);
    expect(within(menu).getByRole('button', { name: 'About Koott' })).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(blog);
    expect(blog).toHaveAttribute('aria-expanded', 'false');
    expect(chevron.getAttribute('class')).not.toMatch(/chevronOpen/);
  });

  test('About Koott holds About, Events, Careers and Contact', async () => {
    const { menu } = await openMenu();
    await userEvent.click(within(menu).getByRole('button', { name: 'About Koott' }));
    const group = within(menu).getByRole('button', { name: 'About Koott' }).nextElementSibling;
    const links = within(group).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['About', '/about-us'], ['Events', '/event-list'], ['Careers', '/jobs'], ['Contact', '/get-in-touch'],
    ]);
  });

  test('Blog holds Articles and Assessments; Videos waits for its page (sitePages)', async () => {
    const { menu } = await openMenu();
    await userEvent.click(within(menu).getByRole('button', { name: 'Blog' }));
    const group = within(menu).getByRole('button', { name: 'Blog' }).nextElementSibling;
    const links = within(group).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Articles', '/blog'], ['Assessments', '/assessments'],
    ]);
    expect(within(menu).queryByRole('link', { name: 'Videos' })).toBeNull();
  });

  test("Therapy types expands to Menu2's four links", async () => {
    const { menu } = await openMenu();
    const types = within(menu).getByRole('button', { name: 'Therapy types' });
    expect(types).toHaveAttribute('aria-expanded', 'false');
    const couples = within(menu).getByRole('link', { name: 'Couples' });
    expect(couples.closest('[inert]')).not.toBeNull(); // out of reach while closed
    await userEvent.click(types);
    expect(types).toHaveAttribute('aria-expanded', 'true');
    expect(couples.closest('[inert]')).toBeNull();
    expect(within(menu).getByRole('link', { name: 'Individual' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(within(menu).getByRole('link', { name: 'Couples' })).toHaveAttribute('href', '/online-couples-therapy');
    expect(within(menu).getByRole('link', { name: 'Psychiatry' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(within(menu).getByRole('link', { name: 'Sexual wellness' })).toHaveAttribute('href', '/sexual-intimacy-issues');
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
    const pricing = within(again).getByRole('link', { name: 'Pricing' });
    pricing.addEventListener('click', (e) => e.preventDefault()); // jsdom does not navigate
    await userEvent.click(pricing);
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
