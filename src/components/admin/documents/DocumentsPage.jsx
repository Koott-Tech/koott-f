'use client';

import { useMemo, useRef, useState } from 'react';
import { RiDeleteBinLine, RiEditLine, RiExternalLinkLine, RiEyeLine, RiFileAddLine, RiFolder3Line, RiRefreshLine } from '@remixicon/react';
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
  formatWhen,
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { usePeople } from '@/components/tasks/taskUi';
import { useAuth } from '@/contexts/AuthContext';
import { documentsApi } from '@/lib/api/staff';
import { AddDocumentForm, EditDocumentForm } from './DocumentForms';
import {
  DOCUMENTS_CACHE,
  DOCUMENTS_SCHEMA,
  DOCUMENTS_VIEWS_PAGE,
  DOCUMENT_DRAWER_KEY,
  MY_DOCUMENTS_SCHEMA,
  canEditDocument,
  canManageDocuments,
  clearDocumentsCache,
  documentsFilterConfig,
  expiryOf,
  exportUrlFor,
  fetchDocuments,
  filterDocuments,
  findDocument,
  formatDay,
  kindLabel,
  meKeyOf,
  queryString,
  serverQuery,
  withEdit,
} from './documentsData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;

function ExpiryChip({ d }) {
  const e = expiryOf(d.expiry);
  return (
    <Chip variant="caption" color={e.color}>
      {e.label}
      {d.expires_on ? ` · ${formatDay(d.expires_on)}` : ''}
    </Chip>
  );
}

function columns(showPerson) {
  return [
    textColumn('title', 'Document', {
      className: 'min-w-52',
      format: (v, d) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">{kindLabel(d.kind)}</span>
        </span>
      ),
    }),
    showPerson ? textColumn('personName', 'Person', { className: 'min-w-40' }) : null,
    textColumn('expiry', 'Expiry', { className: 'w-52 whitespace-nowrap', format: (_v, d) => <ExpiryChip d={d} /> }),
    textColumn('file_name', 'File', { className: 'min-w-40', format: (v) => (v ? <span className="block max-w-56 truncate">{v}</span> : muted('No file attached')) }),
    textColumn('created_at', 'Added', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  ].filter(Boolean);
}

/** Opens a document's file through its 5-minute link (a tab opened first, so it isn't blocked as a pop-up). */
async function openFile(d) {
  const w = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  try {
    const { url } = await documentsApi.open(d.id);
    if (w) w.location.href = url;
    else if (typeof window !== 'undefined') window.location.assign(url);
  } catch (err) {
    w?.close();
    toast.error(err?.message || 'Couldn’t open the file.');
  }
}

function DocumentDrawer({ document: d, documentId, isOpen, onClose, isLoading, error, onRetry, showPerson, canEdit, canRemove, onEdit, onRemove }) {
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={d ? d.title : undefined}
      aria-label={d ? undefined : 'Document'}
      subtitle={d ? [kindLabel(d.kind), showPerson ? d.personName : null].filter(Boolean).join(' · ') : undefined}
      chips={d ? [{ id: 'expiry', label: expiryOf(d.expiry).label, color: expiryOf(d.expiry).color }] : null}
      primaryAction={d?.file_path ? { label: 'Open file', icon: RiExternalLinkLine, onPress: () => openFile(d) } : undefined}
      secondaryActions={d && canEdit ? [{ id: 'edit', label: 'Edit', icon: RiEditLine, onPress: () => onEdit(d) }] : []}
      menuActions={d && canRemove ? [{ id: 'remove', label: 'Remove…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onRemove(d) }] : []}
      sections={
        d
          ? [
              {
                id: 'details',
                title: 'Details',
                content: (
                  <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2">
                    {showPerson ? (
                      <>
                        <dt className="text-text-secondary">Person</dt>
                        <dd>{d.personName}</dd>
                      </>
                    ) : null}
                    <dt className="text-text-secondary">Kind</dt>
                    <dd>{kindLabel(d.kind)}</dd>
                    <dt className="text-text-secondary">Expires on</dt>
                    <dd>{d.expires_on ? formatDay(d.expires_on) : muted('No expiry')}</dd>
                    <dt className="text-text-secondary">File</dt>
                    <dd className="min-w-0 break-all">{d.file_name || muted('No file attached')}</dd>
                    <dt className="text-text-secondary">Added</dt>
                    <dd>{d.created_at ? formatWhen(d.created_at) : muted('N/A')}</dd>
                  </dl>
                ),
              },
              canEdit
                ? null
                : { id: 'note', title: null, content: <p className="text-text-secondary">HR filed this document. Ask HR to change it.</p> },
            ].filter(Boolean)
          : []
      }
      size="md"
      isLoading={!d && isLoading}
      error={!d && !isLoading && documentId ? error || 'This document isn’t on the list. Clear the filters, or it may have been removed.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * DocumentsPage: /admin/documents, /hr/documents and /staff/documents
 * (admin redesign Phase 5; was components/hr/DocumentsPage.jsx).
 * Documents from GET /documents (one request per server filter, kept 30 s):
 * HR and Admin see everyone's and filter by person; anyone else sees only
 * their own (the server decides). Expiry and person go to the server, so
 * the CSV matches; kind and the search run in the browser. The drawer
 * (`?document=<id>`; `?open=` becomes `?document=`) opens the file, edits
 * (HR / Admin, or what you uploaded yourself) and removes (HR / Admin, typed
 * confirm). Add a document and Edit are form drawers.
 *
 * mine: the /staff self-service page ("My documents"): your own documents
 * only (pinned to you even for HR / Admin), no person column or filter, no
 * saved views (staff can't reach /admin/views).
 * Must sit inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function DocumentsPage({ mine = false }) {
  const { user } = useAuth();
  const manage = canManageDocuments(user);
  return <BoardRoot>{manage && !mine ? <WithPeople user={user} /> : <DocumentsBody user={user} manage={manage} mine={mine} people={[]} />}</BoardRoot>;
}

/** HR / Admin: the people list (Tasks' list, loaded once per visit) for the Person filter and the add form. */
function WithPeople({ user }) {
  const { people, loaded } = usePeople();
  return <DocumentsBody user={user} manage mine={false} people={people} peopleLoading={!loaded} />;
}

function DocumentsBody({ user, manage, mine, people, peopleLoading = false }) {
  const meKey = meKeyOf(user);
  const showPerson = manage && !mine;
  const viewsPage = showPerson ? DOCUMENTS_VIEWS_PAGE : undefined;
  const f = useUrlFilters(showPerson ? DOCUMENTS_SCHEMA : MY_DOCUMENTS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(DOCUMENT_DRAWER_KEY);
  useOpenParam(DOCUMENT_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const query = useMemo(() => serverQuery(f.params, { manage, mine, meKey }), [f.params, manage, mine, meKey]);
  const key = queryString(query) || 'all';
  const data = useCachedLoad(DOCUMENTS_CACHE, `${mine ? 'mine' : 'all'}:${key}`, () => fetchDocuments(query), { enabled: Boolean(user) });
  const all = data.data?.documents;
  const rows = useMemo(() => filterDocuments(all, f.params), [all, f.params]);
  const config = useMemo(() => documentsFilterConfig({ people, showPerson }), [people, showPerson]);
  const cols = useMemo(() => columns(showPerson), [showPerson]);

  const doc = findDocument(all, drawer.id);
  const { setData } = data;
  const canEdit = (d) => canEditDocument(d, user, manage);

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const remove = async () => {
    const d = removing;
    try {
      await documentsApi.remove(d.id);
      if (String(drawer.id) === String(d.id)) drawer.close();
      clearDocumentsCache();
      setData((x) => (x ? { ...x, documents: x.documents.filter((y) => String(y.id) !== String(d.id)) } : x));
      toast.success(`${d.title} is removed.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t remove the document.');
    }
    setRemoving(null);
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
            <h1 className="text-title-1-semibold text-text-primary">{showPerson ? 'Documents' : 'My documents'}</h1>
            <p className="text-body-regular text-text-secondary">
              {showPerson
                ? 'Licences, ID, contracts and agreements for everyone, with expiry dates. 30 days before one expires, the person and HR get a task to renew it.'
                : 'Your licences, ID, contracts and agreements. Upload a renewed licence here; 30 days before one expires you get a task to renew it.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiFileAddLine} onClick={() => setAdding(true)}>
              Add a document
            </Button>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the documents.'}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={config} filters={f} page={viewsPage} />
          <AdminTable
            aria-label={showPerson ? 'Documents' : 'My documents'}
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={cols}
            rowLabel={(d) => d.title}
            onRowClick={(d) => drawer.open(d.id)}
            primaryAction={(d) =>
              d.file_path
                ? { label: 'Open', variant: 'secondary', onAction: () => openFile(d) }
                : canEdit(d)
                  ? { label: 'Edit', variant: 'secondary', onAction: () => setEditing(d) }
                  : null
            }
            rowActions={(d) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(d.id) },
                d.file_path ? { id: 'file', label: 'Open file', icon: RiExternalLinkLine, onAction: () => openFile(d) } : null,
                canEdit(d) ? { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => setEditing(d) } : null,
                manage ? { id: 'remove', label: 'Remove…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setRemoving(d) } : null,
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField
                  aria-label="Search documents"
                  placeholder={showPerson ? 'Name, person or file' : 'Name or file'}
                  size="small"
                  value={typed}
                  onChange={setTyped}
                />
              </div>
            }
            toolbar={<FilterPanelButton config={config} filters={f} page={viewsPage} />}
            exportUrl={exportUrlFor(query)}
            exportFileName="documents.csv"
            noun="documents"
            emptyIcon={RiFolder3Line}
            emptyMessage={filtered ? 'No documents match these filters.' : 'No documents here yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : 'Add a document'}
            onEmptyAction={filtered ? clearAll : () => setAdding(true)}
          />
        </div>
      </div>

      <DocumentDrawer
        document={doc}
        documentId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={data.isLoading && !data.hasLoaded}
        error={data.error}
        onRetry={data.reload}
        showPerson={showPerson}
        canEdit={canEdit(doc)}
        canRemove={manage}
        onEdit={setEditing}
        onRemove={setRemoving}
      />

      <AddDocumentForm
        isOpen={adding}
        onClose={() => setAdding(false)}
        manage={manage && !mine}
        meKey={meKey}
        people={people}
        peopleLoading={peopleLoading}
        onSaved={() => {
          toast.success('Document saved.');
          clearDocumentsCache();
          data.reload();
        }}
      />

      <EditDocumentForm
        document={editing}
        onClose={() => setEditing(null)}
        onSaved={(res) => {
          const d = editing;
          clearDocumentsCache();
          setData((x) => (x ? { ...x, documents: x.documents.map((y) => (String(y.id) === String(d.id) ? withEdit(y, res?.document) : y)) } : x));
          toast.success(`${res?.document?.title || d.title} saved.`);
        }}
      />

      <TypedConfirmModal
        isOpen={Boolean(removing)}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title="Remove document"
        description={
          removing
            ? `Remove ${removing.title}${showPerson && removing.personName ? ` (${removing.personName})` : ''}? Its file is deleted too. This can’t be undone.`
            : undefined
        }
        expectedText={removing?.title || ''}
        inputLabel={removing ? `Type “${removing.title}” to confirm` : undefined}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        onConfirm={remove}
      />
    </>
  );
}
