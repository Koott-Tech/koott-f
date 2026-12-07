'use client';

/**
 * The ⌘K command palette (admin redesign S1.6), on BoardUI's CommandPalette.
 *
 * - Records: clients, bookings, leads and therapists from GET /admin/search
 *   (see useAdminSearch: debounced, 2+ characters, cached briefly).
 * - Actions: "New booking", plus cheap per-result actions ("Open client" for a
 *   booking, "New booking for …" for a client).
 * - Go to: every page in the nav for this role, filtered here by the query and
 *   listed even before anything is typed.
 *
 * serverSearch={false} (the marketing role, S7.1): only "Go to". No request
 * to /admin/search (admins only) and no "New booking".
 *
 * AdminShell owns the open state and the ⌘K / Ctrl+K toggle, so the palette's
 * own shortcut is off. Arrows move, Enter runs, Escape clears and then closes.
 * Render it inside BoardRoot, which hosts React Aria's overlays.
 */
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  RiAddLine,
  RiCalendarEventLine,
  RiPhoneLine,
  RiStethoscopeLine,
  RiUser3Line,
  RiUserLine,
} from '@remixicon/react';
import {
  CommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from '@/components/board/base/command-palette/command-palette';
import { flatNavFor } from '@/lib/admin/nav';
import { useAdminSearch } from '@/lib/admin/useAdminSearch';

export const NEW_BOOKING_HREF = '/admin/bookings?new=1';

const RESULT_GROUPS = [
  { key: 'clients', title: 'Clients', icon: RiUser3Line },
  { key: 'bookings', title: 'Bookings', icon: RiCalendarEventLine },
  { key: 'leads', title: 'Leads', icon: RiPhoneLine },
  { key: 'therapists', title: 'Therapists', icon: RiStethoscopeLine },
];

const fold = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** True when every word of the query is in one of the texts. */
export function matchesQuery(query, ...texts) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(texts.join(' '));
  return words.every((word) => haystack.includes(word));
}

/** The "Go to" pages for a role that match the query (all of them for an empty query). */
export function goToItems(role, query) {
  return flatNavFor(role).filter((item) => matchesQuery(query, item.label, item.group));
}

/** Per-result actions that need no extra request. */
function resultActions(results) {
  const actions = [];
  const firstClient = results.clients[0];
  if (firstClient) {
    const client = firstClient.userId || firstClient.id;
    actions.push({
      id: `action:book:${firstClient.id}`,
      label: `New booking for ${firstClient.label}`,
      icon: RiAddLine,
      href: `${NEW_BOOKING_HREF}&client=${encodeURIComponent(client)}`,
    });
  }
  const seen = new Set();
  for (const booking of results.bookings) {
    if (!booking.clientId || seen.has(booking.clientId)) continue;
    seen.add(booking.clientId);
    actions.push({
      id: `action:client:${booking.clientId}`,
      label: 'Open client',
      description: booking.label,
      icon: RiUserLine,
      href: `/admin/users?open=${encodeURIComponent(booking.clientId)}`,
    });
    if (seen.size >= 2) break;
  }
  return actions;
}

export default function AdminCommandPalette({ isOpen, onOpenChange, role, serverSearch = true }) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  // Each opening starts with an empty query (adjusted while rendering).
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setQuery('');
  }

  const { results, status } = useAdminSearch(query, { enabled: isOpen && serverSearch });
  const pages = useMemo(() => goToItems(role, query), [role, query]);

  const actions = !serverSearch ? [] : [
    ...(matchesQuery(query, 'New booking', 'create add session appointment')
      ? [{ id: 'action:new-booking', label: 'New booking', icon: RiAddLine, href: NEW_BOOKING_HREF }]
      : []),
    ...(status === 'ready' || status === 'loading' ? resultActions(results) : []),
  ];

  const sections = [];
  for (const group of RESULT_GROUPS) {
    const rows = results[group.key] || [];
    if (rows.length === 0) continue;
    sections.push({
      id: group.key,
      title: group.title,
      items: rows.map((row) => ({
        id: `${group.key}:${row.id}`,
        label: row.label,
        description: row.sublabel,
        icon: group.icon,
        href: row.href,
      })),
    });
  }
  if (actions.length) sections.push({ id: 'actions', title: 'Actions', items: actions });
  if (pages.length) {
    sections.push({
      id: 'goto',
      title: 'Go to',
      items: pages.map((page) => ({
        id: `goto:${page.href}`,
        label: page.label,
        description: page.group,
        icon: page.icon,
        href: page.href,
      })),
    });
  }

  const hrefById = new Map(sections.flatMap((s) => s.items.map((item) => [item.id, item.href])));

  const emptyState = status === 'loading'
    ? 'Searching…'
    : status === 'error'
      ? 'Search failed. Try again in a moment.'
      : 'No results';

  return (
    <CommandPalette
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      shortcut={false}
      aria-label={serverSearch ? 'Search admin' : 'Go to a page'}
      placeholder={serverSearch ? 'Search clients, bookings, leads, therapists or pages…' : 'Search pages…'}
      inputValue={query}
      onInputChange={setQuery}
      filter={null}
      emptyState={emptyState}
      onAction={(key) => {
        const href = hrefById.get(String(key));
        if (href) router.push(href);
      }}
    >
      {sections.map((section) => (
        <CommandPaletteSection key={section.id} title={section.title}>
          {section.items.map((item) => (
            <CommandPaletteItem
              key={item.id}
              id={item.id}
              textValue={item.label}
              icon={item.icon}
              description={item.description ? <span className="block max-w-56 truncate">{item.description}</span> : undefined}
            >
              {item.label}
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>
      ))}
    </CommandPalette>
  );
}
