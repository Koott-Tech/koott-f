'use client';

import { useId } from 'react';
import Link from 'next/link';
import { Counter } from '@/components/board/base/badges/counter';
import { cx } from '@/lib/board/cx';

/**
 * A nav item's count badge (S1.4 fills the counts). Renders nothing for a
 * missing or zero count, so an item without a countKey, or before the counts
 * load, shows no badge.
 *
 *   <NavCountBadge count={counts[item.countKey]} selected={isActive} />
 */
export function NavCountBadge({ count, selected = false }) {
  if (!count || count <= 0) return null;
  return (
    <Counter color={selected ? 'primary' : 'neutral'} aria-label={`${count} waiting`}>
      {count > 99 ? '99+' : count}
    </Counter>
  );
}

/**
 * The grouped staff nav, from navFor(role) (src/lib/admin/nav.js). Used by the
 * desktop sidebar and the phone drawer. Its name stays "Admin" for every role
 * (the smoke tests and journeys find it by that name).
 *
 * - groups: navFor(role)
 * - activeHref: the href of the item that owns the page (matchNav)
 * - counts: { [countKey]: number }, from useNavCounts
 * - collapsed: the desktop icon rail; labels, group titles and badges hide
 * - onNavigate: called after an item is picked (the drawer closes on it)
 */
export default function AdminNav({ groups, activeHref, counts = {}, collapsed = false, onNavigate }) {
  // The nav can be on screen twice (the sidebar and the phone drawer), so its ids are per copy.
  const idBase = useId();
  return (
    <nav aria-label="Admin" className={cx('flex flex-col', collapsed ? 'gap-3' : 'gap-5')}>
      {groups.map((group, index) => (
        <div key={group.id} role="group" aria-labelledby={group.label ? `${idBase}-${group.id}` : undefined} className="flex flex-col gap-1">
          {/* A group without a name (Operations' Today, the Staff, Finance and
              Psychologist menus, story 16.1) draws its items with no title. */}
          {group.label && (
            <p
              id={`${idBase}-${group.id}`}
              className={cx(
                'px-2 pb-1 text-caption-1-semibold uppercase tracking-wide whitespace-nowrap text-text-tertiary',
                collapsed && 'sr-only',
              )}
            >
              {group.label}
            </p>
          )}
          {collapsed && index > 0 && <span aria-hidden className="mx-auto mb-1 h-px w-6 bg-border-button-default" />}
          {group.items.map((item) => (
            <AdminNavItem
              key={item.href}
              item={item}
              isActive={item.href === activeHref}
              count={item.countKey ? counts[item.countKey] : undefined}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

function AdminNavItem({ item, isActive, count, collapsed, onNavigate }) {
  const Icon = item.icon;
  // The rail hides the label and the badge, so its name carries both.
  const railLabel = count > 0 ? `${item.label}, ${count > 99 ? '99+' : count} waiting` : item.label;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      aria-label={collapsed ? railLabel : undefined}
      title={collapsed ? item.label : undefined}
      className={cx(
        'flex h-10 items-center gap-3 rounded-2lg px-2.5 outline-none',
        'transition-[background-color,color] duration-150 ease-out',
        'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        collapsed ? 'w-10 justify-center self-center px-0' : 'w-full',
        isActive
          ? 'bg-linear-to-b from-accent-600 to-accent-700 text-text-white shadow-nav-selected'
          : 'text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary',
      )}
    >
      <Icon
        aria-hidden
        className={cx('size-5 shrink-0', isActive ? 'text-text-white' : 'text-foreground-icon-secondary')}
      />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate text-body-medium">{item.label}</span>
          <NavCountBadge count={count} selected={isActive} />
        </>
      )}
    </Link>
  );
}
