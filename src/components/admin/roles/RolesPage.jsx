'use client';

import { useMemo, useState } from 'react';
import { RiLockLine, RiRefreshLine, RiShieldKeyholeLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, EmptyState, TypedConfirmModal, clearHistoryCache, textColumn, useDrawerParam } from '@/components/admin/kit';
import { useAuth } from '@/contexts/AuthContext';
import { superadminApi } from '@/lib/backendApi';
import RoleAccessTable from './RoleAccessTable';
import StaffDrawer, { STAFF_RESOURCE } from './StaffDrawer';
import { ROLE_COLOR, displayName, filterStaff, formatLastActive, replaceRow, roleChangeError, roleLabel } from './rolesFormat';
import { useRoleAccess, useStaff } from './useStaff';

/** The drawer's URL key: ?staff=<user id>. */
export const STAFF_DRAWER_KEY = 'staff';

const same = (a, b) => String(a) === String(b);

/**
 * RolesPage: /admin/roles, "Roles and access" (admin redesign Phase 4).
 * Superadmins only: anyone else sees "Superadmins only" and nothing is
 * fetched. A staff table (search by name or email, in the browser) whose
 * rows open a drawer (`?staff=<id>`) with the person's details, a role
 * picker and History. A role change asks for a typed confirm, then
 * PATCH /superadmin/staff/:id/role; the row updates in place and History
 * reloads. Below it, the read-only table of what each role can open.
 * Must sit inside <Suspense> (useDrawerParam); wraps itself in its own
 * BoardRoot.
 */
export default function RolesPage() {
  const { user, isLoading } = useAuth();
  const isSuperadmin = user?.role === 'superadmin';
  return (
    <BoardRoot>
      {isSuperadmin ? (
        <RolesBody />
      ) : isLoading && !user ? null : (
        <div className="flex flex-col gap-6 p-4 sm:p-6">
          <h1 className="text-title-1-semibold text-text-primary">Roles and access</h1>
          <div className="rounded-2xl border border-border-table bg-background-primary-default">
            <EmptyState icon={RiLockLine} message="Superadmins only. Ask a superadmin if someone’s role needs to change." />
          </div>
        </div>
      )}
    </BoardRoot>
  );
}

function RolesBody() {
  const staff = useStaff(true);
  const access = useRoleAccess(true);
  const drawer = useDrawerParam(STAFF_DRAWER_KEY);
  const [q, setQ] = useState('');
  const rows = useMemo(() => filterStaff(staff.rows, q), [staff.rows, q]);
  const roles = staff.roles;

  /* role change: picker → typed confirm → PATCH */
  const [pending, setPending] = useState(null); // { person, role }
  const [busyId, setBusyId] = useState(null);
  const [changeError, setChangeError] = useState(null); // { id, message }
  const [historyTick, setHistoryTick] = useState(0);

  const person = drawer.id ? staff.rows.find((r) => same(r.id, drawer.id)) ?? null : null;

  const requestChange = (p, role) => {
    setChangeError(null);
    setPending({ person: p, role });
  };

  const confirmChange = async () => {
    if (!pending) return;
    const { person: p, role } = pending;
    const name = displayName(p);
    setBusyId(p.id);
    try {
      const data = await superadminApi.changeStaffRole(p.id, role);
      const next = data?.staff ? { ...p, ...data.staff } : { ...p, role, roleLabel: roleLabel(role, roles) };
      staff.setRows((list) => replaceRow(list, next));
      if (data?.changed === false) {
        toast.info(`${name} is already ${next.roleLabel || roleLabel(next.role, roles)}.`);
      } else {
        toast.success(`${name} is now ${next.roleLabel || roleLabel(next.role, roles)}.`);
      }
      clearHistoryCache(p.id, STAFF_RESOURCE);
      setHistoryTick((n) => n + 1);
      setPending(null);
    } catch (err) {
      const { final, reload, message } = roleChangeError(err, { name, from: roleLabel(p.role, roles), to: roleLabel(role, roles) });
      toast.error(message);
      if (!final) throw err; // keeps the confirm open to try again
      setChangeError({ id: p.id, message });
      setPending(null);
      if (reload) staff.reload();
    } finally {
      setBusyId(null);
    }
  };

  const cols = useMemo(
    () => [
      textColumn('name', 'Name', {
        className: 'min-w-44',
        format: (_v, r) => (
          <span className="flex items-center gap-2">
            <span className="text-body-medium text-text-primary">{displayName(r)}</span>
            {r.isSelf ? (
              <Chip variant="caption" color="soft">
                You
              </Chip>
            ) : null}
          </span>
        ),
      }),
      textColumn('email', 'Email', { className: 'min-w-52', format: (v) => <span className="break-all text-text-secondary">{v}</span> }),
      textColumn('role', 'Role', {
        className: 'w-36',
        format: (v, r) => (
          <Chip variant="caption" color={ROLE_COLOR[v] || 'neutral'}>
            {r.roleLabel || roleLabel(v, roles)}
          </Chip>
        ),
      }),
      textColumn('lastActive', 'Last active', {
        className: 'w-36 whitespace-nowrap',
        format: (v) => <span className={v ? 'text-text-secondary' : 'text-text-tertiary'}>{formatLastActive(v)}</span>,
      }),
      textColumn('isActive', 'Account', {
        className: 'w-28',
        format: (v) => (
          <Chip variant="caption" color={v ? 'lime' : 'gray'}>
            {v ? 'Active' : 'Inactive'}
          </Chip>
        ),
      }),
    ],
    [roles],
  );

  const list = {
    rows,
    total: rows.length,
    isLoading: staff.isLoading && !staff.hasLoaded,
    isLoadingMore: false,
    error: staff.hasLoaded ? null : staff.error,
    hasMore: false,
    loadMore: () => {},
    reload: staff.reload,
    setRows: () => {},
  };

  const target = pending ? displayName(pending.person) : '';

  return (
    <>
      <div className="flex min-w-0 flex-col gap-8 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Roles and access</h1>
            <p className="text-body-regular text-text-secondary">
              Who has which role. Open a person to change their role; every change is recorded in their History and the Access log.
            </p>
          </div>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={staff.reload} disabled={staff.isLoading}>
            Refresh
          </Button>
        </header>

        {staff.error && staff.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {staff.error.message || 'Failed to reload staff'}
          </p>
        ) : null}

        <AdminTable
          aria-label="Staff"
          className="min-w-0"
          list={list}
          columns={cols}
          rowLabel={(r) => displayName(r)}
          onRowClick={(r) => {
            setChangeError(null);
            drawer.open(r.id);
          }}
          search={<SearchField aria-label="Search staff" placeholder="Name or email" size="small" value={q} onChange={setQ} />}
          noun="staff"
          emptyIcon={RiShieldKeyholeLine}
          emptyMessage={q.trim() ? 'No staff match this search.' : 'There are no staff accounts yet.'}
          emptyActionLabel={q.trim() ? 'Clear search' : undefined}
          onEmptyAction={q.trim() ? () => setQ('') : undefined}
        />

        <RoleAccessTable data={access.data} isLoading={access.isLoading} error={access.error} onRetry={access.reload} />
      </div>

      <StaffDrawer
        person={person}
        personId={drawer.id}
        roles={roles}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={staff.isLoading && !staff.hasLoaded}
        onRequestChange={requestChange}
        isBusy={Boolean(person && busyId === person.id)}
        error={person && changeError && same(changeError.id, person.id) ? changeError.message : null}
        historyKey={historyTick}
      />

      <TypedConfirmModal
        isOpen={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title="Change role"
        description={
          pending
            ? `${target} goes from ${roleLabel(pending.person.role, roles)} to ${roleLabel(pending.role, roles)}. The new role’s access applies at once, and the change is recorded.`
            : undefined
        }
        expectedText={target}
        inputLabel={pending ? `Type “${target}” to confirm` : undefined}
        confirmLabel="Change role"
        pendingLabel="Changing…"
        onConfirm={confirmChange}
      />
    </>
  );
}
