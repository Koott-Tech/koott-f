/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useAdminSidebar } from '@/contexts/AdminSidebarContext';

const replace = jest.fn();
const push = jest.fn();
let mockPath = '/admin/bookings';
let mockAuth;

jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ replace, push }),
}));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../tasks/TaskDock', () => function TaskDock() { return <div data-testid="task-dock" />; });
const mockApi = {
  getNavCounts: jest.fn(),
  getInbox: jest.fn(),
  markInboxSeen: jest.fn(),
  searchAdmin: jest.fn(),
};
jest.mock('../../../lib/backendApi', () => ({ get adminApi() { return mockApi; } }));

import AdminShell from '@/components/admin/AdminShell';

const authAs = (role, extra = {}) => ({
  user: role ? { id: 1, email: `${role}@koott.test`, role } : null,
  isLoading: false,
  isAuthenticated: () => Boolean(role),
  logout: jest.fn(),
  ...extra,
});

function SidebarProbe() {
  const { isSidebarOpen, toggleSidebar } = useAdminSidebar();
  return <button type="button" onClick={toggleSidebar}>probe {isSidebarOpen ? 'open' : 'folded'}</button>;
}

beforeEach(() => {
  mockApi.getNavCounts.mockReset().mockResolvedValue({
    success: true,
    data: { tasksOpen: 4, inboxUnread: 3, rescheduleRequests: 0, leadsToCall: null, sessionsToMark: 2 },
  });
  mockApi.getInbox.mockReset().mockResolvedValue({ success: true, data: { items: [] } });
  mockApi.searchAdmin.mockReset().mockResolvedValue({ success: true, data: {} });
  replace.mockClear();
  push.mockClear();
  mockPath = '/admin/bookings';
  mockAuth = authAs('admin');
});

describe('AdminShell', () => {
  it('shows the phone tab bar; More opens the nav drawer and the top bar has no menu button', async () => {
    render(<AdminShell area="admin"><p>bookings page</p></AdminShell>);
    const tabs = screen.getByRole('navigation', { name: 'Tabs' });
    expect(within(tabs).getByRole('link', { name: /Bookings/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Open menu' })).not.toBeInTheDocument();
    fireEvent.click(within(tabs).getByRole('button', { name: 'More' }));
    expect(await screen.findByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
  });

  it('shows the page inside .board-legacy with the grouped nav and the active item', () => {
    render(<AdminShell area="admin"><p>bookings page</p></AdminShell>);
    const page = screen.getByText('bookings page');
    expect(page.closest('main')).toHaveClass('board-legacy');
    expect(page.closest('.board-root')).not.toBeNull();
    expect(screen.getByRole('group', { name: 'Clients & sessions' })).toBeInTheDocument();
    expect(within(screen.getByRole('complementary', { name: 'Side menu' })).getByRole('link', { name: 'Bookings', current: 'page' })).toHaveAttribute('href', '/admin/bookings');
    expect(screen.getByRole('heading', { name: 'Bookings' })).toBeInTheDocument();
    // Admins do not see the superadmin groups.
    expect(screen.queryByRole('group', { name: 'Finance' })).not.toBeInTheDocument();
    expect(screen.getByTestId('task-dock')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('shows superadmins the Finance and Psychologist groups', () => {
    mockAuth = authAs('superadmin');
    mockPath = '/superadmin/finance';
    render(<AdminShell area="superadmin"><p>finance</p></AdminShell>);
    expect(screen.getByRole('group', { name: 'Finance' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Psychologist' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finance overview', current: 'page' })).toBeInTheDocument();
  });

  it('keeps the page back and shows a skeleton while auth loads', () => {
    mockAuth = authAs(null, { isLoading: true });
    render(<AdminShell area="admin"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('sends a signed-out visitor home and an admin away from /superadmin', () => {
    mockAuth = authAs(null);
    const { unmount } = render(<AdminShell area="admin"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/');
    unmount();

    replace.mockClear();
    mockAuth = authAs('admin');
    mockPath = '/superadmin/finance';
    render(<AdminShell area="superadmin"><p>finance</p></AdminShell>);
    expect(screen.queryByText('finance')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/admin');
  });

  it('logs out and leaves for the home page', () => {
    render(<AdminShell area="admin"><p>x</p></AdminShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(mockAuth.logout).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/');
  });

  it('gives pages the sidebar context, and the top bar toggle folds it', () => {
    render(<AdminShell area="admin"><SidebarProbe /></AdminShell>);
    expect(screen.getByText('probe open')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse side menu' }));
    expect(screen.getByText('probe folded')).toBeInTheDocument();
    fireEvent.click(screen.getByText('probe folded'));
    expect(screen.getByText('probe open')).toBeInTheDocument();
  });

  it('folds the sidebar in a CMS editor and restores it on the way out', () => {
    mockPath = '/admin/blogs';
    const { rerender } = render(<AdminShell area="admin"><SidebarProbe /></AdminShell>);
    expect(screen.getByText('probe open')).toBeInTheDocument();
    mockPath = '/admin/blogs/12/edit';
    act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
    expect(screen.getByText('probe folded')).toBeInTheDocument();
    mockPath = '/admin/blogs';
    act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
    expect(screen.getByText('probe open')).toBeInTheDocument();
  });

  it('folds for every CMS editor route (new, create, edit) and sizes <main> for it', () => {
    mockPath = '/admin/careers';
    const { rerender, container } = render(<AdminShell area="admin"><SidebarProbe /></AdminShell>);
    const main = () => container.querySelector('main');
    expect(main()).not.toHaveAttribute('data-admin-cms-editor');
    ['/admin/blogs/new', '/admin/careers/new', '/admin/careers/7/edit', '/admin/events-cms/create', '/admin/events-cms/7/edit'].forEach((path) => {
      mockPath = '/admin/careers';
      act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
      expect(screen.getByText('probe open')).toBeInTheDocument();
      mockPath = path;
      act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
      expect(screen.getByText('probe folded')).toBeInTheDocument();
      expect(main()).toHaveAttribute('data-admin-cms-editor');
    });
    mockPath = '/admin/events-cms';
    act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
    expect(screen.getByText('probe open')).toBeInTheDocument();
    expect(main()).not.toHaveAttribute('data-admin-cms-editor');
  });

  it('catches ⌘K / Ctrl+K globally and toggles the palette', () => {
    render(<AdminShell area="admin"><p>x</p></AdminShell>);
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true });
    act(() => { window.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
    const palette = screen.getByRole('dialog', { name: 'Search admin' });
    expect(palette.closest('.board-root')).not.toBeNull();
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, cancelable: true })); });
    expect(screen.queryByRole('dialog', { name: 'Search admin' })).not.toBeInTheDocument();
  });

  it('opens the palette from the search button', () => {
    render(<AdminShell area="admin"><p>x</p></AdminShell>);
    fireEvent.click(screen.getAllByRole('button', { name: 'Search' })[0]);
    expect(screen.getByRole('dialog', { name: 'Search admin' })).toBeInTheDocument();
  });

  it('shows the nav counts and the unread inbox count on the bell, and opens the inbox', async () => {
    render(<AdminShell area="admin"><p>x</p></AdminShell>);
    const bell = await screen.findByRole('button', { name: 'Inbox, 3 unread' });
    expect(screen.getByTestId('inbox-badge')).toHaveTextContent('3');
    expect(mockApi.getNavCounts).toHaveBeenCalledTimes(1);
    expect(mockApi.getInbox).not.toHaveBeenCalled();
    fireEvent.click(bell);
    expect(await screen.findByText('You’re all caught up.')).toBeInTheDocument();
    expect(mockApi.getInbox).toHaveBeenCalledTimes(1);
  });

  it('does not ask for counts before sign-in is known', () => {
    mockAuth = authAs(null, { isLoading: true });
    render(<AdminShell area="admin"><p>x</p></AdminShell>);
    expect(mockApi.getNavCounts).not.toHaveBeenCalled();
  });
});
