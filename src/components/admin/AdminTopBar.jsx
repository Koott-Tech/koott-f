'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  RiArrowDownSLine,
  RiLogoutBoxRLine,
  RiMailLine,
  RiMenuLine,
  RiSearchLine,
  RiSideBarLine,
} from '@remixicon/react';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Breadcrumb, BreadcrumbItem } from '@/components/board/base/breadcrumb/breadcrumb';
import {
  Dropdown,
  DropdownDivider,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from '@/components/board/base/dropdown/dropdown';
import { Avatar } from '@/components/board/base/avatar/avatar';
import { Kbd } from '@/components/board/base/kbd/kbd';
import { ROLE_LABEL } from '@/lib/staffRoles';

/** True on Apple platforms, where the search shortcut is ⌘K rather than Ctrl K. */
export function isMacPlatform() {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

const noSubscribe = () => () => {};

/** True for ⌘K / Ctrl+K. The shell's global listener uses this. */
export function isSearchShortcut(event) {
  return Boolean(event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key?.toLowerCase() === 'k';
}

/**
 * The admin shell's top bar (S1.3).
 *
 * - title / group: page and nav group labels (pageTitleFor); shown as the
 *   "Group › Page" breadcrumb, then the page title as the h1
 * - user: { email, role } or null while auth loads
 * - onLogout(): signs out
 * - isSidebarOpen, onToggleSidebar(): the laptop sidebar fold (lg and up);
 *   sidebarId: the sidebar's id, for the toggle's aria-controls
 * - onOpenMobileNav(): opens the nav drawer (below lg)
 * - onOpenSearch(): the ⌘K trigger (S1.6 palette)
 * - onOpenInbox(), inboxCount: the inbox (S1.5), a mail icon so it isn't
 *   mistaken for TaskDock's notifications bell; a count > 0 shows a badge
 * - inboxRef: set on the inbox button's wrapper, so the inbox popover can anchor to it
 * - actions: extra controls before the bell (TaskDock today)
 */
export default function AdminTopBar({
  title,
  group = null,
  user = null,
  onLogout,
  isSidebarOpen = true,
  onToggleSidebar,
  sidebarId,
  onOpenMobileNav,
  onOpenSearch,
  onOpenInbox,
  inboxCount = 0,
  inboxRef,
  actions = null,
}) {
  // The platform is only known in the browser; render "Ctrl K" until mounted.
  const isMac = useSyncExternalStore(noSubscribe, isMacPlatform, () => false);

  const toggleLabel = isSidebarOpen ? 'Collapse side menu' : 'Expand side menu';
  const unread = Math.max(0, Number(inboxCount) || 0);
  const inboxLabel = unread > 0 ? `Inbox, ${unread} unread` : 'Inbox';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border-button-default bg-background-primary-default px-4 lg:px-6">
      {onOpenMobileNav && (
        <IconButton icon={RiMenuLine} aria-label="Open menu" onClick={onOpenMobileNav} className="lg:hidden" />
      )}
      {onToggleSidebar && (
        <IconButton
          icon={RiSideBarLine}
          size="small"
          aria-label={toggleLabel}
          aria-expanded={isSidebarOpen}
          aria-controls={sidebarId}
          onClick={onToggleSidebar}
          className="hidden lg:inline-flex"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        {group && title && (
          <Breadcrumb className="hidden sm:flex">
            <li className="flex items-center whitespace-nowrap text-caption-1-medium text-text-tertiary">{group}</li>
            <BreadcrumbItem current>{title}</BreadcrumbItem>
          </Breadcrumb>
        )}
        <h1 className="truncate text-headline-semibold text-text-primary">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onOpenSearch && (
          <>
            <button
              type="button"
              onClick={onOpenSearch}
              data-tour="search"
              aria-label="Search"
              aria-haspopup="dialog"
              aria-keyshortcuts="Meta+K Control+K"
              className="hidden h-9 min-w-48 cursor-pointer items-center gap-2 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-body-2-medium text-text-tertiary shadow-xs outline-none transition-colors duration-150 hover:bg-background-primary-hover hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring md:inline-flex"
            >
              <RiSearchLine className="size-4 shrink-0" aria-hidden />
              <span className="flex-1 text-left">Search</span>
              <Kbd aria-hidden>{isMac ? '⌘K' : 'Ctrl K'}</Kbd>
            </button>
            <IconButton icon={RiSearchLine} data-tour="search" aria-label="Search" aria-keyshortcuts="Meta+K Control+K" aria-haspopup="dialog" onClick={onOpenSearch} className="md:hidden" />
          </>
        )}
        {actions}
        {onOpenInbox && (
          <span ref={inboxRef} data-tour="inbox" className="relative inline-flex">
            <IconButton icon={RiMailLine} aria-label={inboxLabel} aria-haspopup="dialog" onClick={onOpenInbox} />
            {unread > 0 && (
              <span
                aria-hidden
                data-testid="inbox-badge"
                className="pointer-events-none absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-button-danger px-1 text-[10px] font-semibold leading-none text-white"
              >
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </span>
        )}
        {user && <AccountMenu user={user} onLogout={onLogout} />}
      </div>
    </header>
  );
}

function AccountMenu({ user, onLogout }) {
  const [isOpen, setOpen] = useState(false);
  const roleLabel = ROLE_LABEL[user.role] || user.role;
  const initial = (user.email || '?').trim().charAt(0).toUpperCase();

  return (
    <Dropdown isOpen={isOpen} onOpenChange={setOpen}>
      <DropdownTrigger
        aria-label="Account menu"
        className="flex h-9 items-center gap-1.5 rounded-2lg ps-0.5 pe-1.5 hover:bg-background-primary-hover"
      >
        <Avatar size="md" initials={initial} aria-hidden />
        <RiArrowDownSLine className="hidden size-4 text-text-tertiary sm:block" aria-hidden />
      </DropdownTrigger>
      <DropdownPopover aria-label="Account" placement="bottom end">
        <div className="flex flex-col gap-0.5 px-2 py-1.5">
          <span className="truncate text-body-medium text-text-primary">{user.email}</span>
          <span className="text-caption-1-regular text-text-tertiary">{roleLabel}</span>
        </div>
        {onLogout && (
          <>
            <DropdownDivider />
            <DropdownGroup>
              <DropdownItem
                onSelect={() => {
                  setOpen(false);
                  onLogout();
                }}
              >
                <RiLogoutBoxRLine className="size-5 shrink-0 text-foreground-icon-primary" aria-hidden />
                <span>Log out</span>
              </DropdownItem>
            </DropdownGroup>
          </>
        )}
      </DropdownPopover>
    </Dropdown>
  );
}
