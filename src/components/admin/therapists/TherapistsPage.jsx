'use client';

import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  RiCalendarEventLine,
  RiEditLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiMoneyRupeeCircleLine,
  RiRefreshLine,
  RiStethoscopeLine,
  RiTimeLine,
  RiUserAddLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  clearHistoryCache,
  selectColumn,
  textColumn,
  useDebouncedValue,
  useDrawerParam,
  useUrlFilters,
} from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { TempPasswordDialog, useNewPassword } from '@/components/admin/NewPassword';
import { useOptionalAuth } from '@/contexts/AuthContext';
import TherapistDrawer, { TherapistPhoto } from './TherapistDrawer';
import {
  AddTherapistForm,
  BlockTimeForm,
  HoursResultDialog,
  PricingForm,
  TherapistProfileForm,
  WorkingHoursForm,
} from './TherapistForms';
import { NO_GROUP, applyFilters, filterConfig, makeSchema, summaryParams } from './therapistFilters';
import { savedNote } from './profileForm';
import { formatDay, tempPasswordOf, therapistName } from './therapistFormat';
import useTherapistsData, { clearTherapistCaches } from './therapistsData';

const SAVED_VIEWS_PAGE = 'therapists';
/** The drawer's URL key: ?therapist=<psychologist id>. */
export const THERAPIST_DRAWER_KEY = 'therapist';

const same = (a, b) => String(a) === String(b);
const noop = () => {};

/* --------------------------------------------------------------- columns */

function columns({ groups, groupsReady, onGroup }) {
  const cols = [
    textColumn('name', 'Therapist', {
      className: 'min-w-60',
      format: (_v, row) => (
        <span className="flex min-w-0 items-center gap-3">
          <TherapistPhoto row={row} size={36} />
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5 text-body-medium text-text-primary">
              <span className="truncate">{therapistName(row)}</span>
              {row.duplicate ? (
                <Chip variant="caption" color="yellow">
                  Possible duplicate
                </Chip>
              ) : null}
            </span>
            <span className="truncate text-caption-1-regular text-text-secondary">{[row.email, row.phone].filter(Boolean).join(' · ') || '—'}</span>
          </span>
        </span>
      ),
    }),
    textColumn('designation', 'Designation', { className: 'min-w-36' }),
  ];
  if (groupsReady) {
    cols.push(
      selectColumn({
        key: 'groupId',
        id: 'group',
        header: 'Group',
        className: 'w-44',
        options: [{ id: NO_GROUP, label: 'No group' }, ...groups.map((g) => ({ id: String(g.id), label: g.name }))],
        getValue: (row) => (row.groupId ? String(row.groupId) : NO_GROUP),
        setValue: (row, value) => ({ ...row, groupId: value === NO_GROUP ? null : value }),
        isDisabled: (row) => !row.linked,
        onChange: (row, value) => onGroup(row, value === NO_GROUP ? null : value),
        message: (row, value) =>
          value === NO_GROUP
            ? `${therapistName(row)} has no group now.`
            : `${therapistName(row)} moved to ${groups.find((g) => same(g.id, value))?.name || 'the group'}.`,
      }),
    );
  }
  cols.push(
    textColumn('calendar', 'Calendar', {
      className: 'w-32',
      format: (v) =>
        v ? (
          <Chip variant="caption" color="blue">
            Synced
          </Chip>
        ) : (
          <Chip variant="caption" color="neutral">
            Not synced
          </Chip>
        ),
    }),
  );
  if (groupsReady) {
    cols.push(
      textColumn('active', 'Status', {
        className: 'w-28',
        format: (v) =>
          v === false ? (
            <Chip variant="caption" color="gray">
              Inactive
            </Chip>
          ) : (
            <Chip variant="caption" color="lime">
              Active
            </Chip>
          ),
      }),
    );
  }
  cols.push(
    textColumn('bookingsCount', 'Bookings', {
      className: 'w-24 text-end tabular-nums',
      format: (v) => v || 0,
    }),
    textColumn('latestBookingAt', 'Last booking', {
      className: 'w-32 whitespace-nowrap text-text-secondary',
      format: (v) => formatDay(v) || <span className="text-text-tertiary">—</span>,
    }),
  );
  return cols;
}

/* ------------------------------------------------------------------ page */

/** The notice after a save. What koott-b adds to it stays until it is closed: a plan that was left out must not be missed. */
function tellSaved(title, res) {
  const note = savedNote(res);
  if (note) toast.success(title, { description: note, duration: Infinity });
  else toast.success(title);
}

/**
 * TherapistsPage: /admin/therapists and /hr/therapists (admin redesign
 * S3.5; was app/admin/therapists/page.js with its modals). A table of every
 * therapist (one request for the range, filtered in the browser), the
 * filter panel with saved views, and the therapist drawer (`?therapist=`;
 * `?open=<id>` from ⌘K becomes `?therapist=`). Forms open as form drawers.
 * PARITY.md maps the old page. Must sit inside <Suspense> (it reads the
 * URL); wraps itself in its own BoardRoot.
 */
export default function TherapistsPage() {
  return (
    <BoardRoot>
      <TherapistsBody />
    </BoardRoot>
  );
}

function TherapistsBody() {
  const [schema] = useState(() => makeSchema());
  const f = useUrlFilters(schema);
  const drawer = useDrawerParam(THERAPIST_DRAWER_KEY);

  /* search: typed locally, debounced into the URL */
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

  /* data: one summary request per range, the groups once (both cached 30 s) */
  const apiParams = useMemo(() => summaryParams(f.params), [f.params]);
  const data = useTherapistsData(apiParams);
  const { rows: allRows, groups, groupsReady, patchRow, reload, reloadGroups } = data;
  const rows = useMemo(() => applyFilters(allRows, f.params), [allRows, f.params]);
  const duplicateCount = useMemo(() => allRows.filter((r) => r.duplicate).length, [allRows]);

  const rowsRef = useRef(allRows);
  useInsertionEffect(() => {
    rowsRef.current = allRows;
  });
  const list = useMemo(
    () => ({
      rows,
      total: rows.length,
      isLoading: data.isLoading && allRows.length === 0,
      isLoadingMore: false,
      error: data.error,
      hasMore: false,
      loadMore: noop,
      reload,
      // Inline edits patch the loaded rows (and roll back the same way).
      setRows: (updater) => {
        const before = rowsRef.current;
        const after = typeof updater === 'function' ? updater(before) : updater;
        after.forEach((r, i) => {
          if (r !== before[i]) patchRow(r.id, { groupId: r.groupId });
        });
      },
    }),
    [rows, data.isLoading, data.error, allRows.length, reload, patchRow],
  );

  /* ?open=<id> → ?therapist=<id> */
  const searchParams = useSearchParams();
  const { open: openDrawer } = drawer;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const open = qs.get('open');
    if (!open) return;
    qs.delete('open');
    qs.set(THERAPIST_DRAWER_KEY, open);
    window.history.replaceState(null, '', `${window.location.pathname}?${qs.toString()}${window.location.hash}`);
    openDrawer(open);
  }, [searchParams, openDrawer]);

  const drawerRow = drawer.id ? (allRows.find((r) => same(r.id, drawer.id)) ?? null) : null;
  const drawerLoading = Boolean(drawer.id) && !drawerRow && data.isLoading;
  const drawerError = drawer.id && !drawerRow && !data.isLoading ? data.error || 'This therapist isn’t in the list.' : null;

  /* forms (over the drawer) */
  const [adding, setAdding] = useState(false);
  const [editFor, setEditFor] = useState(null);
  const [hoursFor, setHoursFor] = useState(null);
  const [blockFor, setBlockFor] = useState(null);
  const [pricingFor, setPricingFor] = useState(null);
  const [password, setPassword] = useState(null); // { value, email }
  const newPassword = useNewPassword(useOptionalAuth()?.user);
  const newPasswordFor = (row, press) =>
    row?.linked && row.active !== false ? newPassword.action({ type: 'psychologist', id: row.id, name: therapistName(row) }, press) : null;
  const [hoursResult, setHoursResult] = useState(null);
  const [refresh, setRefresh] = useState({ hours: 0, blocks: 0, pricing: 0 });
  const bump = (k) => setRefresh((r) => ({ ...r, [k]: r[k] + 1 }));

  const reloadAll = useCallback(() => {
    clearTherapistCaches('summary');
    clearTherapistCaches('groups');
    reload();
  }, [reload]);
  /** After a save of the profile, whole or in part: the next open of the form reads everything again. */
  const readProfileAgain = () => {
    if (editFor?.id) {
      clearHistoryCache(editFor.id);
      clearTherapistCaches('extras', editFor.id);
    }
    clearTherapistCaches('psychologists');
    reloadAll();
  };

  const setGroup = useCallback(
    async (row, groupId) => {
      const res = await adminApi.setTherapistGroup(row.id, groupId);
      if (res && res.success === false) throw new Error(res.message || 'Couldn’t move the therapist.');
      clearTherapistCaches('groups');
      clearHistoryCache(row.id);
      return res;
    },
    [],
  );
  const groupFromDrawer = async (row, groupId) => {
    const prev = row.groupId ?? null;
    try {
      await setGroup(row, groupId);
      patchRow(row.id, { groupId });
      toast.success(groupId ? `Moved to ${groups.find((g) => same(g.id, groupId))?.name || 'the group'}.` : 'Removed from their group.');
      reloadGroups();
    } catch (err) {
      patchRow(row.id, { groupId: prev });
      toast.error(err?.message || 'Couldn’t move the therapist.');
    }
  };

  const config = useMemo(() => filterConfig({ groups, groupsReady }), [groups, groupsReady]);
  const cols = useMemo(() => columns({ groups, groupsReady, onGroup: setGroup }), [groups, groupsReady, setGroup]);

  const clearAll = () => {
    f.reset();
    setTyped('');
  };
  const showPassword = (res, email) => {
    const pw = tempPasswordOf(res);
    if (pw) setPassword({ value: pw, email });
  };

  const search = (
    <div ref={searchBox}>
      <SearchField
        aria-label="Search therapists"
        placeholder="Name, email or phone"
        size="small"
        value={typed}
        onChange={setTyped}
      />
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Therapists</h1>
            <p className="text-body-regular text-text-secondary">
              Every therapist with their bookings in the range, calendar and group. Click one for hours, blocked time, free times and pricing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={reloadAll} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiUserAddLine} onClick={() => setAdding(true)}>
              Add therapist
            </Button>
          </div>
        </header>

        {duplicateCount ? (
          <div role="status" className="flex flex-wrap items-start gap-2 rounded-xl bg-status-yellow-background px-4 py-3 text-status-yellow-text">
            <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1 text-body-regular">
              <span className="text-body-medium">Possible duplicate profiles: {duplicateCount} rows.</span> These names look like the same person
              but are linked to different (or no) profiles, so bookings could be splitting across them. Ask a developer to merge them, or book
              with the exact spelling of the right one.
            </p>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                f.setFilter('flags', ['duplicate']);
              }}
            >
              Show them
            </Button>
          </div>
        ) : null}

        <div className="flex items-start gap-4">
          <FilterPanel config={config} filters={f} page={SAVED_VIEWS_PAGE} />
          <AdminTable
            aria-label="Therapists"
            className="min-w-0 flex-1"
            list={list}
            columns={cols}
            rowLabel={(row) => therapistName(row)}
            onRowClick={(row) => drawer.open(row.id)}
            primaryAction={(row) => ({
              label: row.linked ? 'Edit' : 'Link profile',
              variant: row.linked ? 'secondary' : 'primary',
              onAction: () => setEditFor(row),
            })}
            rowActions={(row) =>
              [
                { id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(row.id) },
                { id: 'edit', label: row.linked ? 'Edit profile' : 'Link profile', icon: RiEditLine, onAction: () => setEditFor(row) },
                row.linked ? { id: 'hours', label: 'Working hours', icon: RiTimeLine, onAction: () => setHoursFor(row) } : null,
                row.linked ? { id: 'block', label: 'Block time', icon: RiCalendarEventLine, onAction: () => setBlockFor(row) } : null,
                row.linked && row.role === 'psychiatrist'
                  ? { id: 'pricing', label: 'Psychiatry pricing', icon: RiMoneyRupeeCircleLine, onAction: () => setPricingFor(row) }
                  : null,
                newPasswordFor(row),
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={search}
            toolbar={<FilterPanelButton config={config} filters={f} page={SAVED_VIEWS_PAGE} />}
            noun="therapists"
            emptyIcon={RiStethoscopeLine}
            emptyMessage={f.activeCount ? 'No therapists match these filters.' : 'No therapists yet.'}
            emptyActionLabel={f.activeCount ? 'Clear filters' : 'Add therapist'}
            onEmptyAction={f.activeCount ? clearAll : () => setAdding(true)}
          />
        </div>
        {data.summary?.unassignedBookings ? (
          <p className="text-caption-1-regular text-text-secondary">
            {data.summary.unassignedBookings} booking{data.summary.unassignedBookings === 1 ? '' : 's'} in the range have no therapist.
          </p>
        ) : null}
      </div>

      <TherapistDrawer
        row={drawerRow}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={drawerLoading}
        error={drawerError}
        onRetry={reloadAll}
        groups={groups}
        groupsReady={groupsReady}
        onGroupChange={groupFromDrawer}
        onEdit={setEditFor}
        onHours={setHoursFor}
        onBlock={setBlockFor}
        onPricing={setPricingFor}
        moreActions={[newPasswordFor(drawerRow, 'onPress')]}
        refresh={refresh}
        range={f.filters.date}
      />

      <AddTherapistForm
        isOpen={adding}
        onClose={() => setAdding(false)}
        onSaved={(res, values) => {
          tellSaved('Therapist added.', res);
          showPassword(res, values?.email);
          reloadAll();
        }}
        onRefused={reloadAll}
      />
      <TherapistProfileForm
        isOpen={Boolean(editFor)}
        onClose={() => setEditFor(null)}
        row={editFor}
        onSaved={(res, values) => {
          tellSaved(editFor?.linked ? 'Profile updated.' : 'Profile created and linked.', res);
          showPassword(res, values?.email);
          readProfileAgain();
        }}
        // koott-b may have saved a part ("Saved before that: the email."): show what is stored now.
        onRefused={readProfileAgain}
      />
      <WorkingHoursForm
        isOpen={Boolean(hoursFor)}
        onClose={() => setHoursFor(null)}
        therapist={hoursFor}
        onSaved={(result) => {
          clearTherapistCaches('hours', hoursFor?.id);
          clearTherapistCaches('blocks', hoursFor?.id);
          bump('hours');
          bump('blocks');
          setHoursResult(result || { message: 'Working hours saved' });
        }}
      />
      <BlockTimeForm
        isOpen={Boolean(blockFor)}
        onClose={() => setBlockFor(null)}
        therapist={blockFor}
        onSaved={(result) => {
          clearTherapistCaches('blocks', blockFor?.id);
          bump('blocks');
          toast.success(result?.message || 'Time blocked.');
        }}
      />
      <PricingForm
        isOpen={Boolean(pricingFor)}
        onClose={() => setPricingFor(null)}
        therapist={pricingFor}
        onSaved={(result) => {
          clearTherapistCaches('pricing', pricingFor?.id);
          clearTherapistCaches('extras', pricingFor?.id); // the edit form sends a pack's price back
          bump('pricing');
          // Prices that wait for Admin (5.3) are not saved ones: koott-b's sentence says so and stays.
          toast.success(result?.message || 'Pricing saved.', result?.price_suggestions?.length ? { duration: Infinity } : undefined);
        }}
      />
      <TempPasswordDialog password={password?.value} email={password?.email} onClose={() => setPassword(null)} />
      {newPassword.dialogs}
      <HoursResultDialog result={hoursResult} onClose={() => setHoursResult(null)} />
    </>
  );
}
