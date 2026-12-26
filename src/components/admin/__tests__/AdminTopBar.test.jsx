/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import AdminTopBar, { isSearchShortcut } from '@/components/admin/AdminTopBar';

const user = { email: 'ops@koott.test', role: 'superadmin' };

function renderBar(props = {}) {
  const handlers = {
    onLogout: jest.fn(),
    onOpenSearch: jest.fn(),
    onOpenInbox: jest.fn(),
    onToggleSidebar: jest.fn(),
    onOpenMobileNav: jest.fn(),
  };
  render(<AdminTopBar title="Bookings" group="Clients & sessions" user={user} {...handlers} {...props} />);
  return handlers;
}

describe('AdminTopBar', () => {
  it('shows the group › page breadcrumb and the page heading', () => {
    renderBar();
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByText('Clients & sessions')).toBeInTheDocument();
    expect(within(crumbs).getByText('Bookings')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1, name: 'Bookings' })).toBeInTheDocument();
    expect(screen.queryByText(/Koott Admin Panel/)).not.toBeInTheDocument();
  });

  it('skips the breadcrumb when there is no group', () => {
    renderBar({ group: null });
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument();
  });

  it('opens the account menu with the email and role label, and logs out', () => {
    const { onLogout } = renderBar();
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    const menu = screen.getByRole('dialog', { name: 'Account' });
    expect(within(menu).getByText('ops@koott.test')).toBeInTheDocument();
    expect(within(menu).getByText('Superadmin')).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('button', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('calls onOpenSearch from the search trigger', () => {
    const { onOpenSearch } = renderBar();
    const [wide, small] = screen.getAllByRole('button', { name: 'Search' });
    expect(wide).not.toHaveAttribute('aria-label'); // its name is the word it shows (axe: label-content-name-mismatch)
    expect(small).toHaveAttribute('aria-label', 'Search'); // an icon alone
    fireEvent.click(wide);
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
  });

  it('shows the bell with an unread badge and calls onOpenInbox', () => {
    const { onOpenInbox } = renderBar({ inboxCount: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Inbox, 3 unread' }));
    expect(onOpenInbox).toHaveBeenCalled();
    expect(screen.getByTestId('inbox-badge')).toHaveTextContent('3');
  });

  it('recognises ⌘K and Ctrl+K only', () => {
    expect(isSearchShortcut({ metaKey: true, key: 'k' })).toBe(true);
    expect(isSearchShortcut({ ctrlKey: true, key: 'K' })).toBe(true);
    expect(isSearchShortcut({ key: 'k' })).toBe(false);
    expect(isSearchShortcut({ metaKey: true, shiftKey: true, key: 'k' })).toBe(false);
  });
});
