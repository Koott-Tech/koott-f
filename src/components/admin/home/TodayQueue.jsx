'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RiArrowRightSLine, RiVideoOnLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { readPage } from '@/components/admin/kit';
import { ClientLink } from '@/components/admin/clients/ClientLink';
import { bookingHref } from '@/components/admin/clients/clientFormat';
import {
  clientName,
  formatDate,
  formatTime,
  getMeetLink,
  normRel,
  statusChip,
  therapistName,
} from '@/components/admin/bookings/bookingFormat';
import { SOURCE_LABEL } from '@/components/admin/leads/leadFormat';
import useTodayData from '@/components/ops/useTodayData';
import { fmtDeadline } from '@/components/tasks/taskUi';
import { staffFetch } from '@/lib/api/staff';
import { useShellNavCounts } from '@/lib/admin/useNavCounts';
import { cx } from '@/lib/board/cx';

/** How many rows each card lists before "See all". */
export const QUEUE_LIMITS = { sessions: 10, marking: 5, leads: 6, tasks: 5 };

const BASE = '/admin';
const ROW = 'flex min-h-12 items-center gap-3 px-4 py-2.5';
const ROW_LINK = cx(
  ROW,
  'transition-[background-color] duration-150 ease hover:bg-background-primary-hover',
  'outline-none focus-visible:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
);

/** The sessions waiting to be marked (completed / no-show), newest first: GET /admin/sessions/all?status=pending. */
function useNeedsMarking() {
  const [state, setState] = useState({ rows: null, total: null, error: null });
  useEffect(() => {
    let alive = true;
    staffFetch('/admin/sessions/all', { query: { status: 'pending', limit: QUEUE_LIMITS.marking, page: 1 } })
      .then((res) => {
        if (!alive) return;
        const { rows, total } = readPage(res, 'sessions');
        setState({ rows, total: total ?? rows.length, error: null });
      })
      .catch((error) => alive && setState({ rows: [], total: null, error: error?.message || 'Couldn’t load this.' }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

function QueueCard({ title, count, href, linkLabel, className, children }) {
  const id = `queue-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  return (
    <section
      aria-labelledby={id}
      className={cx('flex min-w-0 flex-col rounded-xl border border-separator-border bg-background-full', className)}
    >
      <div className="flex items-center justify-between gap-3 border-b border-separator-border px-4 py-3">
        <h2 id={id} className="flex items-baseline gap-2 text-body-medium text-text-primary">
          {title}
          {count != null ? <span className="text-body-regular text-text-secondary tabular-nums">{count}</span> : null}
        </h2>
        {href ? (
          <Link
            href={href}
            className="inline-flex items-center gap-0.5 rounded-sm text-caption-1-medium text-text-secondary underline-offset-2 hover:text-text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {linkLabel}
            <RiArrowRightSLine className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      <div className="flex flex-col divide-y divide-separator-border">{children}</div>
    </section>
  );
}

function Loading({ rows = 3 }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3 px-4 py-4">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} shape="text" className={cx('h-3.5', i % 2 ? 'w-1/2' : 'w-3/4')} />
      ))}
    </div>
  );
}

const Note = ({ children, tone }) => (
  <p className={cx('px-4 py-5 text-body-regular', tone === 'error' ? 'text-text-destructive' : 'text-text-secondary')}>
    {children}
  </p>
);

/** Client name (opens the client drawer) "with" the therapist. */
function Who({ session }) {
  const name = clientName(session) || '—';
  const therapist = therapistName(session);
  return (
    <span className="min-w-0 truncate text-body-regular text-text-primary">
      <ClientLink clientId={session.client_id || normRel(session.client)?.id}>{name}</ClientLink>
      {therapist ? (
        <>
          <span className="text-text-secondary"> with </span>
          {therapist}
        </>
      ) : null}
    </span>
  );
}

function SessionRow({ session, showDate = false }) {
  const chip = statusChip(session);
  const meet = getMeetLink(session);
  const when = formatTime(session.scheduled_time);
  return (
    <div className={ROW}>
      <span className="flex w-20 shrink-0 flex-col">
        {showDate ? <span className="text-caption-1-regular text-text-secondary">{formatDate(session.scheduled_date)}</span> : null}
        <span className="text-body-medium text-text-primary tabular-nums">{when}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Who session={session} />
        <span>
          <Chip variant="caption" color={chip.color}>
            {chip.label}
          </Chip>
        </span>
      </span>
      {meet && !showDate ? (
        <a
          href={meet}
          target="_blank"
          rel="noreferrer"
          aria-label={`Meet link for ${clientName(session) || 'this session'}`}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-background-primary-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <RiVideoOnLine className="size-4" aria-hidden />
        </a>
      ) : null}
      <Link
        href={bookingHref(session.id, BASE)}
        aria-label={`Open the booking: ${clientName(session) || 'session'} at ${when}`}
        className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-2 text-caption-1-medium text-text-secondary hover:bg-background-primary-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        Open
        <RiArrowRightSLine className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

function SessionsToday({ sessions, error }) {
  const sorted = (sessions || [])
    .slice()
    .sort((a, b) => String(a.scheduled_time).localeCompare(String(b.scheduled_time)));
  const shown = sorted.slice(0, QUEUE_LIMITS.sessions);
  return (
    <QueueCard
      title="Sessions today"
      count={sessions ? sessions.length : null}
      href={`${BASE}/bookings`}
      linkLabel="All bookings"
      className="lg:col-span-2"
    >
      {!sessions ? <Loading rows={4} /> : null}
      {error ? <Note tone="error">{error}</Note> : null}
      {shown.map((s) => (
        <SessionRow key={s.id} session={s} />
      ))}
      {sorted.length > shown.length ? (
        <Note>
          {sorted.length - shown.length} more today.{' '}
          <Link href={`${BASE}/bookings`} className="underline underline-offset-2">
            See them in Bookings
          </Link>
        </Note>
      ) : null}
      {sessions && !sorted.length && !error ? <Note>No sessions today.</Note> : null}
    </QueueCard>
  );
}

function NeedsMarking() {
  const { rows, total, error } = useNeedsMarking();
  return (
    <QueueCard title="Needs marking" count={total} href={`${BASE}/bookings?status=pending`} linkLabel="All">
      {!rows ? <Loading /> : null}
      {error ? <Note tone="error">{error}</Note> : null}
      {(rows || []).map((s) => (
        <SessionRow key={s.id} session={s} showDate />
      ))}
      {rows && !rows.length && !error ? <Note>Every past session is marked.</Note> : null}
    </QueueCard>
  );
}

function LeadsToCall({ leads, error }) {
  const shown = (leads || []).slice(0, QUEUE_LIMITS.leads);
  return (
    <QueueCard title="Leads to call" count={leads ? leads.length : null} href={`${BASE}/leads`} linkLabel="All leads">
      {!leads ? <Loading /> : null}
      {error ? <Note tone="error">{error}</Note> : null}
      {shown.map((l) => (
        <Link key={l.id} href={`${BASE}/leads?open=${encodeURIComponent(l.id)}`} className={ROW_LINK}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body-medium text-text-primary">{l.name || l.phone || 'Lead'}</span>
            <span className="truncate text-caption-1-regular text-text-secondary">
              {SOURCE_LABEL[l.source] || l.source || 'Unknown source'}
              {l.source_detail ? ` · ${l.source_detail}` : ''}
            </span>
          </span>
          {l.waitingTooLong ? (
            <Chip variant="caption" color="rose">Waiting 2h+</Chip>
          ) : l.followUpDue ? (
            <Chip variant="caption" color="yellow">Follow-up due</Chip>
          ) : (
            <Chip variant="caption" color="blue">New</Chip>
          )}
        </Link>
      ))}
      {leads && !leads.length && !error ? <Note>Nobody is waiting for a call.</Note> : null}
    </QueueCard>
  );
}

/** Requests from clients: the reschedule requests count the shell already fetched (nav counts). */
function Requests() {
  const shell = useShellNavCounts();
  const reschedules = shell?.counts?.rescheduleRequests;
  const known = typeof reschedules === 'number';
  return (
    <QueueCard title="Requests">
      <Link href={`${BASE}/rescheduling`} className={ROW_LINK}>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body-medium text-text-primary">Reschedule requests</span>
          <span className="text-caption-1-regular text-text-secondary">
            {known
              ? reschedules
                ? 'Clients asking to move a session within 24 hours'
                : 'No requests waiting'
              : 'Open Rescheduling to see them'}
          </span>
        </span>
        {known ? (
          <Chip variant="caption" color={reschedules ? 'orange' : 'neutral'}>
            {reschedules}
          </Chip>
        ) : null}
        <RiArrowRightSLine className="size-4 shrink-0 text-text-secondary" aria-hidden />
      </Link>
    </QueueCard>
  );
}

function OverdueTasks({ tasks, error }) {
  const shown = (tasks || []).slice(0, QUEUE_LIMITS.tasks);
  return (
    <QueueCard title="Overdue tasks" count={tasks ? tasks.length : null} href={`${BASE}/tasks`} linkLabel="Tasks">
      {!tasks ? <Loading /> : null}
      {error ? <Note tone="error">{error}</Note> : null}
      {shown.map((t) => (
        <Link key={t.id} href={`${BASE}/tasks?task=${encodeURIComponent(t.id)}`} className={ROW_LINK}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body-medium text-text-primary">{t.title}</span>
            <span className="truncate text-caption-1-regular text-text-destructive">
              Due {fmtDeadline(t)} · {t.claimedBy?.name || t.assignee?.name || 'Unassigned'}
            </span>
          </span>
        </Link>
      ))}
      {tasks && !tasks.length && !error ? <Note>Nothing overdue.</Note> : null}
    </QueueCard>
  );
}

/**
 * TodayQueue: the top of Home (D3 B). Today's sessions, sessions waiting to
 * be marked, leads to call, requests and overdue tasks; each row opens its
 * booking, client, lead or page. Data: useTodayData (shared with Operations
 * → Today), one GET /admin/sessions/all?status=pending for the marking list,
 * and the shell's nav counts for requests (no extra call).
 */
export default function TodayQueue() {
  const { sessions, leads, tasks, errors } = useTodayData({ tasks: true });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <SessionsToday sessions={sessions} error={errors.sessions} />
        <div className="flex min-w-0 flex-col gap-4">
          <NeedsMarking />
          <Requests />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <LeadsToCall leads={leads} error={errors.leads} />
        <OverdueTasks tasks={tasks} error={errors.tasks} />
      </div>
    </div>
  );
}
