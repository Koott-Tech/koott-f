'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RiDeleteBinLine, RiEditLine, RiEyeLine, RiUserAddLine, RiUserSearchLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import { DELETION_WORDS, namesLeftWords } from '@/lib/admin/clientDeletion';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  TypedConfirmModal,
  clearHistoryCache,
  readPage,
  textColumn,
  toQueryString,
  useDebouncedValue,
  useInfiniteList,
  useUrlFilters,
} from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminRole } from '@/lib/staffRoles';
import { useNewPassword } from '@/components/admin/NewPassword';
import ClientForm from './ClientForm';
import { CLIENT_DRAWER_KEY, ClientDrawerProvider, useClientDrawer } from './ClientLink';
import { childLabel, drawerIdOf, formatDay, userName } from './clientFormat';
import { clearClientSummaryCache } from './useClientSummary';

const LIST_ENDPOINT = '/admin/users';
const PAGE_SIZE = 50;

/**
 * The URL filters. GET /admin/users takes only role, search, page, limit and
 * light: role is always client here and the rest is paging, so search is the
 * one filter (no filter panel or saved views; see PARITY.md).
 */
export const SCHEMA = { search: { type: 'text' } };

/** GET /admin/users params for the current filters (also the CSV export's). */
export const toApiParams = (params) => ({ role: 'client', ...(params?.search ? { search: params.search } : {}) });

async function fetchClients({ page, limit, params }) {
  const res = await adminApi.getUsers({ ...toApiParams(params), page, limit });
  if (res && res.success === false) throw new Error(res.message || 'Couldn’t load clients.');
  return readPage(res, 'users');
}

function columns() {
  return [
    textColumn('name', 'Name', {
      id: 'name',
      className: 'min-w-48',
      format: (_v, row) => {
        const child = childLabel(row);
        return (
          <span className="flex min-w-0 flex-col">
            <span className="text-body-medium text-text-primary">{userName(row)}</span>
            {child ? <span className="text-caption-1-regular text-text-secondary">Child: {child}</span> : null}
          </span>
        );
      },
    }),
    textColumn('email', 'Email', {
      className: 'min-w-48',
      format: (v) => (v ? <span className="break-all">{v}</span> : <span className="text-text-tertiary">—</span>),
    }),
    textColumn('profile', 'Phone', {
      id: 'phone',
      className: 'w-40 whitespace-nowrap',
      format: (profile) => profile?.phone_number || <span className="text-text-tertiary">Not provided</span>,
    }),
    textColumn('created_at', 'Joined', {
      className: 'w-32 whitespace-nowrap text-text-secondary',
      format: (v) => formatDay(v),
    }),
  ];
}

/**
 * ClientsPage: /admin/users and /operations/clients (admin redesign S3.2;
 * was the Users page). A searchable, infinitely scrolling client table
 * whose rows open the client drawer (`?client=<id>`). New client and Edit
 * are form drawers; Delete (admins only, as on the server) is a typed
 * confirm. `?open=<id>` (⌘K search, the inbox, ClientLink outside a
 * provider) becomes `?client=<id>`. Must sit inside <Suspense> (it reads
 * the URL). PARITY.md maps the old page's actions.
 */
export default function ClientsPage() {
  const { user } = useAuth();
  const canDelete = isAdminRole(user?.role);
  const [form, setForm] = useState(null); // { client: row | summary client | null, userId }
  const [toDelete, setToDelete] = useState(null); // { userId, name, drawerId }
  const [reloadKey, setReloadKey] = useState(0);
  const newPassword = useNewPassword(user);
  const newPasswordFor = (userId, name, press) => newPassword.action({ type: 'client', id: userId, name }, press);

  const askDelete = useCallback((target) => setToDelete(target), []);
  const menuActions = (client) => [
    client.userId
      ? { id: 'edit', label: 'Edit', icon: RiEditLine, onPress: () => setForm({ client, userId: client.userId }) }
      : null,
    newPasswordFor(client.userId, client.name || client.email, 'onPress'),
    canDelete && client.userId
      ? {
          id: 'delete',
          label: 'Delete client',
          icon: RiDeleteBinLine,
          isDanger: true,
          onPress: () => askDelete({ userId: client.userId, name: client.name || client.email || '', drawerId: client.id }),
        }
      : null,
  ];

  return (
    <BoardRoot>
      <ClientDrawerProvider menuActions={menuActions} reloadKey={reloadKey}>
        <ClientsBody
          canDelete={canDelete}
          form={form}
          setForm={setForm}
          toDelete={toDelete}
          setToDelete={setToDelete}
          askDelete={askDelete}
          newPasswordFor={newPasswordFor}
          onChanged={(ids) => {
            ids.filter(Boolean).forEach((id) => {
              clearClientSummaryCache(id);
              clearHistoryCache(id);
            });
            setReloadKey((n) => n + 1);
          }}
        />
      </ClientDrawerProvider>
      {newPassword.dialogs}
    </BoardRoot>
  );
}

function ClientsBody({ canDelete, form, setForm, toDelete, setToDelete, askDelete, newPasswordFor, onChanged }) {
  const f = useUrlFilters(SCHEMA);
  const drawer = useClientDrawer();

  /* search: typed locally, debounced into the URL */
  const [typed, setTyped] = useState(f.filters.search);
  const debounced = useDebouncedValue(typed, 400);
  const { setFilters } = f;
  useEffect(() => {
    setFilters((prev) => (prev.search === debounced ? {} : { search: debounced }));
  }, [debounced, setFilters]);
  const [seenSearch, setSeenSearch] = useState(f.filters.search);
  if (f.filters.search !== seenSearch) {
    setSeenSearch(f.filters.search);
    if (f.filters.search !== debounced) setTyped(f.filters.search);
  }
  const searchBox = useRef(null);

  const list = useInfiniteList({ params: f.params, pageSize: PAGE_SIZE, fetchPage: fetchClients });
  const { setRows, setTotal, reload } = list;

  /* ?open=<id> (search, inbox, links) → ?client=<id> */
  const searchParams = useSearchParams();
  const openDrawer = drawer.open;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const open = qs.get('open');
    if (!open) return;
    qs.delete('open');
    qs.set(CLIENT_DRAWER_KEY, open);
    const search = qs.toString();
    window.history.replaceState(null, '', `${window.location.pathname}?${search}${window.location.hash}`);
    openDrawer(open);
  }, [searchParams, openDrawer]);

  const cols = useMemo(() => columns(), []);
  const exportUrl = `${LIST_ENDPOINT}?${toQueryString(toApiParams(f.params))}`;

  const rowMenu = (row) => [
    { id: 'view', label: 'View details', icon: RiEyeLine, onAction: () => drawer.open(drawerIdOf(row)) },
    { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => setForm({ client: row, userId: row.id }) },
    newPasswordFor(row.id, userName(row), 'onAction'),
    ...(canDelete
      ? [
          {
            id: 'delete',
            label: 'Delete',
            icon: RiDeleteBinLine,
            isDanger: true,
            onAction: () => askDelete({ userId: row.id, name: userName(row), drawerId: drawerIdOf(row) }),
          },
        ]
      : []),
  ].filter(Boolean);

  const deleteClient = async (target) => {
    let res;
    try {
      res = await adminApi.deleteUser(target.userId);
      if (res && res.success === false) throw new Error(res.message || 'Couldn’t delete the client.');
    } catch (error) {
      // The window closes and the notice stays until it is closed: it can hold several reasons (409), each
      // with something to do elsewhere first.
      toast.error('Couldn’t delete the client.', { description: error?.message, duration: Infinity });
      // Already gone, or nobody knows: the list says what is there before anybody presses again.
      if (error?.status !== 409) reload();
      return;
    }
    setRows((rows) => rows.filter((r) => String(r.id) !== String(target.userId)));
    setTotal((t) => (Number.isFinite(t) ? Math.max(0, t - 1) : t));
    if (drawer.isOpen && [target.drawerId, target.userId].map(String).includes(String(drawer.id))) drawer.close();
    clearClientSummaryCache(target.userId);
    const namesLeft = namesLeftWords(res);
    toast.success(`${target.name || 'Client'} deleted.`, namesLeft ? { description: namesLeft, duration: Infinity } : undefined);
  };

  const expected = toDelete?.name?.trim() || 'DELETE';

  // Edit from the drawer starts from the summary's client; the list row,
  // when loaded, also has the child's name and age.
  const formClient =
    form?.client && !form.client.profile
      ? (list.rows.find((r) => String(r.id) === String(form.userId)) ?? form.client)
      : (form?.client ?? null);

  const search = (
    <div ref={searchBox}>
      <SearchField
        aria-label="Search clients"
        placeholder="Name, child’s name or email"
        size="small"
        value={typed}
        onChange={setTyped}
        isLoading={list.isLoading && !!typed}
      />
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Clients</h1>
            <p className="text-body-regular text-text-secondary">
              Click a client for their sessions, packages, payments, timeline and history.
            </p>
          </div>
          <Button size="small" leadingIcon={RiUserAddLine} onClick={() => setForm({ client: null, userId: null })}>
            New client
          </Button>
        </header>

        <AdminTable
          aria-label="Clients"
          className="min-w-0"
          list={list}
          columns={cols}
          rowLabel={(row) => userName(row)}
          onRowClick={(row) => drawer.open(drawerIdOf(row))}
          rowActions={rowMenu}
          onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
          exportUrl={exportUrl}
          exportFileName="clients.csv"
          search={search}
          noun="clients"
          emptyIcon={RiUserSearchLine}
          emptyMessage={f.filters.search ? 'No clients match this search.' : 'No clients yet.'}
          emptyActionLabel={f.filters.search ? 'Clear search' : 'New client'}
          onEmptyAction={() => {
            if (f.filters.search) {
              f.reset();
              setTyped('');
            } else setForm({ client: null, userId: null });
          }}
        />
      </div>

      <ClientForm
        isOpen={Boolean(form)}
        onClose={() => setForm(null)}
        client={formClient}
        userId={form?.userId ?? null}
        onSaved={() => {
          const wasNew = !form?.client;
          toast.success(wasNew ? 'Client created.' : 'Client saved.');
          if (!wasNew) onChanged([form.userId, form.client?.id, form.client?.client_id]);
          reload();
        }}
      />

      <TypedConfirmModal
        isOpen={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Delete this client?"
        description={DELETION_WORDS}
        expectedText={expected}
        inputLabel={`Type “${expected}” to confirm`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={() => deleteClient(toDelete)}
      />
    </>
  );
}
