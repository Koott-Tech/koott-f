'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  RiCalendarEventLine,
  RiExternalLinkLine,
  RiUserReceivedLine,
  RiMoneyRupeeCircleLine,
  RiPhoneLine,
  RiTaskLine,
  RiUser3Line,
  RiWhatsappLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Meter } from '@/components/board/base/meter/meter';
import { DetailDrawer, HistorySection, StatCard } from '@/components/admin/kit';
import { CameFromBox } from '@/components/ops/CameFrom';
import { statusChip, sessionTypeChip } from '@/components/admin/bookings/bookingFormat';
import useClientSummary from './useClientSummary';
import {
  areaBase,
  asBooking,
  bookingHref,
  clientBookingsHref,
  formatDay,
  formatMoney,
  formatSessionWhen,
  formatWhenShort,
  paymentChip,
  sessionTypeLabel,
} from './clientFormat';

const ROW =
  'flex w-full items-start justify-between gap-3 rounded-xl border border-border-button-default px-3 py-2 text-start';
const ROW_LINK = `${ROW} transition-[background-color] duration-150 ease hover:bg-background-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2`;

function Muted({ children }) {
  return <p className="text-body-regular text-text-secondary">{children}</p>;
}

/** A session row: opens its booking (onOpenBooking, or a link to the Bookings page). */
function SessionRow({ session, onOpenBooking, pathname }) {
  const chip = statusChip(asBooking(session));
  const type = session.sessionType ? sessionTypeChip(asBooking(session)) : null;
  const body = (
    <>
      <span className="flex min-w-0 flex-col">
        <span className="text-body-medium text-text-primary">{formatSessionWhen(session.scheduledAt)}</span>
        <span className="truncate text-caption-1-regular text-text-secondary">
          {[session.therapistName || 'No therapist', type?.label].filter(Boolean).join(' · ')}
        </span>
      </span>
      <Chip variant="caption" color={chip.color} className="shrink-0">
        {chip.label}
      </Chip>
    </>
  );
  const label = `Open the booking on ${formatSessionWhen(session.scheduledAt)}`;
  if (onOpenBooking) {
    return (
      <button type="button" className={ROW_LINK} aria-label={label} onClick={() => onOpenBooking(session.id)}>
        {body}
      </button>
    );
  }
  return (
    <Link href={bookingHref(session.id, pathname)} className={ROW_LINK} aria-label={label}>
      {body}
    </Link>
  );
}

function Stats({ stats }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <StatCard label="Sessions" value={stats.sessions ?? 0} />
      <StatCard label="Completed" value={stats.completed ?? 0} />
      <StatCard label={`Paid (${stats.paid ?? 0})`} value={formatMoney(stats.paidAmount ?? 0)} />
      <StatCard label="No-shows" value={stats.noShows ?? 0} />
      <StatCard label="Cancelled" value={stats.cancelled ?? 0} />
    </div>
  );
}

function Packages({ packages }) {
  if (!packages.length) return <Muted>No packages.</Muted>;
  return (
    <ul className="flex flex-col gap-3">
      {packages.map((p) => {
        const total = Number(p.total) || 0;
        const used = Number(p.used) || 0;
        const sub = [p.therapistName, p.status ? sessionTypeLabel(p.status) : '', p.purchasedAt ? `bought ${formatDay(p.purchasedAt)}` : '']
          .filter(Boolean)
          .join(' · ');
        return (
          <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-border-button-default px-3 py-2">
            {total > 0 ? (
              <Meter
                label={sessionTypeLabel(p.name) || 'Package'}
                value={Math.min(used, total)}
                maxValue={total}
                valueLabel={`${used} of ${total} used`}
                tone={used >= total ? 'success' : 'accent'}
                size="sm"
              />
            ) : (
              <p className="flex justify-between gap-3 text-body-medium text-text-primary">
                <span>{sessionTypeLabel(p.name) || 'Package'}</span>
                <span className="text-text-secondary">{used} used</span>
              </p>
            )}
            {sub ? <p className="text-caption-1-regular text-text-secondary">{sub}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

function Payments({ payments }) {
  if (!payments.length) return <Muted>No payments.</Muted>;
  return (
    <ul className="flex flex-col divide-y divide-separator-border">
      {payments.map((p) => {
        const chip = paymentChip(p.status);
        return (
          <li key={p.id} className="flex items-center justify-between gap-3 py-2">
            <span className="flex min-w-0 flex-col">
              <span className="text-body-medium text-text-primary tabular-nums">{formatMoney(p.amount)}</span>
              <span className="truncate text-caption-1-regular text-text-secondary">
                {[formatWhenShort(p.createdAt), sessionTypeLabel(p.sessionType)].filter(Boolean).join(' · ')}
              </span>
            </span>
            <Chip variant="caption" color={chip.color} className="shrink-0">
              {chip.label}
            </Chip>
          </li>
        );
      })}
    </ul>
  );
}

function Notes({ notes }) {
  if (!notes.length) return <Muted>No notes.</Muted>;
  return (
    <ul className="flex flex-col gap-3">
      {notes.map((n, i) => (
        <li
          key={`${n.leadId}-${i}`}
          className="flex flex-col gap-1 rounded-xl border border-border-button-default bg-background-secondary-default p-3"
        >
          <p className="whitespace-pre-wrap text-body-regular text-text-primary">{n.text}</p>
          <p className="text-caption-1-regular text-text-secondary">Lead note · {formatWhenShort(n.at)}</p>
        </li>
      ))}
    </ul>
  );
}

const KIND_ICON = {
  lead: RiUserReceivedLine,
  session: RiCalendarEventLine,
  payment: RiMoneyRupeeCircleLine,
  task: RiTaskLine,
  account: RiUser3Line,
};

function Timeline({ events, pathname }) {
  if (!events.length) return <Muted>Nothing yet.</Muted>;
  const base = areaBase(pathname);
  return (
    <ol className="flex flex-col gap-3">
      {events.map((e, i) => {
        const Icon = KIND_ICON[e.kind] || RiCalendarEventLine;
        return (
          <li key={`${e.at}-${i}`} className="flex gap-2.5">
            <Icon className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
            <div className="min-w-0">
              <p className="text-body-medium text-text-primary">
                {e.kind === 'task' && e.id ? (
                  <Link href={`${base}/tasks?task=${encodeURIComponent(e.id)}`} className="underline-offset-2 hover:underline">
                    {e.text}
                  </Link>
                ) : (
                  e.text
                )}
              </p>
              <p className="text-caption-1-regular text-text-secondary">
                {[formatWhenShort(e.at), e.detail].filter(Boolean).join(' · ')}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const waNumber = (phone) => String(phone || '').replace(/\D/g, '');

/**
 * ClientDrawer: one client in the right-hand drawer (admin redesign S3.2,
 * D11: the client drawer replaces a client page and the Client timeline).
 *
 * Usually mounted for you by <ClientDrawerProvider> (see ClientLink.jsx);
 * render it directly only on a page that manages the `client` URL key
 * itself.
 *
 * Props:
 * - clientId: clients.id or users.id (GET /admin/clients/:id/summary takes either).
 * - isOpen, onClose: from useDrawerParam('client').
 * - onOpenBooking(sessionId): what clicking a session does. Without it the
 *   sessions are links to the Bookings page (?booking=<id>).
 * - menuActions(client) → DetailDrawer actions for the ⋮ menu (the Clients
 *   page adds Edit and Delete). `client` is the summary's client object
 *   { id, userId, name, phone, email, createdAt }.
 * - reloadKey: change it to fetch again past the 30 s cache (after an edit).
 *
 * Shows: stats, next session, packages, recent sessions (10), payments (10),
 * lead notes, where they came from, the timeline and History (the access
 * log for the client's users.id; admins only, Operations see "History is
 * visible to admins."). One summary request per client per 30 s.
 */
export default function ClientDrawer({ clientId, isOpen, onClose, onOpenBooking, menuActions, reloadKey }) {
  const pathname = usePathname();
  const { data, error, isLoading, reload } = useClientSummary(clientId, { enabled: Boolean(isOpen), reloadKey });
  const client = data?.client ?? null;

  const phone = client?.phone || '';
  const secondary = client
    ? [
        phone
          ? { id: 'call', label: 'Call', icon: RiPhoneLine, onPress: () => window.open(`tel:${phone}`, '_self') }
          : null,
        waNumber(phone)
          ? {
              id: 'whatsapp',
              label: 'WhatsApp',
              icon: RiWhatsappLine,
              onPress: () => window.open(`https://wa.me/${waNumber(phone)}`, '_blank', 'noopener,noreferrer'),
            }
          : null,
      ].filter(Boolean)
    : [];
  const menu = client && typeof menuActions === 'function' ? menuActions(client) || [] : [];

  const sections = data
    ? [
        { id: 'stats', title: 'Overview', content: <Stats stats={data.stats || {}} /> },
        {
          id: 'next',
          title: 'Next session',
          content: data.nextSession ? (
            <SessionRow session={data.nextSession} onOpenBooking={onOpenBooking} pathname={pathname} />
          ) : (
            <Muted>No upcoming session.</Muted>
          ),
        },
        { id: 'packages', title: 'Packages', content: <Packages packages={data.packages || []} /> },
        {
          id: 'sessions',
          title: 'Recent sessions',
          content: (
            <div className="flex flex-col gap-2">
              {(data.recentSessions || []).length ? (
                data.recentSessions.map((s) => (
                  <SessionRow key={s.id} session={s} onOpenBooking={onOpenBooking} pathname={pathname} />
                ))
              ) : (
                <Muted>No sessions yet.</Muted>
              )}
              {client.id && (data.stats?.sessions ?? 0) > (data.recentSessions || []).length ? (
                <Link
                  href={clientBookingsHref(client.id, pathname)}
                  className="inline-flex items-center gap-1 self-start text-body-medium text-text-primary underline underline-offset-2"
                >
                  All {data.stats.sessions} bookings <RiExternalLinkLine className="size-3.5" aria-hidden />
                </Link>
              ) : null}
            </div>
          ),
        },
        { id: 'payments', title: 'Payments', content: <Payments payments={data.payments || []} /> },
        { id: 'notes', title: 'Notes', content: <Notes notes={data.notes || []} /> },
        { id: 'source', title: 'Lead source', content: <CameFromBox a={data.leadSource} /> },
        { id: 'timeline', title: 'Timeline', content: <Timeline events={data.timeline || []} pathname={pathname} /> },
        {
          id: 'history',
          title: 'History',
          content: <HistorySection recordId={client.userId || client.id} reloadKey={reloadKey} />,
        },
      ]
    : undefined;

  const subtitle = client
    ? [client.email, client.phone, client.createdAt ? `client since ${formatDay(client.createdAt)}` : '']
        .filter(Boolean)
        .join(' · ')
    : undefined;

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      aria-label="Client"
      title={client ? client.name || 'Client' : error ? 'Client' : undefined}
      subtitle={subtitle}
      secondaryActions={secondary}
      menuActions={menu}
      menuLabel="More client actions"
      sections={sections}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
    />
  );
}
