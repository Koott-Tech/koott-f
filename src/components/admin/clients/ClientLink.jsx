'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDrawerParam } from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import ClientDrawer from './ClientDrawer';
import { clientHref } from './clientFormat';

/** The URL key of the client drawer: `?client=<clients.id or users.id>`. */
export const CLIENT_DRAWER_KEY = 'client';

const ClientDrawerContext = createContext(null);

/**
 * useClientDrawer(): { id, isOpen, open(id), close() } of the surrounding
 * <ClientDrawerProvider>, or null outside one. open(id) takes a clients.id or
 * a users.id.
 */
export function useClientDrawer() {
  return useContext(ClientDrawerContext);
}

/**
 * ClientDrawerProvider: mounts the client drawer on a page (admin redesign
 * S3.2) and lets every <ClientLink> inside open it. The open client is kept
 * in the URL as `?client=<id>` (useDrawerParam), so a link, back/forward and
 * a reload keep it. Other query keys (filters, ?booking=) are left alone, so
 * it can open over another drawer.
 *
 *   <BoardRoot>
 *     <ClientDrawerProvider onOpenBooking={(id) => bookingDrawer.open(id)}>
 *       …table, other drawers…  <ClientLink clientId={row.client_id}>Asha Menon</ClientLink>
 *     </ClientDrawerProvider>
 *   </BoardRoot>
 *
 * Props:
 * - onOpenBooking(sessionId): optional. A page with its own booking drawer
 *   (Bookings) passes it: clicking a session in the client drawer then opens
 *   that booking in place and closes the client drawer. Without it, sessions
 *   link to the Bookings page (`?booking=<id>`).
 * - menuActions(client) and reloadKey: passed to <ClientDrawer> (the Clients
 *   page's Edit / Delete).
 * - isPaused: keeps the drawer shut (and its request unsent) while true. For
 *   a page that is still consuming a link whose `client` key means something
 *   else (Bookings' `?new=1&client=<id>` from ⌘K).
 * Place it inside the page's BoardRoot (overlays render there) and under a
 * <Suspense> boundary (it reads the URL).
 */
export function ClientDrawerProvider({ children, onOpenBooking, menuActions, reloadKey, isPaused = false }) {
  const drawer = useDrawerParam(CLIENT_DRAWER_KEY);
  const { close } = drawer;
  const openBooking = useCallback(
    (sessionId) => {
      // Open the booking first: close() then sees the URL changed and
      // replaces it instead of stepping back over the booking.
      onOpenBooking(sessionId);
      close();
    },
    [onOpenBooking, close],
  );
  // Shown only while the live URL names this client: a render that still
  // holds an id the URL has just dropped (a page rewrote it) asks for nothing.
  const live =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get(CLIENT_DRAWER_KEY) : drawer.id;
  const isShown = drawer.isOpen && live === drawer.id && !isPaused;
  const value = useMemo(
    () => ({ id: drawer.id, isOpen: drawer.isOpen, open: drawer.open, close: drawer.close }),
    [drawer.id, drawer.isOpen, drawer.open, drawer.close],
  );
  return (
    <ClientDrawerContext.Provider value={value}>
      {children}
      <ClientDrawer
        clientId={drawer.id}
        isOpen={isShown}
        onClose={drawer.close}
        onOpenBooking={onOpenBooking ? openBooking : undefined}
        menuActions={menuActions}
        reloadKey={reloadKey}
      />
    </ClientDrawerContext.Provider>
  );
}

/**
 * ClientLink: a client's name that opens their client drawer.
 *
 *   <ClientLink clientId={booking.client_id}>{clientName(booking)}</ClientLink>
 *
 * Props:
 * - clientId: clients.id or users.id. Without one, the children render as
 *   plain text.
 * - children: the label (usually the name).
 * - className: extra classes (it is an inline text button / link with an
 *   underline on hover; theme colours inherit from the parent).
 * - aria-label: optional; defaults to "Open client <children>" when the
 *   children are text.
 *
 * Inside a <ClientDrawerProvider> it is a button that opens the drawer on
 * the same page (`?client=<id>`). Elsewhere it is a link to the Clients page
 * with `?open=<id>` (/admin/users, or /operations/clients on an Operations
 * page), which opens the drawer there. Clicks don't reach a table row's own
 * click (AdminTable ignores clicks on buttons and links).
 */
export function ClientLink({ clientId, children, className, 'aria-label': ariaLabel }) {
  const ctx = useClientDrawer();
  const pathname = usePathname();
  if (!clientId) return <span className={className}>{children}</span>;
  const label = ariaLabel ?? (typeof children === 'string' ? `Open client ${children}` : undefined);
  const classes = cx(
    'cursor-pointer rounded-sm text-start text-inherit underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2',
    className,
  );
  if (ctx) {
    return (
      <button
        type="button"
        className={classes}
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation();
          ctx.open(String(clientId));
        }}
      >
        {children}
      </button>
    );
  }
  return (
    <Link href={clientHref(clientId, pathname)} className={classes} aria-label={label}>
      {children}
    </Link>
  );
}

export default ClientLink;
