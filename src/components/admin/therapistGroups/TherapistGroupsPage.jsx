'use client';

import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiLayoutGridLine, RiTeamLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  EmptyState,
  FilterPanel,
  FilterPanelButton,
  TypedConfirmModal,
  clearHistoryCache,
  selectColumn,
  textColumn,
  useDebouncedValue,
  useUrlFilters,
} from '@/components/admin/kit';
import { adminApi } from '@/lib/backendApi';
import { GroupForm, ListingPatternForm, Swatch } from './GroupForms';
import GroupsReport from './GroupsReport';
import {
  clearTherapistCaches,
  filterMembers,
  loadListingPattern,
  loadTherapistGroups,
  memberCounts,
  memberRows,
  messageOf,
  nextFree,
  useLoader,
} from './groupsData';

const NO_GROUP = 'none';
const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

/** The members table's URL filters (no saved views: three simple filters). */
export const MEMBER_SCHEMA = {
  q: { type: 'text' },
  group: { type: 'single' },
  status: { type: 'multi', values: STATUS_OPTIONS.map((o) => o.value) },
};

const loadGroupsByKey = (_key, opts) => loadTherapistGroups(opts);
const loadPatternByKey = (_key, opts) => loadListingPattern(opts);

/**
 * TherapistGroupsPage: /admin/therapist-groups and /hr/therapist-groups
 * (admin redesign S3.5; was TherapistGroupsManager, ListingPatternEditor
 * and TherapistGroupsReport). Groups as cards (new / edit in a form drawer,
 * delete with a typed confirm), the members table (inline group with Undo),
 * the booking-page order (edit in a form drawer, preview on the page) and
 * the group report. PARITY.md maps the old page. Must sit inside <Suspense>
 * (it reads the URL); wraps itself in its own BoardRoot.
 */
export default function TherapistGroupsPage() {
  return (
    <BoardRoot>
      <GroupsBody />
    </BoardRoot>
  );
}

function GroupsBody() {
  const groupsLoad = useLoader(loadGroupsByKey, 'groups');
  const patternLoad = useLoader(loadPatternByKey, 'pattern');
  const data = groupsLoad.data;
  const ready = data ? data.ready : true;
  const groups = useMemo(() => data?.groups || [], [data]);

  /* members: rows from the groups list, patched by inline moves */
  const [patches, setPatches] = useState({});
  const members = useMemo(() => memberRows(data).map((r) => (patches[r.id] ? { ...r, ...patches[r.id] } : r)), [data, patches]);
  const counts = useMemo(() => memberCounts(members), [members]);

  const f = useUrlFilters(MEMBER_SCHEMA);
  const [typed, setTyped] = useState(f.filters.q);
  const debounced = useDebouncedValue(typed, 300);
  const { setFilters } = f;
  useEffect(() => {
    setFilters((prev) => (prev.q === debounced ? {} : { q: debounced }));
  }, [debounced, setFilters]);
  const [seenQ, setSeenQ] = useState(f.filters.q);
  if (f.filters.q !== seenQ) {
    setSeenQ(f.filters.q);
    if (f.filters.q !== debounced) setTyped(f.filters.q);
  }
  const searchBox = useRef(null);
  const shown = useMemo(() => filterMembers(members, f.params), [members, f.params]);

  /* what changed since the report and the preview loaded */
  const [reportStale, setReportStale] = useState(false);
  const [patternStale, setPatternStale] = useState(false);

  const reloadGroups = useCallback(() => {
    clearTherapistCaches('groups');
    clearTherapistCaches('summary');
    setPatches({});
    groupsLoad.reload();
  }, [groupsLoad]);
  const reloadPattern = useCallback(() => {
    clearTherapistCaches('pattern');
    patternLoad.reload();
    setPatternStale(false);
  }, [patternLoad]);

  const membersRowsRef = useRef(members);
  useInsertionEffect(() => {
    membersRowsRef.current = members;
  });
  const list = {
    rows: shown,
    total: shown.length,
    isLoading: groupsLoad.isLoading && !data,
    isLoadingMore: false,
    error: groupsLoad.error,
    hasMore: false,
    loadMore: () => {},
    reload: reloadGroups,
    setRows: (updater) => {
      const before = membersRowsRef.current;
      const after = typeof updater === 'function' ? updater(before) : updater;
      after.forEach((r, i) => {
        if (r !== before[i]) setPatches((all) => ({ ...all, [r.id]: { groupId: r.groupId } }));
      });
    },
  };

  const moveMember = useCallback(async (row, groupId) => {
    const res = await adminApi.setTherapistGroup(row.id, groupId);
    if (res && res.success === false) throw new Error(res.message || 'Couldn’t move the therapist.');
    clearTherapistCaches('groups');
    clearTherapistCaches('groupsReport');
    clearHistoryCache(row.id);
    setReportStale(true);
    setPatternStale(true);
    return res;
  }, []);

  const cols = useMemo(
    () => [
      textColumn('name', 'Therapist', {
        className: 'min-w-56',
        format: (_v, r) => (
          <span className="flex min-w-0 flex-col">
            <span className="text-body-medium text-text-primary">{r.name || '—'}</span>
            <span className="truncate text-caption-1-regular text-text-secondary">{r.designation || '—'}</span>
          </span>
        ),
      }),
      textColumn('active', 'Status', {
        className: 'w-28',
        format: (v) => (
          <Chip variant="caption" color={v ? 'lime' : 'gray'}>
            {v ? 'Active' : 'Inactive'}
          </Chip>
        ),
      }),
      selectColumn({
        key: 'groupId',
        id: 'group',
        header: 'Group',
        className: 'w-52',
        options: [{ id: NO_GROUP, label: 'No group' }, ...groups.map((g) => ({ id: String(g.id), label: g.name }))],
        getValue: (r) => r.groupId || NO_GROUP,
        setValue: (r, value) => ({ ...r, groupId: value === NO_GROUP ? null : String(value) }),
        isDisabled: () => !ready,
        onChange: (r, value) => moveMember(r, value === NO_GROUP ? null : value),
        message: (r, value) =>
          value === NO_GROUP ? `${r.name} has no group now.` : `${r.name} moved to ${groups.find((g) => String(g.id) === String(value))?.name || 'the group'}.`,
      }),
    ],
    [groups, ready, moveMember],
  );

  const config = useMemo(
    () => [
      {
        key: 'group',
        label: 'Group',
        type: 'select',
        placeholder: 'Any group',
        options: [...groups.map((g) => ({ value: String(g.id), label: g.name })), { value: NO_GROUP, label: 'No group' }],
      },
      { key: 'status', label: 'Status', type: 'checkboxes', options: STATUS_OPTIONS },
    ],
    [groups],
  );

  /* forms */
  const [groupForm, setGroupForm] = useState(null); // { group: null | group }
  const [deleting, setDeleting] = useState(null);
  const [patternOpen, setPatternOpen] = useState(false);
  const pattern = patternLoad.data;
  const groupById = useMemo(() => new Map(groups.map((g) => [String(g.id), g])), [groups]);

  const afterGroupChange = (res, fallback) => {
    toast.success(messageOf(res, fallback));
    reloadGroups();
    reloadPattern();
    clearTherapistCaches('groupsReport');
    setReportStale(true);
  };

  const search = (
    <div ref={searchBox}>
      <SearchField aria-label="Search therapists" placeholder="Name or designation" size="small" value={typed} onChange={setTyped} />
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-8 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Therapist groups</h1>
            <p className="text-body-regular text-text-secondary">
              Put each therapist in one group (A, B, C …) for the group report and the booking-page order. Internal only: finance sees the
              report read-only, and clients never see groups.
            </p>
          </div>
          <Button size="small" leadingIcon={RiAddLine} disabled={!ready || !data} onClick={() => setGroupForm({ group: null })}>
            New group
          </Button>
        </header>

        {data && !ready ? (
          <p className="rounded-xl bg-status-yellow-background px-3 py-2 text-body-regular text-status-yellow-text">{data.message}</p>
        ) : null}

        {/* Groups */}
        <section aria-labelledby="groups-title" className="flex flex-col gap-3">
          <h2 id="groups-title" className="text-title-3-semibold text-text-primary">
            Groups
          </h2>
          {!data && groupsLoad.isLoading ? (
            <div role="status" aria-label="Loading">
              <SkeletonText lines={3} />
            </div>
          ) : groupsLoad.error && !data ? (
            <EmptyState message="Couldn’t load the groups." actionLabel="Try again" onAction={groupsLoad.reload} />
          ) : groups.length === 0 ? (
            ready ? (
              <EmptyState icon={RiTeamLine} message="No groups yet." actionLabel="New group" onAction={() => setGroupForm({ group: null })} />
            ) : null
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {groups.map((g) => {
                const n = counts[String(g.id)] || 0;
                return (
                  <li
                    key={g.id}
                    className="flex items-center gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3"
                  >
                    <Swatch color={g.color} size={20} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body-medium text-text-primary">{g.name}</span>
                      <button
                        type="button"
                        className="self-start text-caption-1-regular text-text-secondary underline-offset-2 hover:underline"
                        onClick={() => f.setFilter('group', String(g.id))}
                      >
                        {n} therapist{n === 1 ? '' : 's'}
                      </button>
                    </div>
                    <IconButton icon={RiEditLine} size="small" aria-label={`Edit ${g.name}`} onClick={() => setGroupForm({ group: g })} />
                    <IconButton icon={RiDeleteBinLine} size="small" aria-label={`Delete ${g.name}`} onClick={() => setDeleting(g)} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Members */}
        <section aria-labelledby="members-title" className="flex flex-col gap-3">
          <h2 id="members-title" className="text-title-3-semibold text-text-primary">
            Therapists
          </h2>
          <div className="flex items-start gap-4">
            <FilterPanel config={config} filters={f} title="Filters" />
            <AdminTable
              aria-label="Therapists and their groups"
              className="min-w-0 flex-1"
              list={list}
              columns={cols}
              rowLabel={(r) => r.name}
              onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
              search={search}
              toolbar={<FilterPanelButton config={config} filters={f} />}
              noun="therapists"
              maxHeight="480px"
              emptyIcon={RiTeamLine}
              emptyMessage={f.activeCount ? 'No therapists match.' : 'No therapists yet.'}
              emptyActionLabel={f.activeCount ? 'Clear filters' : undefined}
              onEmptyAction={
                f.activeCount
                  ? () => {
                      f.reset();
                      setTyped('');
                    }
                  : undefined
              }
            />
          </div>
        </section>

        {/* Booking-page order */}
        <section aria-labelledby="order-title" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 id="order-title" className="text-title-3-semibold text-text-primary">
                Booking-page order
              </h2>
              <p className="text-body-regular text-text-secondary">
                Card order by group on /book-malayali-psychologists. Each card shows that group’s therapist with the soonest free slot.
              </p>
            </div>
            <Button variant="secondary" size="small" leadingIcon={RiLayoutGridLine} disabled={!pattern || !ready} onClick={() => setPatternOpen(true)}>
              Edit order
            </Button>
          </div>
          {!ready ? (
            <p className="text-body-regular text-text-secondary">
              Groups need the database update first. Until then the page shows the soonest-available therapists first.
            </p>
          ) : null}
          {patternLoad.error && !pattern ? (
            <EmptyState message="Couldn’t load the booking-page order." actionLabel="Try again" onAction={patternLoad.reload} />
          ) : !pattern ? (
            <div role="status" aria-label="Loading">
              <SkeletonText lines={3} />
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <div className="flex flex-col gap-2 rounded-2xl border border-border-button-default bg-background-primary-default p-3">
                <h3 className="text-caption-1-medium text-text-secondary uppercase">Pattern</h3>
                {pattern.pattern.length ? (
                  <ol className="flex flex-wrap gap-1.5">
                    {pattern.pattern.map((gid, i) => (
                      <li
                        key={`${i}-${gid}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border-button-default px-2 py-1 text-caption-1-medium text-text-primary"
                      >
                        <span className="text-text-secondary">{i + 1}</span>
                        <Swatch color={groupById.get(String(gid))?.color} size={10} />
                        {groupById.get(String(gid))?.name || '(deleted group)'}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-body-regular text-text-secondary">No pattern: the soonest-available therapists come first.</p>
                )}
                <p className="text-caption-1-regular text-text-secondary">
                  {pattern.repeat ? 'Repeats down the page.' : 'Used once, then by availability.'}
                </p>
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-border-button-default bg-background-primary-default p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-caption-1-medium text-text-secondary uppercase">What the page shows now</h3>
                  {patternStale ? (
                    <Button variant="ghost" size="xs" onClick={reloadPattern}>
                      Groups changed: refresh
                    </Button>
                  ) : null}
                </div>
                <ol className="flex max-h-[420px] flex-col gap-1 overflow-y-auto" aria-label="Booking page preview">
                  {(pattern.preview?.cards || []).map((c) => (
                    <li key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-body-regular odd:bg-background-secondary-default">
                      <span className="w-6 shrink-0 text-end text-caption-1-regular text-text-tertiary">{c.position}</span>
                      <Swatch color={c.groupColor} size={10} />
                      <span className="min-w-0 flex-1 truncate text-text-primary">
                        {c.name}
                        <span className="ml-1.5 text-caption-1-regular text-text-secondary">
                          {c.groupName || 'Ungrouped'}
                          {c.fromPattern ? '' : ' · by availability'}
                        </span>
                      </span>
                      <span className="shrink-0 text-caption-1-regular text-text-secondary">{nextFree(c.nextAvailableAt)}</span>
                    </li>
                  ))}
                  {!pattern.preview?.cards?.length ? (
                    <li className="px-2 py-4 text-center text-body-regular text-text-secondary">No active therapists.</li>
                  ) : null}
                </ol>
              </div>
            </div>
          )}
        </section>

        <GroupsReport stale={reportStale} onRefreshed={() => setReportStale(false)} />
      </div>

      <GroupForm
        isOpen={Boolean(groupForm)}
        onClose={() => setGroupForm(null)}
        group={groupForm?.group ?? null}
        groups={groups}
        onSaved={(res) => afterGroupChange(res, groupForm?.group ? 'Group saved.' : 'Group created.')}
      />
      <ListingPatternForm
        isOpen={patternOpen}
        onClose={() => setPatternOpen(false)}
        groups={groups}
        pattern={pattern?.pattern || []}
        repeat={pattern?.repeat !== false}
        onSaved={(res) => {
          toast.success(res?.message || 'Order saved.');
          reloadPattern();
        }}
      />
      <TypedConfirmModal
        isOpen={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete “${deleting.name}”?` : 'Delete group?'}
        description={
          deleting
            ? `${counts[String(deleting.id)] ? `Its ${counts[String(deleting.id)]} therapist(s) become ungrouped. ` : ''}Type the group’s name to confirm.`
            : undefined
        }
        expectedText={deleting?.name || ''}
        inputLabel="Group name"
        confirmLabel="Delete group"
        pendingLabel="Deleting…"
        onConfirm={async () => {
          const g = deleting;
          try {
            const res = await adminApi.deleteTherapistGroup(g.id);
            if (res && res.success === false) throw new Error(res.message || 'Couldn’t delete the group.');
            setDeleting(null);
            afterGroupChange(res, 'Group deleted.');
          } catch (err) {
            toast.error(err?.message || 'Couldn’t delete the group.');
            throw err;
          }
        }}
      />
    </>
  );
}
