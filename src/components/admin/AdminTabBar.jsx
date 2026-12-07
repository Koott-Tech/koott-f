'use client';

import Link from 'next/link';
import { MOBILE_TABS } from '@/lib/admin/nav';
import { NavCountBadge } from '@/components/admin/AdminNav';
import { cx } from '@/lib/board/cx';

/**
 * An exact tab (Home, Highlights) is active only on its own path; the others
 * own their sub-pages too. /admin is exact unless told otherwise.
 */
export function isTabActive(href, pathname = '', exact = href === '/admin') {
  if (!href) return false;
  if (exact) return pathname === href || pathname === `${href}/`;
  return pathname === href || pathname.startsWith(`${href}/`);
}

const tabClass = (active) => cx(
  'relative flex min-h-[52px] min-w-11 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium outline-none',
  'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
  active ? 'text-accent-700' : 'text-text-secondary hover:text-text-primary',
);

/**
 * The phone and tablet tab bar (admin redesign S1.7), below 1024px.
 * - pathname: the current path, for the active tab
 * - counts: { [countKey]: number }, from useNavCounts
 * - onSearch(): opens the ⌘K palette
 * - onMore(): opens the full nav drawer; isMoreOpen: that drawer is open
 * - tabs: the tabs to show (mobileTabsFor(role)); the admin ones by default
 */
export default function AdminTabBar({ pathname = '', counts = {}, onSearch, onMore, isMoreOpen = false, tabs = MOBILE_TABS }) {
  const actions = { search: onSearch, more: onMore };
  return (
    <nav
      aria-label="Tabs"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border-button-default bg-background-primary-default pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="flex items-stretch">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = isTabActive(tab.href, pathname, Boolean(tab.exact));
          const count = tab.countKey ? counts?.[tab.countKey] : 0;
          const body = (
            <>
              <span className="relative">
                <Icon aria-hidden className="size-6" />
                {count > 0 && (
                  <span className="absolute -right-3 -top-2">
                    <NavCountBadge count={count} selected={active} />
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
            </>
          );
          return (
            <li key={tab.label} className="flex flex-1">
              {tab.href ? (
                <Link href={tab.href} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
                  {body}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={actions[tab.action]}
                  aria-haspopup="dialog"
                  aria-expanded={tab.action === 'more' ? isMoreOpen : undefined}
                  className={tabClass(false)}
                >
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
