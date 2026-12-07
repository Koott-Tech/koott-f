'use client';

import { useMemo, useRef, useState } from 'react';
import {
  RiCheckboxCircleLine,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiIndeterminateCircleLine,
  RiRefreshLine,
  RiTicket2Line,
  RiUserAddLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  DetailDrawer,
  FilterPanel,
  FilterPanelButton,
  TypedConfirmModal,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useInfiniteList,
  useOpenParam,
  useUndoable,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import { EditRegistrationForm, RegisterTherapistForm } from './EventForms';
import {
  EVENTS_CACHE,
  EVENTS_SCHEMA,
  EVENTS_VIEWS_PAGE,
  PAGE_SIZE,
  REGISTRATION_DRAWER_KEY,
  apiParams,
  attendanceOf,
  clearEventsCache,
  confirmTextOf,
  eventOptions,
  eventTitle,
  eventsFilterConfig,
  exportUrlFor,
  fetchEvents,
  fetchRegistrationsPage,
  findRegistration,
  flattenEvents,
  formatWhen,
  isAttended,
  phoneText,
  registrationsApi,
  totalsOf,
  whatsappLink,
  withEdit,
} from './eventsData';

const LINK = 'break-all text-text-primary underline underline-offset-2';
const muted = (text) => <span className="text-text-tertiary">{text}</span>;
const nameOf = (r) => r?.full_name || r?.email || 'Registration';
/** Events listed in "By event" before "Show all". */
export const EVENTS_SHOWN = 6;

function AttendanceChip({ r }) {
  const a = attendanceOf(r.attendance_status);
  return (
    <Chip variant="caption" color={a.color}>
      {a.label}
    </Chip>
  );
}

const COLUMNS = [
  textColumn('full_name', 'Name', {
    className: 'min-w-52',
    format: (v, r) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-medium text-text-primary">{v || 'Unknown'}</span>
        <span className="truncate text-caption-1-regular text-text-secondary">{r.email || 'No email'}</span>
      </span>
    ),
  }),
  textColumn('event_title', 'Event', {
    className: 'min-w-48',
    format: (_v, r) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{eventTitle(r)}</span>
        <span className="truncate text-caption-1-regular text-text-secondary">{r.event_slug || '—'}</span>
      </span>
    ),
  }),
  textColumn('created_at', 'Registered', { className: 'w-44 whitespace-nowrap', format: (v) => formatWhen(v) || muted('—') }),
  textColumn('attendance_status', 'Attendance', { className: 'w-32 whitespace-nowrap', format: (_v, r) => <AttendanceChip r={r} /> }),
];

/** Registrations per event (the grouped answer); a click filters the table to that event. */
function ByEvent({ options, totals, selected, onPick }) {
  const [showAll, setShowAll] = useState(false);
  const list = options.filter((o) => o.count != null);
  if (!list.length) return null;
  const shown = showAll ? list : list.slice(0, EVENTS_SHOWN);
  return (
    <section aria-labelledby="events-by-event" className="flex min-w-0 flex-col gap-2 rounded-xl border border-border-button-default p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="events-by-event" className="text-body-medium text-text-primary">
          By event
        </h2>
        <span className="text-caption-1-medium text-text-secondary">
          {totals.registrations} registrations · {totals.attended} attended · {totals.events} events
        </span>
      </div>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((o) => (
          <li key={o.value} className="min-w-0">
            <button
              type="button"
              aria-pressed={selected === o.value}
              onClick={() => onPick(selected === o.value ? '' : o.value)}
              className={cx(
                'flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-background-primary-hover',
                selected === o.value && 'bg-accent-50 hover:bg-accent-50',
              )}
            >
              <span className="min-w-0 truncate text-body-regular text-text-primary">{o.label}</span>
              <span className="shrink-0 text-caption-1-medium text-text-secondary tabular-nums">
                {o.count} · {o.attended} attended
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.length > EVENTS_SHOWN ? (
        <Button variant="ghost" size="small" className="self-start" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${list.length}`}
        </Button>
      ) : null}
    </section>
  );
}

function RegistrationDrawer({ registration: r, registrationId, isOpen, onClose, isLoading, error, onRetry, onMark, onUnmark, onEdit, onDelete, pending }) {
  const wa = whatsappLink(r);
  const phone = phoneText(r);
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={r ? nameOf(r) : undefined}
      aria-label={r ? undefined : 'Registration'}
      subtitle={r ? eventTitle(r) : undefined}
      chips={r ? [{ id: 'attendance', label: attendanceOf(r.attendance_status).label, color: attendanceOf(r.attendance_status).color }] : null}
      primaryAction={r && !isAttended(r) ? { label: 'Mark attended', icon: RiCheckboxCircleLine, onPress: () => onMark(r), isPending: pending } : undefined}
      secondaryActions={r ? [{ id: 'edit', label: 'Edit', icon: RiEditLine, onPress: () => onEdit(r) }] : []}
      menuActions={
        r
          ? [
              isAttended(r) ? { id: 'unmark', label: 'Mark not attended', icon: RiIndeterminateCircleLine, onPress: () => onUnmark(r) } : null,
              { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(r) },
            ].filter(Boolean)
          : []
      }
      sections={
        r
          ? [
              {
                id: 'contact',
                title: 'Contact',
                content: (
                  <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2">
                    <dt className="text-text-secondary">Email</dt>
                    <dd className="min-w-0 break-all">
                      {r.email ? (
                        <a className={LINK} href={`mailto:${r.email}`}>
                          {r.email}
                        </a>
                      ) : (
                        muted('Not given')
                      )}
                    </dd>
                    <dt className="text-text-secondary">Phone</dt>
                    <dd>
                      {phone ? (
                        <a className={LINK} href={`tel:${phone.replace(/\s/g, '')}`}>
                          {phone}
                        </a>
                      ) : (
                        muted('Not given')
                      )}
                    </dd>
                    <dt className="text-text-secondary">WhatsApp</dt>
                    <dd>
                      {wa ? (
                        <a className={LINK} href={wa} target="_blank" rel="noreferrer">
                          {r.whatsapp_e164}
                        </a>
                      ) : (
                        muted('Not given')
                      )}
                    </dd>
                  </dl>
                ),
              },
              {
                id: 'registration',
                title: 'Registration',
                content: (
                  <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2">
                    <dt className="text-text-secondary">Event</dt>
                    <dd className="min-w-0 break-words">{eventTitle(r)}</dd>
                    <dt className="text-text-secondary">Event slug</dt>
                    <dd className="min-w-0 break-all">{r.event_slug || muted('—')}</dd>
                    <dt className="text-text-secondary">Registered</dt>
                    <dd>{formatWhen(r.created_at) || muted('—')}</dd>
                    <dt className="text-text-secondary">Join link</dt>
                    <dd className="min-w-0 break-all">
                      {r.session_join_url ? (
                        <a className={LINK} href={r.session_join_url} target="_blank" rel="noreferrer">
                          Open the session link
                        </a>
                      ) : (
                        muted('Not available')
                      )}
                    </dd>
                    <dt className="text-text-secondary">Attendance</dt>
                    <dd>{attendanceOf(r.attendance_status).label}</dd>
                  </dl>
                ),
              },
              {
                id: 'note',
                title: null,
                content: (
                  <p className="text-text-secondary">
                    Marking someone attended emails their certificate (when the event page has one). It goes once; marking them again later doesn’t send another.
                  </p>
                ),
              },
            ]
          : []
      }
      size="md"
      isLoading={!r && isLoading}
      error={!r && !isLoading && registrationId ? error || 'This registration isn’t on the list. It may have been deleted.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * EventsPage: /admin/events (admin redesign Phase 5; was the inline
 * app/admin/events/page.js). Event registrations from GET
 * /admin/event-registrations, paged (50 a page, more on scroll) with the
 * event, attendance and search filters sent to the server, so the CSV
 * matches the table. The grouped answer (once, kept 30 s) gives the Event
 * filter, the "By event" counts and the forms' event lists. The drawer
 * (`?registration=<id>`; `?open=` becomes `?registration=`) has the
 * contact and the join link. Mark attended runs at once with Undo (the same
 * update call with the old status); Delete asks for the name typed. Edit
 * and Register a therapist are form drawers. PARITY.md maps the old page.
 *
 * registerTherapists (default true): offer "Register a therapist". The
 * /marketing route turns it off: its therapist list (/admin/psychologists)
 * is admins only.
 * Must sit inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function EventsPage({ registerTherapists = true }) {
  return (
    <BoardRoot>
      <EventsBody registerTherapists={registerTherapists} />
    </BoardRoot>
  );
}

function EventsBody({ registerTherapists }) {
  const f = useUrlFilters(EVENTS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(REGISTRATION_DRAWER_KEY);
  useOpenParam(REGISTRATION_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const params = useMemo(() => apiParams(f.params), [f.params]);
  const list = useInfiniteList({ params, pageSize: PAGE_SIZE, fetchPage: fetchRegistrationsPage });
  const grouped = useCachedLoad(...EVENTS_CACHE, fetchEvents);
  const events = grouped.data?.events;
  const options = useMemo(() => eventOptions(events, list.rows), [events, list.rows]);
  const totals = useMemo(() => totalsOf(events), [events]);
  const config = useMemo(() => eventsFilterConfig(options), [options]);
  const everyone = useMemo(() => flattenEvents(events), [events]);

  const registration = findRegistration(list.rows, drawer.id) || findRegistration(everyone, drawer.id);

  const { setRows } = list;
  const { setData: setGrouped } = grouped;
  const patchRow = (id, change) => {
    setRows((rs) => rs.map((r) => (String(r.id) === String(id) ? { ...r, ...change } : r)));
    setGrouped((d) =>
      d
        ? {
            ...d,
            events: d.events.map((e) => ({
              ...e,
              registrations: (e.registrations || []).map((r) => (String(r.id) === String(id) ? { ...r, ...change } : r)),
            })),
          }
        : d,
    );
  };
  const current = (r) => findRegistration(list.rows, r.id) || findRegistration(everyone, r.id) || r;

  // Mark attended: Undo sets the old status back through the same update call.
  // The certificate email (sent by the server on the first "attended") stays sent.
  const [pendingId, setPendingId] = useState(null);
  const mark = useUndoable(
    (r) => registrationsApi.update(r.id, { attendance_status: 'attended' }),
    (_result, r, previous) => registrationsApi.update(r.id, { attendance_status: previous }),
    {
      message: (_res, r) => `${nameOf(r)} is marked attended.`,
      apply: (r) => patchRow(r.id, { attendance_status: 'attended' }),
      rollback: (r, previous) => patchRow(r.id, { attendance_status: previous }),
      errorMessage: 'Couldn’t mark the attendance. Nothing was changed.',
      undoneMessage: 'Attendance put back. A certificate already emailed stays sent.',
    },
  );
  const markAttended = async (r) => {
    const row = current(r);
    setPendingId(row.id);
    await mark(row, row.attendance_status || 'pending');
    setPendingId(null);
  };
  // Not attended has no Undo: setting "attended" again would email a second certificate.
  const markNotAttended = async (r) => {
    const row = current(r);
    patchRow(row.id, { attendance_status: 'pending' });
    try {
      await registrationsApi.update(row.id, { attendance_status: 'pending' });
      toast.success(`${nameOf(row)} is no longer marked attended.`);
    } catch (err) {
      patchRow(row.id, { attendance_status: row.attendance_status });
      toast.error('Couldn’t change the attendance. Nothing was changed.', { description: err?.message });
    }
  };

  const [editing, setEditing] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const remove = async () => {
    const r = deleting;
    try {
      await registrationsApi.remove(r.id);
      if (String(drawer.id) === String(r.id)) drawer.close();
      setRows((rs) => rs.filter((x) => String(x.id) !== String(r.id)));
      list.setTotal((t) => (typeof t === 'number' ? Math.max(0, t - 1) : t));
      setGrouped((d) =>
        d ? { ...d, events: d.events.map((e) => ({ ...e, registrations: (e.registrations || []).filter((x) => String(x.id) !== String(r.id)) })) } : d,
      );
      toast.success(`${nameOf(r)} is removed from ${eventTitle(r)}.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t delete the registration.');
    }
    setDeleting(null);
  };

  const filtered = f.activeCount || typed;
  const clearAll = () => {
    f.reset();
    setTyped('');
  };

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Event registrations</h1>
            <p className="text-body-regular text-text-secondary">
              Sign-ups from the event pages. Mark who attended to email their certificate; every registration is also a lead for Operations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiRefreshLine}
              onClick={() => {
                list.reload();
                grouped.reload();
              }}
              disabled={list.isLoading}
            >
              Refresh
            </Button>
            {registerTherapists ? (
              <Button size="small" leadingIcon={RiUserAddLine} onClick={() => setRegistering(true)}>
                Register a therapist
              </Button>
            ) : null}
          </div>
        </header>

        {grouped.error && !grouped.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {grouped.error.message || 'Couldn’t load the event list.'} The table still works; the Event filter lists only events on screen.
          </p>
        ) : null}

        <ByEvent options={options} totals={totals} selected={f.filters.event} onPick={(slug) => f.setFilter('event', slug)} />

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={config} filters={f} page={EVENTS_VIEWS_PAGE} />
          <AdminTable
            aria-label="Event registrations"
            className="min-w-0 flex-1"
            list={list}
            columns={COLUMNS}
            rowLabel={nameOf}
            onRowClick={(r) => drawer.open(r.id)}
            primaryAction={(r) =>
              isAttended(r) ? null : { label: 'Mark attended', variant: 'secondary', isDisabled: pendingId === r.id, onAction: () => markAttended(r) }
            }
            rowActions={(r) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(r.id) },
                isAttended(r)
                  ? { id: 'unmark', label: 'Mark not attended', icon: RiIndeterminateCircleLine, onAction: () => markNotAttended(r) }
                  : { id: 'mark', label: 'Mark attended', icon: RiCheckboxCircleLine, onAction: () => markAttended(r) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => setEditing(r) },
                { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(r) },
              ]
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search registrations" placeholder="Name, email or event slug" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={config} filters={f} page={EVENTS_VIEWS_PAGE} />}
            exportUrl={exportUrlFor(f.params)}
            exportFileName="event-registrations.csv"
            noun="registrations"
            emptyIcon={RiTicket2Line}
            emptyMessage={filtered ? 'No registrations match these filters.' : 'No registrations yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : undefined}
            onEmptyAction={filtered ? clearAll : undefined}
          />
        </div>
      </div>

      <RegistrationDrawer
        registration={registration}
        registrationId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={!registration && (list.isLoading || (grouped.isLoading && !grouped.hasLoaded))}
        error={grouped.error}
        onRetry={grouped.reload}
        onMark={markAttended}
        onUnmark={markNotAttended}
        onEdit={setEditing}
        onDelete={setDeleting}
        pending={Boolean(registration) && pendingId === registration.id}
      />

      <EditRegistrationForm
        registration={editing}
        events={options}
        onClose={() => setEditing(null)}
        onSaved={(body) => {
          const r = editing;
          patchRow(r.id, withEdit({}, body));
          if (body?.event_slug !== r.event_slug) {
            clearEventsCache();
            grouped.reload();
          }
          toast.success(`${body?.full_name || nameOf(r)} saved.`);
        }}
      />

      {registerTherapists && registering ? (
        <RegisterTherapistForm
          isOpen
          events={options}
          onClose={() => setRegistering(false)}
          onSaved={(res) => {
            clearEventsCache();
            list.reload();
            grouped.reload();
            toast.success(`${res?.body?.full_name || 'The therapist'} is registered for ${res?.body?.event_title || 'the event'}.`);
          }}
        />
      ) : null}

      <TypedConfirmModal
        isOpen={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete registration"
        description={deleting ? `Remove ${nameOf(deleting)} from ${eventTitle(deleting)}? This can’t be undone.` : undefined}
        expectedText={deleting ? confirmTextOf(deleting) : ''}
        inputLabel={deleting ? `Type “${confirmTextOf(deleting)}” to confirm` : undefined}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
