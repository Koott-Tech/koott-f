'use client';

import { RiLogoutBoxRLine, RiMenuLine, RiSideBarLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { ROLE_LABEL } from '@/lib/staffRoles';

/**
 * The shell's top bar (S1.2 placeholder). S1.3 replaces its insides with the
 * group/page breadcrumb, the ⌘K trigger, the bell and an account menu; the
 * props below are what the shell hands it, so that swap stays inside this file.
 *
 * - title: the page's nav label (pageTitleFor / matchNav)
 * - group: the nav group's label, or null
 * - user: { email, role } of the signed-in user, or null while auth loads
 * - onLogout(): signs out (the shell then leaves for '/')
 * - isSidebarOpen, onToggleSidebar(): the desktop sidebar fold (lg and up)
 * - onOpenMobileNav(): opens the nav drawer (below lg)
 * - actions: extra controls on the right, before the account (TaskDock today)
 */
export default function AdminTopBar({
  title,
  group = null,
  user = null,
  onLogout,
  isSidebarOpen = true,
  onToggleSidebar,
  onOpenMobileNav,
  actions = null,
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border-button-default bg-background-primary-default px-4 lg:px-6">
      {onOpenMobileNav && (
        <IconButton icon={RiMenuLine} aria-label="Open menu" onClick={onOpenMobileNav} className="lg:hidden" />
      )}
      {onToggleSidebar && (
        <IconButton
          icon={RiSideBarLine}
          size="small"
          aria-label={isSidebarOpen ? 'Collapse side menu' : 'Expand side menu'}
          aria-expanded={isSidebarOpen}
          title={isSidebarOpen ? 'Collapse side menu' : 'Expand side menu'}
          onClick={onToggleSidebar}
          className="hidden lg:inline-flex"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        {group && <span className="truncate text-caption-1-medium text-text-tertiary">{group}</span>}
        <h1 className="truncate text-headline-semibold text-text-primary">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {actions}
        {user && (
          <span className="hidden min-w-0 flex-col items-end leading-tight md:flex">
            <span className="max-w-56 truncate text-body-2-medium text-text-primary">{user.email}</span>
            <span className="text-caption-1-regular text-text-tertiary">{ROLE_LABEL[user.role] || user.role}</span>
          </span>
        )}
        {onLogout && (
          <Button variant="secondary" size="small" leadingIcon={RiLogoutBoxRLine} onClick={onLogout} aria-label="Log out">
            <span className="hidden sm:inline">Log out</span>
          </Button>
        )}
      </div>
    </header>
  );
}
