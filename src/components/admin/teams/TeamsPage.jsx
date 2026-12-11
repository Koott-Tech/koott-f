'use client';

import { useMemo, useRef, useState } from 'react';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiEyeLine, RiOrganizationChart, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  TypedConfirmModal,
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUndoable,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { usePeople } from '@/components/tasks/taskUi';
import { teamsApi } from '@/lib/api/staff';
import TeamDrawer from './TeamDrawer';
import { TeamForm } from './TeamForms';
import {
  TEAMS_CACHE,
  TEAMS_ENDPOINT,
  TEAMS_FILTERS,
  TEAMS_SCHEMA,
  TEAMS_VIEWS_PAGE,
  TEAM_DRAWER_KEY,
  fetchTeams,
  filterTeams,
  isSystemTeam,
  memberSummary,
  withMember,
  withoutMember,
} from './teamsData';

const same = (a, b) => String(a) === String(b);
const muted = (text) => <span className="text-text-tertiary">{text}</span>;

function columns() {
  return [
    textColumn('name', 'Team', {
      className: 'min-w-52',
      format: (v, t) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v}</span>
          {t.description ? <span className="truncate text-caption-1-regular text-text-secondary">{t.description}</span> : null}
        </span>
      ),
    }),
    textColumn('lead', 'Lead', { className: 'min-w-36', format: (v) => v?.name || muted('None yet') }),
    textColumn('members', 'Members', {
      className: 'min-w-56',
      format: (v, t) =>
        (v || []).length ? (
          <span className="flex min-w-0 flex-col">
            <span className="text-body-medium tabular-nums">{v.length}</span>
            <span className="truncate text-caption-1-regular text-text-secondary">{memberSummary(t)}</span>
          </span>
        ) : (
          muted('No members yet')
        ),
    }),
    textColumn('kind', 'Tasks', {
      className: 'w-44',
      format: (_v, t) =>
        isSystemTeam(t) ? (
          <Chip variant="caption" color="blue">
            Gets automatic tasks
          </Chip>
        ) : null,
    }),
  ];
}

/**
 * TeamsPage: /admin/teams and /hr/teams (admin redesign Phase 5; was
 * components/hr/TeamsPage.jsx). Every team from GET /api/teams (one
 * request, the whole list; the filters run in the browser), the filter
 * panel with saved views, the team drawer (`?team=<id>`; `?open=` becomes
 * `?team=`) where members are added and removed (each with Undo), New team
 * and Edit as form drawers, and a typed confirm for Delete. PARITY.md maps
 * the old page. Must sit inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function TeamsPage() {
  return (
    <BoardRoot>
      <TeamsBody />
    </BoardRoot>
  );
}

function TeamsBody() {
  const f = useUrlFilters(TEAMS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(TEAM_DRAWER_KEY);
  useOpenParam(TEAM_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...TEAMS_CACHE, fetchTeams);
  const all = data.data?.teams;
  const rows = useMemo(() => filterTeams(all, f.params), [all, f.params]);
  const cols = useMemo(() => columns(), []);
  // People for the lead and member pickers: the Tasks people list (one
  // request, kept for the visit and shared with the Tasks pages).
  const { people, loaded: peopleLoaded } = usePeople();

  const team = drawer.id ? ((all || []).find((t) => same(t.id, drawer.id)) ?? null) : null;
  const { setData } = data;
  const patchTeam = (id, change) => setData((d) => (d ? { ...d, teams: d.teams.map((t) => (same(t.id, id) ? change(t) : t)) } : d));

  /* forms and dialogs */
  const [editing, setEditing] = useState(null); // { team } ; team null = new
  const [deleting, setDeleting] = useState(null);

  const addMember = useUndoable(
    (t, person) => teamsApi.addMember(t.id, person.key),
    (_r, t, person) => teamsApi.removeMember(t.id, person.key),
    {
      message: (_r, t, person) => `${person.name} added to ${t.name}.`,
      apply: (t, person) => patchTeam(t.id, (x) => withMember(x, person)),
      rollback: (t, person) => patchTeam(t.id, (x) => withoutMember(x, person.key)),
      errorMessage: 'Couldn’t add them. Nothing was changed.',
    },
  );

  // Removing the lead also clears the lead (the server does), so Undo puts
  // both back: the member, then the lead.
  const removeMember = useUndoable(
    (t, m) => teamsApi.removeMember(t.id, m.key),
    async (_r, t, m) => {
      await teamsApi.addMember(t.id, m.key);
      if (t.lead?.key === m.key) await teamsApi.update(t.id, { lead: m.key });
    },
    {
      message: (_r, t, m) => `${m.name} removed from ${t.name}.`,
      apply: (t, m) => patchTeam(t.id, (x) => withoutMember(x, m.key)),
      rollback: (t, m) => patchTeam(t.id, (x) => ({ ...withMember(x, m), lead: t.lead })),
      errorMessage: 'Couldn’t remove them. Nothing was changed.',
    },
  );

  const remove = async () => {
    const t = deleting;
    try {
      await teamsApi.remove(t.id);
      if (same(drawer.id, t.id)) drawer.close();
      setData((d) => (d ? { ...d, teams: d.teams.filter((x) => !same(x.id, t.id)) } : d));
      toast.success(`The ${t.name} team is deleted. Its people stay.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t delete the team.');
    }
    setDeleting(null);
  };

  const clearAll = () => {
    f.reset();
    setTyped('');
  };
  const filtered = f.activeCount || typed;

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Teams</h1>
            <p className="text-body-regular text-text-secondary">
              Teams with their members and lead. Tasks can be given to a whole team; automatic tasks go to Operations, HR, Marketing, Finance
              and Developers by name.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={() => setEditing({ team: null })}>
              New team
            </Button>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the teams.'}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={TEAMS_FILTERS} filters={f} page={TEAMS_VIEWS_PAGE} />
          <AdminTable
            aria-label="Teams"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={cols}
            rowLabel={(t) => t.name}
            onRowClick={(t) => drawer.open(t.id)}
            primaryAction={(t) => ({ label: 'Edit', variant: 'secondary', onAction: () => setEditing({ team: t }) })}
            rowActions={(t) =>
              [
                { id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(t.id) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => setEditing({ team: t }) },
                isSystemTeam(t) ? null : { id: 'delete', label: 'Delete team…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(t) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search teams" placeholder="Team, lead or member" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={TEAMS_FILTERS} filters={f} page={TEAMS_VIEWS_PAGE} />}
            exportUrl={`${TEAMS_ENDPOINT}${f.query ? `?${f.query}` : ''}`}
            exportFileName="teams.csv"
            noun="teams"
            emptyIcon={RiOrganizationChart}
            emptyMessage={filtered ? 'No teams match these filters.' : 'No teams yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : 'New team'}
            onEmptyAction={filtered ? clearAll : () => setEditing({ team: null })}
          />
        </div>
      </div>

      <TeamDrawer
        team={team}
        teamId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={data.isLoading && !data.hasLoaded}
        error={data.error}
        onRetry={data.reload}
        people={people}
        peopleLoading={!peopleLoaded}
        onEdit={(t) => setEditing({ team: t })}
        onDelete={setDeleting}
        onAddMember={addMember}
        onRemoveMember={removeMember}
      />

      <TeamForm
        isOpen={Boolean(editing)}
        team={editing?.team ?? null}
        onClose={() => setEditing(null)}
        people={people}
        peopleLoading={!peopleLoaded}
        onSaved={() => {
          toast.success(editing?.team ? 'Team saved.' : 'Team created.');
          // The answer has no members or lead name: ask for the list again.
          data.reload();
        }}
      />

      <TypedConfirmModal
        isOpen={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete team"
        description={deleting ? `Delete the ${deleting.name} team? People stay; only the team goes. A team with open tasks can’t be deleted.` : undefined}
        expectedText={deleting?.name || ''}
        inputLabel={deleting ? `Type “${deleting.name}” to confirm` : undefined}
        confirmLabel="Delete team"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
