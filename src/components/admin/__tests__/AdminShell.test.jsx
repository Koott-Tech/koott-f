/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const replace = jest.fn();
const push = jest.fn();
let mockPath = '/admin/bookings';
let mockParams = {};
let mockAuth;

jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ replace, push }),
  useParams: () => mockParams,
}));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../tasks/TaskDock', () => function TaskDock() { return <div data-testid="task-dock" />; });
jest.mock('../../ops/RefundRequestsButton', () => function RefundRequestsButton() { return <button type="button">Refund requests</button>; });
jest.mock('../../safety/SafetyAlertButton', () => function SafetyAlertButton({ compact }) { return <button type="button" data-compact={String(Boolean(compact))}>Urgent safety concern</button>; });
const mockApi = {
  getNavCounts: jest.fn(),
  getInbox: jest.fn(),
  markInboxSeen: jest.fn(),
  searchAdmin: jest.fn(),
};
jest.mock('../../../lib/api/staff', () => ({ get adminApi() { return mockApi; } }));

import AdminShell from '@/components/admin/AdminShell';

const authAs = (role, extra = {}) => ({
  user: role ? { id: 1, email: `${role}@koott.test`, role } : null,
  isLoading: false,
  isAuthenticated: () => Boolean(role),
  logout: jest.fn(),
  ...extra,
});

function SidebarProbe() {
  return <p>probe</p>;
}
// The laptop sidebar's state, read from the top bar's toggle.
const sidebarToggle = () => screen.getByRole('button', { name: /(Collapse|Expand) side menu/ });
const expectSidebar = (state) => expect(sidebarToggle()).toHaveAttribute('aria-expanded', state === 'open' ? 'true' : 'false');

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
  mockParams = {};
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
    // Their Finance items open the portal's own pages (16.1, K1).
    mockPath = '/finance';
    render(<AdminShell area="finance"><p>finance</p></AdminShell>);
    expect(screen.getByRole('group', { name: 'Finance' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Psychologist' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finance overview', current: 'page' })).toHaveAttribute('href', '/finance');
    expect(screen.getByRole('link', { name: 'Psychologist overview' })).toHaveAttribute('href', '/psychologist');
    // Their own menu, not the finance role's.
    expect(screen.queryByRole('link', { name: 'Receipts' })).not.toBeInTheDocument();
  });

  it('keeps the page back and shows a skeleton while auth loads', () => {
    mockAuth = authAs(null, { isLoading: true });
    render(<AdminShell area="admin"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('sends a signed-out visitor to the Log In popup (coming back here) and an admin away from /superadmin', () => {
    mockAuth = authAs(null);
    const { unmount } = render(<AdminShell area="admin"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/?login=1&next=%2Fadmin%2Fbookings');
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

  it('the top bar toggle folds and unfolds the sidebar', () => {
    render(<AdminShell area="admin"><SidebarProbe /></AdminShell>);
    expectSidebar('open');
    fireEvent.click(screen.getByRole('button', { name: 'Collapse side menu' }));
    expectSidebar('folded');
    fireEvent.click(screen.getByRole('button', { name: 'Expand side menu' }));
    expectSidebar('open');
  });

  it('folds the sidebar in a CMS editor and restores it on the way out', () => {
    mockPath = '/admin/blogs';
    const { rerender } = render(<AdminShell area="admin"><SidebarProbe /></AdminShell>);
    expectSidebar('open');
    mockPath = '/admin/blogs/12/edit';
    act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
    expectSidebar('folded');
    mockPath = '/admin/blogs';
    act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
    expectSidebar('open');
  });

  it('folds for every CMS editor route (new, create, edit) and sizes <main> for it', () => {
    mockPath = '/admin/careers';
    const { rerender, container } = render(<AdminShell area="admin"><SidebarProbe /></AdminShell>);
    const main = () => container.querySelector('main');
    expect(main()).not.toHaveAttribute('data-admin-cms-editor');
    ['/admin/blogs/new', '/admin/careers/new', '/admin/careers/7/edit', '/admin/events-cms/create', '/admin/events-cms/7/edit'].forEach((path) => {
      mockPath = '/admin/careers';
      act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
      expectSidebar('open');
      mockPath = path;
      act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
      expectSidebar('folded');
      expect(main()).toHaveAttribute('data-admin-cms-editor');
    });
    mockPath = '/admin/events-cms';
    act(() => rerender(<AdminShell area="admin"><SidebarProbe /></AdminShell>));
    expectSidebar('open');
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

  // Story 16.1, requirement 6: on a portal's catch-all the page still waits for
  // the confirmed role (its 404 comes from NotFoundOnServer, server only).
  it('keeps an unknown address\'s page back until sign-in is confirmed, like any page', () => {
    mockAuth = authAs(null, { isLoading: true });
    mockPath = '/finance/nope';
    mockParams = { unknownAddress: ['nope'] };
    const { unmount } = render(<AdminShell area="finance"><p>not found block</p></AdminShell>);
    expect(screen.queryByText('not found block')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    unmount();
    mockAuth = authAs('finance');
    render(<AdminShell area="finance"><p>not found block</p></AdminShell>);
    expect(screen.getByText('not found block').closest('main')).toHaveAttribute('id', 'admin-main');
    expect(document.documentElement).toHaveClass('no-loader', 'splash-done');
    expect(document.body).toHaveClass('loaded');
  });

  it('does not ask for counts before sign-in is known', () => {
    mockAuth = authAs(null, { isLoading: true });
    render(<AdminShell area="admin"><p>x</p></AdminShell>);
    expect(mockApi.getNavCounts).not.toHaveBeenCalled();
  });
});

describe('AdminShell as marketing (S7.1)', () => {
  beforeEach(() => {
    mockAuth = authAs('marketing');
    mockPath = '/marketing/blogs';
  });

  it('shows the marketing nav, the title and the active item', () => {
    render(<AdminShell area="marketing"><p>blog list</p></AdminShell>);
    expect(screen.getByText('blog list').closest('main')).toHaveClass('board-legacy');
    const side = screen.getByRole('complementary', { name: 'Side menu' });
    for (const name of ['Analytics', 'Content', 'Work']) expect(within(side).getByRole('group', { name })).toBeInTheDocument();
    expect(within(side).queryByRole('group', { name: 'Clients & sessions' })).not.toBeInTheDocument();
    expect(within(side).getByRole('link', { name: 'Blog', current: 'page' })).toHaveAttribute('href', '/marketing/blogs');
    expect(screen.getByRole('heading', { level: 1, name: 'Blog' })).toBeInTheDocument();
    expect(within(side).getByRole('link', { name: 'Koott marketing home' })).toHaveAttribute('href', '/marketing');
    const tabs = screen.getByRole('navigation', { name: 'Tabs' });
    expect(within(tabs).getByRole('link', { name: 'Blog' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).getByRole('link', { name: 'Highlights' })).not.toHaveAttribute('aria-current');
    expect(within(tabs).queryByRole('link', { name: 'Bookings' })).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('makes no admin-only calls: no nav counts, no inbox bell, no server search', async () => {
    jest.useFakeTimers();
    try {
      render(<AdminShell area="marketing"><p>x</p></AdminShell>);
      expect(screen.queryByRole('button', { name: /^Inbox/ })).not.toBeInTheDocument();
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true })); });
      const palette = screen.getByRole('dialog', { name: 'Go to a page' });
      fireEvent.change(within(palette).getByRole('searchbox'), { target: { value: 'blog' } });
      await act(async () => { jest.advanceTimersByTime(5 * 60_000); });
      // "Go to" still lists the marketing pages; no "New booking".
      expect(within(palette).getByRole('menuitem', { name: /Blog calendar/ })).toBeInTheDocument();
      expect(within(palette).queryByRole('menuitem', { name: /New booking/ })).not.toBeInTheDocument();
      act(() => { window.dispatchEvent(new Event('focus')); });
      expect(mockApi.getNavCounts).not.toHaveBeenCalled();
      expect(mockApi.getInbox).not.toHaveBeenCalled();
      expect(mockApi.markInboxSeen).not.toHaveBeenCalled();
      expect(mockApi.searchAdmin).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('lets admins into /marketing with their full nav, the Marketing group and the admin extras', async () => {
    mockAuth = authAs('admin');
    mockPath = '/marketing';
    render(<AdminShell area="marketing"><p>highlights</p></AdminShell>);
    const side = screen.getByRole('complementary', { name: 'Side menu' });
    const group = within(side).getByRole('group', { name: 'Marketing' });
    expect(within(group).getByRole('link', { name: 'Highlights', current: 'page' })).toHaveAttribute('href', '/marketing');
    expect(within(side).getByRole('group', { name: 'Clients & sessions' })).toBeInTheDocument();
    // S7.3: Blog calendar (no /admin version) is in their Marketing group; Blog (they have /admin/blogs) isn't.
    expect(within(group).getByRole('link', { name: 'Blog calendar' })).toHaveAttribute('href', '/marketing/blog-calendar');
    expect(within(side).queryByRole('link', { name: 'Blog' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Inbox, 3 unread' })).toBeInTheDocument();
    expect(mockApi.getNavCounts).toHaveBeenCalledTimes(1);
  });

  it('sends a signed-out visitor to the sign-in popup and other staff to their dashboard', () => {
    mockAuth = authAs(null);
    const { unmount } = render(<AdminShell area="marketing"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/?login=1&next=%2Fmarketing%2Fblogs');
    unmount();

    replace.mockClear();
    mockAuth = authAs('hr');
    render(<AdminShell area="marketing"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/hr');
  });

  it('keeps marketing out of /admin', () => {
    mockPath = '/admin/bookings';
    render(<AdminShell area="admin"><p>secret</p></AdminShell>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/marketing');
  });

  it('folds the sidebar in the marketing blog editor', () => {
    mockPath = '/marketing/blogs/12/edit';
    render(<AdminShell area="marketing"><SidebarProbe /></AdminShell>);
    expectSidebar('folded');
  });
});

// Story 16.1 (PG-07): the five portals that had their own frames now sit in the
// shell, each with its role's menu, tabs and home, and the old layouts' extras.
describe('AdminShell for the other portals (16.1)', () => {
  const PORTALS = [
    { area: 'finance', path: '/finance/receipts', title: 'Receipts', home: 'Koott finance home', tabs: ['Dashboard', 'Tasks'], items: ['Dashboard', 'Receipts', 'Salaries', 'Tasks'] },
    { area: 'hr', path: '/hr/teams', title: 'Teams', group: 'People', home: 'Koott HR home', tabs: ['People', 'Tasks'], items: ['People', 'Teams', 'Calendar sync', 'Job postings'] },
    { area: 'operations', path: '/operations/timeline', title: 'Client timeline', group: 'Clients & sessions', home: 'Koott operations home', tabs: ['Today', 'Tasks'], items: ['Today', 'Leads', 'Client timeline', 'Tasks'] },
    { area: 'staff', path: '/staff/training', title: 'Training', home: 'Koott staff home', tabs: ['My tasks', 'Training'], items: ['My tasks', 'Training', 'My documents'] },
    { area: 'psychologist', path: '/psychologist/sessions', title: 'Sessions', home: 'Koott psychologist home', tabs: ['Dashboard', 'Tasks'], items: ['Dashboard', 'Sessions', 'Tasks', 'Training', 'Settings'] },
  ];

  it.each(PORTALS)('$area: the role\'s menu, title, active item, logo, tabs, the task dock, inside .board-legacy', ({ area, path, title, group, home, tabs, items }) => {
    mockAuth = authAs(area);
    mockPath = path;
    render(<AdminShell area={area}><p>the page</p></AdminShell>);
    expect(screen.getByText('the page').closest('main')).toHaveClass('board-legacy');
    expect(screen.getByText('the page').closest('main')).toHaveAttribute('id', 'admin-main');
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#admin-main');
    const side = within(screen.getByRole('complementary', { name: 'Side menu' }));
    for (const name of items) expect(side.getByRole('link', { name })).toHaveAttribute('href', expect.stringMatching(new RegExp(`^/${area}(/|$)`)));
    expect(side.getByRole('link', { name: title, current: 'page' })).toHaveAttribute('href', path);
    // Never the admin menu.
    expect(side.queryByText('Daily work')).not.toBeInTheDocument();
    expect(side.queryByRole('link', { name: 'Bookings' })).not.toBeInTheDocument();
    expect(side.getByRole('link', { name: home })).toHaveAttribute('href', `/${area}`);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    if (group) expect(screen.getByText(group, { selector: 'li' })).toBeInTheDocument();
    const tabBar = within(screen.getByRole('navigation', { name: 'Tabs' }));
    expect(tabBar.getAllByRole('link').map((a) => a.textContent)).toEqual(tabs);
    expect(tabBar.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(tabBar.getByRole('button', { name: 'More' })).toBeInTheDocument();
    expect(screen.getByTestId('task-dock')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each(PORTALS)('$area: no admin-only call (counts, inbox, search), no bell, no What\'s new; ⌘K lists "Go to" only', async ({ area, path }) => {
    jest.useFakeTimers();
    try {
      mockAuth = authAs(area);
      mockPath = path;
      render(<AdminShell area={area}><p>x</p></AdminShell>);
      expect(screen.queryByRole('button', { name: /^Inbox/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /What.s new/i })).not.toBeInTheDocument();
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true })); });
      const palette = screen.getByRole('dialog', { name: 'Go to a page' });
      fireEvent.change(within(palette).getByRole('searchbox'), { target: { value: 'asha' } });
      await act(async () => { jest.advanceTimersByTime(5 * 60_000); });
      act(() => { window.dispatchEvent(new Event('focus')); });
      expect(mockApi.getNavCounts).not.toHaveBeenCalled();
      expect(mockApi.getInbox).not.toHaveBeenCalled();
      expect(mockApi.markInboxSeen).not.toHaveBeenCalled();
      expect(mockApi.searchAdmin).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('puts the refund requests button in /operations\' top bar and the urgent safety button in /psychologist\'s, nowhere else', () => {
    const bar = () => within(screen.getByRole('banner'));
    for (const { area, path } of PORTALS) {
      mockAuth = authAs(area);
      mockPath = path;
      const { unmount } = render(<AdminShell area={area}><p>x</p></AdminShell>);
      expect([area, bar().queryAllByRole('button', { name: 'Refund requests' }).length]).toEqual([area, area === 'operations' ? 1 : 0]);
      expect([area, bar().queryAllByRole('button', { name: 'Urgent safety concern' }).length]).toEqual([area, area === 'psychologist' ? 1 : 0]);
      unmount();
    }
    expect(screen.queryByRole('button', { name: 'Urgent safety concern' })).not.toBeInTheDocument();
    mockAuth = authAs('psychologist');
    mockPath = '/psychologist';
    render(<AdminShell area="psychologist"><p>x</p></AdminShell>);
    const inBar = within(screen.getByRole('banner')).getByRole('button', { name: 'Urgent safety concern' });
    expect(inBar).toHaveAttribute('data-compact', 'true');
    // From 640px up; below that it sits at the foot of the More drawer (full size).
    expect(inBar.parentElement).toHaveClass('hidden', 'sm:contents');
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Tabs' })).getByRole('button', { name: 'More' }));
    const drawer = within(screen.getByRole('dialog', { name: 'Menu' }));
    const inMenu = drawer.getByRole('button', { name: 'Urgent safety concern' });
    expect(inMenu).toHaveAttribute('data-compact', 'false');
    expect(inMenu.closest('[data-area-menu-foot]')).toHaveClass('sm:hidden');
  });

  it('admins in /operations keep their own menu, the page\'s title, the bell and the portal\'s controls, with no nav-counts poll', async () => {
    jest.useFakeTimers();
    try {
      mockAuth = authAs('admin');
      mockPath = '/operations/timeline';
      render(<AdminShell area="operations"><p>timeline</p></AdminShell>);
      const side = within(screen.getByRole('complementary', { name: 'Side menu' }));
      expect(side.getByRole('group', { name: 'Daily work' })).toBeInTheDocument();
      expect(side.queryByRole('link', { name: 'Client timeline' })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: 'Client timeline' })).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Refund requests' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Inbox' })).toBeInTheDocument();
      await act(async () => { jest.advanceTimersByTime(5 * 60_000); });
      act(() => { window.dispatchEvent(new Event('focus')); });
      // The old frame here made no /api/admin call: neither does the shell (req 3).
      expect(mockApi.getNavCounts).not.toHaveBeenCalled();
      expect(mockApi.getInbox).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it.each(['admin', 'superadmin', 'marketing'])('polls nav counts for admins in /%s, as before 16.1', async (area) => {
    mockAuth = authAs('superadmin');
    mockPath = area === 'marketing' ? '/marketing' : '/admin';
    render(<AdminShell area={area}><p>x</p></AdminShell>);
    expect(await screen.findByRole('button', { name: 'Inbox, 3 unread' })).toBeInTheDocument();
    expect(mockApi.getNavCounts).toHaveBeenCalledTimes(1);
  });

  it.each(['finance', 'hr', 'operations', 'staff'])('makes no nav-counts call for admins and superadmins in /%s', (area) => {
    for (const role of ['admin', 'superadmin']) {
      mockAuth = authAs(role);
      mockPath = `/${area}`;
      const { unmount } = render(<AdminShell area={area}><p>x</p></AdminShell>);
      expect(screen.getByText('x')).toBeInTheDocument();
      unmount();
    }
    mockAuth = authAs('superadmin');
    mockPath = '/psychologist';
    render(<AdminShell area="psychologist"><p>y</p></AdminShell>);
    expect(mockApi.getNavCounts).not.toHaveBeenCalled();
  });

  it('keeps admins out of /psychologist and every other role out of a portal not theirs', () => {
    const cases = [['admin', 'psychologist', '/admin'], ['hr', 'finance', '/hr'], ['finance', 'hr', '/finance'], ['staff', 'operations', '/staff'], ['operations', 'staff', '/operations'], ['psychologist', 'admin', '/psychologist'], ['marketing', 'finance', '/marketing'], ['client', 'staff', '/']];
    for (const [role, area, to] of cases) {
      replace.mockClear();
      mockAuth = authAs(role);
      mockPath = `/${area}`;
      const { unmount } = render(<AdminShell area={area}><p>secret</p></AdminShell>);
      expect([role, area, screen.queryByText('secret')]).toEqual([role, area, null]);
      expect([role, area, replace.mock.calls]).toEqual([role, area, [[to]]]);
      unmount();
    }
  });

  it('sends a signed-out visitor to the Log In popup with the page to come back to', () => {
    for (const { area, path } of PORTALS) {
      replace.mockClear();
      mockAuth = authAs(null);
      mockPath = path;
      const { unmount } = render(<AdminShell area={area}><p>secret</p></AdminShell>);
      expect(screen.queryByText('secret')).not.toBeInTheDocument();
      expect(replace).toHaveBeenCalledWith(`/?login=1&next=${encodeURIComponent(path)}`);
      unmount();
    }
  });
});
