'use client';

/**
 * The staff shell (admin redesign S1.2; story 16.1, PG-07): one frame for every
 * staff portal. /admin, /superadmin and /marketing (S7.1) used it first; since
 * 16.1 /finance, /hr, /operations, /staff and /psychologist do too, each layout
 * passing its area (`<AdminShell area="finance">`).
 *
 * - Sign-in and role check: see shellAccess in src/lib/admin/shell.js, which
 *   reads PORTAL_ROLES (lib/staffRoles), the list src/proxy.js checks on the
 *   server. Pages inside the shell do not need their own.
 * - A grouped left sidebar from navFor(role) (src/lib/admin/nav.js), folding to
 *   an icon rail on laptops. The top bar toggles it; CMS editor routes
 *   (isCmsEditorPath) fold it on the way in and restore it on the way out.
 * - Below 1024px a bottom tab bar (AdminTabBar, S1.7) shows the role's tabs
 *   (mobileTabsFor: admins Home, Bookings, Leads; the other roles their
 *   dashboard home and Tasks page), Search and More; More opens the full nav in
 *   a left drawer.
 * - The top bar is AdminTopBar (S1.3): breadcrumb, ⌘K search, bell, account.
 *   The bell opens AdminInbox (S1.5); search and ⌘K / Ctrl+K open
 *   AdminCommandPalette (S1.6). Its actions hold the task dock for everyone,
 *   What's new for admins, and the portal's own controls: the refund requests
 *   button in /operations and the urgent safety button in /psychologist
 *   (AREA_ACTIONS), for whoever may open that portal, as the old layouts did.
 * - Pages that are not migrated yet render in .board-legacy, which keeps the
 *   site's type for them.
 *
 * Counts come from useNavCounts (S1.4) and reach the nav's NavCountBadge and
 * the bell; pages read them through NavCountsContext (useShellNavCounts).
 * While auth loads the shell shows skeletons, never a spinner (S1.8).
 *
 * Nav counts, the inbox and record search are admin-only endpoints (/api/admin,
 * 100 requests per 15 minutes per person), so for anyone else (marketing,
 * finance, HR, operations, staff, psychologists) the shell makes none of those
 * calls: no counts, no bell, and ⌘K lists only "Go to" pages. The phone tabs
 * and the logo's target follow the role (mobileTabsFor, homeFor).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import TaskDock from '@/components/tasks/TaskDock';
import RefundRequestsButton from '@/components/ops/RefundRequestsButton';
import SafetyAlertButton from '@/components/safety/SafetyAlertButton';
import BoardRoot from '@/components/admin/BoardRoot';
import AdminNav from '@/components/admin/AdminNav';
import AdminTopBar, { isSearchShortcut } from '@/components/admin/AdminTopBar';
import HoverHints from './HoverHints';
import TourProvider from './tour/TourProvider';
import WhatsNewButton from './whatsNew/WhatsNewButton';
import WhatsNewIntro from './whatsNew/WhatsNewIntro';
import AdminInbox from '@/components/admin/AdminInbox';
import AdminCommandPalette from '@/components/admin/AdminCommandPalette';
import AdminTabBar from '@/components/admin/AdminTabBar';
import { NotFoundOnServer, useReleaseInitialLoader } from '@/components/errors/StaffNotFound';
import { Drawer } from '@/components/board/base/drawer/drawer';
import { CloseButton } from '@/components/board/base/buttons/close-button';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { ADMIN, navFor, matchNav, mobileTabsFor, homeFor } from '@/lib/admin/nav';
import { shellAccess, isCmsEditorPath, isUnknownAddress, pageTitleFor } from '@/lib/admin/shell';
import { NavCountsContext, useNavCounts } from '@/lib/admin/useNavCounts';
import { cx } from '@/lib/board/cx';
import { Logo } from '@/components/primitives/Logo';

/** The page area's id: the skip link's target, and where focus goes when a drawer closes with nothing to return to. */
export const MAIN_ID = 'admin-main';
const SIDEBAR_ID = 'admin-sidebar';

/**
 * A portal's own controls in the top bar (story 16.1): what its old layout
 * showed next to the task dock, for whoever may open that portal.
 * - /operations: the refund requests button (it was in DashboardShell's bars);
 * - /psychologist: "Urgent safety concern", straight to the clinical lead
 *   (it was at the foot of the therapist's sidebar). It has words, so below
 *   640px the top bar has no room for it: there it sits at the foot of the
 *   More drawer, as it sat at the foot of the old phone menu (AREA_MENU_FOOT).
 */
const AREA_ACTIONS = {
  operations: () => <RefundRequestsButton />,
  psychologist: () => (
    <span className="hidden sm:contents">
      <SafetyAlertButton compact />
    </span>
  ),
};
const AREA_MENU_FOOT = {
  psychologist: () => (
    <div className="shrink-0 px-3 pb-4 sm:hidden" data-area-menu-foot="">
      <SafetyAlertButton />
    </div>
  ),
};

/**
 * The areas whose shell polls GET /admin/nav-counts for admins (S1.4): the ones
 * that had AdminShell before story 16.1. /api/admin/* allows 100 requests per 15
 * minutes per person, so the portals that joined in 16.1 add no poll.
 */
const COUNTED_AREAS = ['admin', 'superadmin', 'marketing'];

/** The logo link's name, per home (the role's dashboard). */
const HOME_NAMES = {
  '/admin': 'admin',
  '/marketing': 'marketing',
  '/finance': 'finance',
  '/hr': 'HR',
  '/operations': 'operations',
  '/staff': 'staff',
  '/psychologist': 'psychologist',
};

export default function AdminShell({ area = 'admin', children }) {
  const { user, isAuthenticated, isLoading, isConfirming, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '';
  const role = user?.role;

  // Until koott-b has confirmed a kept profile, the shell keeps its skeletons: the menu
  // is built from the role koott-b holds, not one edited into storage (story 10.3).
  const access = shellAccess({ isLoading: isLoading || Boolean(isConfirming), isAuthenticated: isAuthenticated(), role, area, pathname });
  const ready = access.status === 'allow';
  // An address the portal has no page for (its [...unknownAddress] catch-all): the
  // page itself waits for the confirmed role like any other, so the server would
  // never meet its notFound() and would answer 200. NotFoundOnServer calls
  // notFound() here, on the server only, outside /admin's loading.js Suspense:
  // the answer is a 404 and the browser draws the portal's not-found screen in the
  // shell (story 16.1, requirement 6).
  const unknownAddress = isUnknownAddress(useParams());
  useReleaseInitialLoader(unknownAddress);
  useEffect(() => {
    if (access.status === 'redirect') router.replace(access.to);
  }, [access.status, access.to, router]);

  // ----- Sidebar: open (labels) or folded (icon rail), on laptops ----------
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);

  // A CMS editor folds the side menu away when it opens and puts it back on the
  // way out. The toggle in the top bar still works inside an editor, and a
  // choice made there is left alone until the next editor is opened. This is
  // adjusted while rendering (not in an effect), only on entering or leaving.
  const isCmsEditor = isCmsEditorPath(pathname);
  const [wasCmsEditor, setWasCmsEditor] = useState(false);
  const [sidebarBeforeEditor, setSidebarBeforeEditor] = useState(null);
  if (isCmsEditor !== wasCmsEditor) {
    setWasCmsEditor(isCmsEditor);
    if (isCmsEditor) {
      if (sidebarBeforeEditor === null) setSidebarBeforeEditor(isSidebarOpen);
      setIsSidebarOpen(false);
    } else if (sidebarBeforeEditor !== null) {
      setIsSidebarOpen(sidebarBeforeEditor);
      setSidebarBeforeEditor(null);
    }
  }

  const toggleSidebar = useCallback(() => setIsSidebarOpen((open) => !open), []);

  // ----- Nav --------------------------------------------------------------
  // Admins get the admin-only extras: nav counts, the inbox, record search.
  const isAdmin = ADMIN.includes(role);
  const home = homeFor(role);
  const groups = useMemo(() => (ready ? navFor(role) : []), [ready, role]);
  const activeHref = ready ? matchNav(pathname, role)?.item.href ?? null : null;
  const { title, group } = ready ? pageTitleFor(pathname, role) : { title: '', group: null };
  // Only once the shell may show (koott-b has confirmed the role): never for a role
  // read from storage alone (story 10.3). And only in the areas whose shell polled
  // them before story 16.1 (COUNTED_AREAS): an admin who opens /hr or /operations
  // makes no /api/admin call the old frame there did not make (the bell, search
  // and What's new stay; they ask only when used).
  const { counts, refresh: refreshCounts } = useNavCounts(ready && COUNTED_AREAS.includes(area) ? role : null);
  // Pages read the same counts (Home's queue) instead of asking again.
  const countsValue = useMemo(() => ({ counts, refresh: refreshCounts }), [counts, refreshCounts]);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  // ----- Search (S1.6) and inbox (S1.5) ------------------------------------
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isInboxOpen, setInboxOpen] = useState(false);
  const inboxRef = useRef(null);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const openInbox = useCallback(() => setInboxOpen(true), []);
  const inboxCount = Number(counts?.inboxUnread) || 0;

  // ⌘K / Ctrl+K opens and closes search from anywhere in the shell.
  useEffect(() => {
    if (!ready) return undefined;
    const onKeyDown = (event) => {
      if (!isSearchShortcut(event)) return;
      event.preventDefault();
      setSearchOpen((open) => !open);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ready]);

  const nav = ready
    ? (collapsed, onNavigate) => (
      <AdminNav groups={groups} activeHref={activeHref} counts={counts} collapsed={collapsed} onNavigate={onNavigate} />
    )
    : (collapsed) => <NavSkeleton collapsed={collapsed} />;

  return (
    <NavCountsContext.Provider value={countsValue}>
      <BoardRoot className="min-h-screen bg-background-primary-default text-text-primary">
        {unknownAddress ? <NotFoundOnServer /> : null}
        <TourProvider>
        <SkipLink />
        <HoverHints />
        {/* Laptop sidebar */}
        <aside
          id={SIDEBAR_ID}
          data-tour="sidebar"
          aria-label="Side menu"
          className={cx(
            'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border-button-default bg-background-secondary-default lg:flex',
            'transition-[width] duration-300 ease-in-out motion-reduce:transition-none',
            isSidebarOpen ? 'w-64' : 'w-[72px]',
          )}
        >
          <SidebarBrand collapsed={!isSidebarOpen} home={home} />
          <div className={cx('flex-1 overflow-y-auto overflow-x-hidden py-4', isSidebarOpen ? 'px-3' : 'px-2')}>
            {nav(!isSidebarOpen)}
          </div>
        </aside>

        <div
          className={cx(
            'flex min-h-screen min-w-0 flex-col',
            'transition-[padding] duration-300 ease-in-out motion-reduce:transition-none',
            isSidebarOpen ? 'lg:pl-64' : 'lg:pl-[72px]',
          )}
        >
          <AdminTopBar
            title={title}
            group={group}
            user={ready ? user : null}
            onLogout={ready ? handleLogout : undefined}
            isSidebarOpen={isSidebarOpen}
            onToggleSidebar={toggleSidebar}
            sidebarId={SIDEBAR_ID}
            onOpenSearch={ready ? openSearch : undefined}
            onOpenInbox={ready && isAdmin ? openInbox : undefined}
            inboxCount={inboxCount}
            inboxRef={inboxRef}
            actions={
              ready ? (
                <>
                  {isAdmin ? <WhatsNewButton /> : null}
                  {AREA_ACTIONS[area]?.() ?? null}
                  <TaskDock inline />
                </>
              ) : null
            }
          />
          {/* A CMS editor gets exactly the space under the top bar (and, on
              phones, above the tab bar) and scrolls inside it. Full-height
              editors (the blog editor, the event page builder) fill it via
              `in-data-[admin-cms-editor]:` instead of their own 100dvh. */}
          <main
            id={MAIN_ID}
            tabIndex={-1}
            data-admin-cms-editor={isCmsEditor ? '' : undefined}
            className={cx(
              'board-legacy min-w-0 outline-none',
              isCmsEditor
                ? 'relative h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] flex-none overflow-y-auto overflow-x-hidden lg:h-[calc(100dvh-4rem)]'
                : 'flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0',
            )}
          >
            {ready ? children : <ContentSkeleton />}
          </main>
        </div>

        {ready && (
          <>
            {isAdmin && (
              <AdminInbox isOpen={isInboxOpen} onOpenChange={setInboxOpen} triggerRef={inboxRef} onSeen={refreshCounts} />
            )}
            {isAdmin ? <WhatsNewIntro /> : null}
            <AdminCommandPalette isOpen={isSearchOpen} onOpenChange={setSearchOpen} role={role} serverSearch={isAdmin} />
            <AdminTabBar
              tabs={mobileTabsFor(role)}
              pathname={pathname}
              counts={counts}
              onSearch={openSearch}
              onMore={() => setMobileNavOpen(true)}
              isMoreOpen={isMobileNavOpen}
            />
          </>
        )}

        {/* Phone and tablet: the same nav in a left drawer */}
        <Drawer
          placement="start"
          size="sm"
          isOpen={isMobileNavOpen}
          onOpenChange={setMobileNavOpen}
          aria-label="Menu"
          className="py-0"
        >
          {({ close }) => (
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex h-16 shrink-0 items-center justify-between px-4">
                <BrandLink home={home} />
                <CloseButton size="md" aria-label="Close menu" onClick={close} />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
                {nav(false, close)}
              </div>
              {ready ? AREA_MENU_FOOT[area]?.() ?? null : null}
            </div>
          )}
        </Drawer>
        </TourProvider>
      </BoardRoot>
    </NavCountsContext.Provider>
  );
}

/**
 * "Skip to main content": the first stop on Tab, hidden until focused. It
 * moves focus to <main> (tabIndex -1) without adding a #hash to the URL.
 */
function SkipLink() {
  return (
    <a
      href={`#${MAIN_ID}`}
      onClick={(event) => {
        const main = document.getElementById(MAIN_ID);
        if (!main) return;
        event.preventDefault();
        main.focus();
      }}
      className={cx(
        'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50',
        'focus:rounded-2lg focus:bg-background-primary-default focus:px-3 focus:py-2 focus:text-body-medium focus:text-text-primary focus:shadow-xs',
        'focus:outline-none focus:ring-2 focus:ring-border-focus-ring',
      )}
    >
      Skip to main content
    </a>
  );
}

function BrandLink({ collapsed = false, home = '/admin' }) {
  return (
    <Link href={home} aria-label={`Koott ${HOME_NAMES[home] || 'admin'} home`} className="flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
      {collapsed ? (
        <Logo variant="mark" size={28} label="" />
      ) : (
        <Logo size="bar" label="" />
      )}
    </Link>
  );
}

function SidebarBrand({ collapsed, home }) {
  return (
    <div className={cx('flex h-16 shrink-0 items-center border-b border-border-button-default', collapsed ? 'justify-center' : 'px-5')}>
      <BrandLink collapsed={collapsed} home={home} />
    </div>
  );
}

/** The sidebar while auth loads: group titles and rows, in grey. */
function NavSkeleton({ collapsed = false }) {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      {[4, 5, 4].map((rows, g) => (
        <div key={g} className="flex flex-col gap-2">
          {!collapsed && <Skeleton shape="text" className="mx-2 mb-1 h-3 w-24" />}
          {Array.from({ length: rows }, (_, i) => (
            <Skeleton key={i} className={cx('h-10 rounded-2lg', collapsed ? 'mx-auto w-10' : 'w-full')} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The page area while auth loads. */
function ContentSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6 p-6">
      <Skeleton shape="text" className="h-7 w-56" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
