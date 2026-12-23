'use client';

import { useMemo, useRef, useState } from 'react';
import {
  RiContactsBook2Line,
  RiEditLine,
  RiEyeLine,
  RiRefreshLine,
  RiStethoscopeLine,
  RiUserAddLine,
  RiUserFollowLine,
  RiUserUnfollowLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  TypedConfirmModal,
  clearHistoryCache,
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUndoable,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { useAuth } from '@/contexts/AuthContext';
import { peopleApi } from '@/lib/api/staff';
import { useNewPassword } from '@/components/admin/NewPassword';
import { EditPersonForm, LoginCreatedDialog, OnboardPersonForm } from './PeopleForms';
import PersonDrawer, { STAFF_RESOURCE } from './PersonDrawer';
import {
  CALENDAR,
  PEOPLE_CACHE,
  PEOPLE_ENDPOINT,
  PEOPLE_SCHEMA,
  PEOPLE_VIEWS_PAGE,
  PERSON_DRAWER_KEY,
  ROLE_COLOR,
  canOffboard,
  fetchPeople,
  filterPeople,
  findPerson,
  formatDay,
  peopleFilterConfig,
  teamNames,
  withActive,
} from './peopleData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;

function columns() {
  return [
    textColumn('name', 'Name', {
      className: 'min-w-56',
      format: (v, p) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">{p.email}</span>
        </span>
      ),
    }),
    textColumn('role', 'Role', {
      className: 'w-36',
      format: (v, p) =>
        p.active ? (
          <Chip variant="caption" color={ROLE_COLOR[v] || 'neutral'}>
            {p.roleLabel || v}
          </Chip>
        ) : (
          <Chip variant="caption" color="gray">
            Offboarded
          </Chip>
        ),
    }),
    textColumn('jobTitle', 'Job title', { className: 'min-w-36', format: (v) => v || muted('—') }),
    textColumn('teams', 'Teams', { className: 'min-w-36', format: (_v, p) => teamNames(p) || muted('No team') }),
    textColumn('startDate', 'Started', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
    textColumn('calendar', 'Calendar', {
      className: 'w-44',
      format: (v) =>
        v && CALENDAR[v] ? (
          <Chip variant="caption" color={CALENDAR[v].color}>
            {CALENDAR[v].label}
          </Chip>
        ) : null,
    }),
  ];
}

/**
 * PeoplePage: /admin/people and /hr (admin redesign Phase 5; was
 * components/hr/PeoplePage.jsx). Everyone who works at Koott, staff logins
 * and therapists, from GET /api/people (one request, the whole list; the
 * filters run in the browser). Filter panel with saved views, the person
 * drawer (`?person=<key>`; `?open=` becomes `?person=`), form drawers for
 * Onboard and Edit, a typed confirm for Offboard (with Undo, which
 * reactivates). PARITY.md maps the old page.
 *
 * therapistsHref: the Therapists page on this dashboard (/admin/therapists
 * or /hr/therapists), for "Onboard a therapist" and a therapist's drawer.
 * Must sit inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function PeoplePage({ therapistsHref = '/admin/therapists' }) {
  return (
    <BoardRoot>
      <PeopleBody therapistsHref={therapistsHref} />
    </BoardRoot>
  );
}

function PeopleBody({ therapistsHref }) {
  const { user } = useAuth();
  const f = useUrlFilters(PEOPLE_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(PERSON_DRAWER_KEY);
  useOpenParam(PERSON_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...PEOPLE_CACHE, fetchPeople);
  const all = data.data?.people;
  const roles = useMemo(() => data.data?.roles || [], [data.data]);
  const teams = useMemo(() => data.data?.teams || [], [data.data]);
  const rows = useMemo(() => filterPeople(all, f.params), [all, f.params]);
  const config = useMemo(() => peopleFilterConfig({ roles, teams }), [roles, teams]);
  const cols = useMemo(() => columns(), []);

  const person = findPerson(all, drawer.id);
  const { setData } = data;
  const patchPerson = (key, change) =>
    setData((d) => (d ? { ...d, people: d.people.map((p) => (p.key === key ? change(p) : p)) } : d));

  /* forms and dialogs */
  const [onboarding, setOnboarding] = useState(false);
  const [created, setCreated] = useState(null);
  const [editing, setEditing] = useState(null);
  const [offboarding, setOffboarding] = useState(null);
  const [historyTick, setHistoryTick] = useState(0);
  const newPassword = useNewPassword(user);
  const newPasswordFor = (p, press) => (p?.active ? newPassword.action(p, press) : null);

  // Offboard: the typed confirm runs it; Undo (15 s) reactivates the login.
  // Their moved tasks and the offboarding tasks stay; the toast says so.
  const runOffboard = useUndoable(
    (p) => peopleApi.offboard(p.type, p.id),
    (_result, p) => peopleApi.reactivate(p.type, p.id),
    {
      message: (r, p) => `${p.name} is offboarded. ${r?.tasksMoved ?? 0} open task(s) moved.`,
      apply: (p) => patchPerson(p.key, (x) => withActive(x, false)),
      rollback: (p) => patchPerson(p.key, (x) => withActive(x, true)),
      errorMessage: 'Couldn’t offboard them. Nothing was changed.',
      undoneMessage: 'Login back on. Moved tasks stay with their new owner.',
      undoErrorMessage: 'Couldn’t reactivate them.',
    },
  );

  const reactivate = async (p) => {
    patchPerson(p.key, (x) => withActive(x, true));
    try {
      await peopleApi.reactivate(p.type, p.id);
      toast.success(`${p.name} is active again.`);
    } catch (err) {
      patchPerson(p.key, (x) => withActive(x, false));
      toast.error(err?.message || 'Couldn’t reactivate them.');
    }
  };

  const clearAll = () => {
    f.reset();
    setTyped('');
  };

  const offboardName = offboarding?.name || '';

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">People</h1>
            <p className="text-body-regular text-text-secondary">
              Everyone who works at Koott: staff logins and therapists. Onboard, edit, offboard and reactivate.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <ButtonLink href={therapistsHref} variant="secondary" size="small" leadingIcon={RiStethoscopeLine}>
              Onboard a therapist
            </ButtonLink>
            <Button
              size="small"
              leadingIcon={RiUserAddLine}
              onClick={() => {
                setCreated(null);
                setOnboarding(true);
              }}
              disabled={!data.hasLoaded}
            >
              Onboard a team member
            </Button>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload people.'}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={config} filters={f} page={PEOPLE_VIEWS_PAGE} />
          <AdminTable
            aria-label="People"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={cols}
            getRowId={(p) => p.key}
            rowLabel={(p) => p.name}
            onRowClick={(p) => drawer.open(p.key)}
            primaryAction={(p) => ({ label: 'Edit', variant: 'secondary', onAction: () => setEditing(p) })}
            rowActions={(p) =>
              [
                { id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(p.key) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => setEditing(p) },
                newPasswordFor(p),
                canOffboard(p, user)
                  ? { id: 'offboard', label: 'Offboard…', icon: RiUserUnfollowLine, isDanger: true, onAction: () => setOffboarding(p) }
                  : null,
                p.active ? null : { id: 'reactivate', label: 'Reactivate', icon: RiUserFollowLine, onAction: () => reactivate(p) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search people" placeholder="Name, email or title" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={config} filters={f} page={PEOPLE_VIEWS_PAGE} />}
            exportUrl={`${PEOPLE_ENDPOINT}${f.query ? `?${f.query}` : ''}`}
            exportFileName="people.csv"
            noun="people"
            emptyIcon={RiContactsBook2Line}
            emptyMessage={f.activeCount || typed ? 'Nobody matches these filters.' : 'Nobody here yet.'}
            emptyActionLabel={f.activeCount || typed ? 'Clear filters' : undefined}
            onEmptyAction={f.activeCount || typed ? clearAll : undefined}
          />
        </div>
      </div>

      <PersonDrawer
        person={person}
        personId={drawer.id}
        roles={roles}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={data.isLoading && !data.hasLoaded}
        error={data.error}
        onRetry={data.reload}
        onEdit={setEditing}
        onOffboard={setOffboarding}
        onReactivate={reactivate}
        canOffboard={canOffboard(person, user)}
        moreActions={[newPasswordFor(person, 'onPress')]}
        therapistsHref={therapistsHref}
        historyKey={historyTick}
      />

      <OnboardPersonForm
        isOpen={onboarding}
        onClose={() => setOnboarding(false)}
        roles={roles}
        teams={teams}
        onSaved={(res, values) => {
          setCreated({ ...res, name: values.name, email: values.email });
          data.reload();
        }}
      />
      <LoginCreatedDialog
        created={created}
        onClose={() => setCreated(null)}
        onAnother={() => {
          setCreated(null);
          setOnboarding(true);
        }}
      />
      <EditPersonForm
        person={editing}
        onClose={() => setEditing(null)}
        roles={roles}
        teams={teams}
        onSaved={(res) => {
          const p = editing;
          if (res?.person) patchPerson(p.key, () => res.person);
          else data.reload();
          toast.success(`${p.name} saved.`);
          if (p.type === 'user') {
            clearHistoryCache(p.id, STAFF_RESOURCE);
            setHistoryTick((n) => n + 1);
          }
        }}
      />

      <TypedConfirmModal
        isOpen={Boolean(offboarding)}
        onOpenChange={(open) => {
          if (!open) setOffboarding(null);
        }}
        title="Offboard"
        description={
          offboarding
            ? `${offboardName}’s login stops working now. Their history stays, and their open tasks move to their team lead (or HR). Undo turns the login back on; moved tasks stay where they went.`
            : undefined
        }
        expectedText={offboardName}
        inputLabel={offboarding ? `Type “${offboardName}” to confirm` : undefined}
        confirmLabel="Offboard"
        pendingLabel="Offboarding…"
        onConfirm={async () => {
          const p = offboarding;
          await runOffboard(p);
          setOffboarding(null);
        }}
      />
      {newPassword.dialogs}
    </>
  );
}
