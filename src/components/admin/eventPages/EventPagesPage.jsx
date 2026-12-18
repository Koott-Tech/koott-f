'use client';

import { EVENT_BASE } from '@/lib/wixPaths';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiAddLine, RiDeleteBinLine, RiEditLine, RiExternalLinkLine, RiEyeLine, RiPagesLine, RiRefreshLine } from '@remixicon/react';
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
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { useDashBase } from '@/lib/dashBase';
import { DetailList, SiteLink, StatusChip, muted, openOnSite } from '../cms/cmsParts';
import {
  EVENT_PAGES_CACHE,
  EVENT_PAGES_FILTER_CONFIG,
  EVENT_PAGES_LIMIT,
  EVENT_PAGES_SCHEMA,
  EVENT_PAGES_VIEWS_PAGE,
  EVENT_PAGE_DRAWER_KEY,
  eventPageConfirmText,
  eventPageEditPath,
  eventPageNewPath,
  eventPagePublicPath,
  eventPageTitle,
  eventPagesApi,
  fetchEventPages,
  filterEventPages,
  findEventPage,
  formatDay,
  statusOf,
} from './eventPagesData';

const COLUMNS = [
  textColumn('seo_title', 'Page', {
    className: 'min-w-64',
    format: (_v, p) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-medium text-text-primary">{eventPageTitle(p)}</span>
        <span className="truncate text-caption-1-regular text-text-secondary">{EVENT_BASE}/{p.slug}</span>
      </span>
    ),
  }),
  textColumn('status', 'Status', { className: 'w-28 whitespace-nowrap', format: (v) => <StatusChip status={statusOf(v)} /> }),
  textColumn('updated_at', 'Updated', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  textColumn('created_at', 'Created', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  textColumn('slug', 'On the site', { className: 'w-56 max-w-56', format: (_v, p) => <SiteLink path={eventPagePublicPath(p)} /> }),
];

function EventPageDrawer({ page: p, pageId, isOpen, onClose, isLoading, error, onRetry, onEdit, onDelete }) {
  const path = eventPagePublicPath(p);
  const status = p ? statusOf(p.status) : null;
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={p ? eventPageTitle(p) : undefined}
      aria-label={p ? undefined : 'Event page'}
      subtitle={p ? `${EVENT_BASE}/${p.slug}` : undefined}
      chips={p ? [{ id: 'status', label: status.label, color: status.color }] : null}
      primaryAction={p ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(p) } : undefined}
      secondaryActions={p && path ? [{ id: 'view', label: 'View on site', icon: RiExternalLinkLine, onPress: () => openOnSite(path) }] : []}
      menuActions={p ? [{ id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(p) }] : []}
      sections={
        p
          ? [
              {
                id: 'summary',
                title: 'Summary',
                content: p.seo_description ? <p className="break-words text-text-primary">{p.seo_description}</p> : muted('No SEO description.'),
              },
              {
                id: 'details',
                title: 'Details',
                content: (
                  <DetailList
                    rows={[
                      ['Status', status.label],
                      [
                        'On the site',
                        <>
                          <SiteLink path={path} />
                          {status.value !== 'published' ? <span className="block text-caption-1-regular text-text-secondary">Not public until it is published.</span> : null}
                        </>,
                      ],
                      ['SEO title', p.seo_title || muted('None')],
                      ['Canonical URL', p.canonical_url || muted('None')],
                      ['Updated', formatDay(p.updated_at) || muted('—')],
                      ['Created', formatDay(p.created_at) || muted('—')],
                    ]}
                  />
                ),
              },
            ]
          : []
      }
      size="md"
      isLoading={!p && isLoading}
      error={!p && !isLoading && pageId ? error || 'This event page isn’t on the list. It may have been deleted.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * EventPagesPage: /admin/events-cms, and /marketing/events-cms (admin
 * redesign Phase 5; was app/admin/events-cms/page.js). The newest 200 event
 * pages from GET /event-pages/admin (one request, kept 30 s), filtered in
 * the browser by status and the search. The drawer (`?eventPage=<id>`;
 * `?open=` becomes `?eventPage=`) shows the summary. New goes to the
 * create (slug) page, Edit to the builder with its live preview, both under
 * the dashboard it is opened in; Delete asks for the SEO title (or slug)
 * typed. No CSV. PARITY.md maps the old page. Must sit inside <Suspense>;
 * wraps itself in its own BoardRoot.
 */
export default function EventPagesPage() {
  return (
    <BoardRoot>
      <EventPagesBody />
    </BoardRoot>
  );
}

function EventPagesBody() {
  const router = useRouter();
  const base = useDashBase();
  const f = useUrlFilters(EVENT_PAGES_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(EVENT_PAGE_DRAWER_KEY);
  useOpenParam(EVENT_PAGE_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...EVENT_PAGES_CACHE, fetchEventPages);
  const all = data.data?.pages;
  const rows = useMemo(() => filterEventPages(all, f.params), [all, f.params]);
  const page = findEventPage(all, drawer.id);
  const { setData } = data;
  const more = data.data && data.data.total > (all?.length || 0);

  const [deleting, setDeleting] = useState(null);
  const edit = (p) => router.push(eventPageEditPath(base, p));
  const create = () => router.push(eventPageNewPath(base));

  const remove = async () => {
    const p = deleting;
    try {
      await eventPagesApi.remove(p.id);
      if (String(drawer.id) === String(p.id)) drawer.close();
      setData((d) => (d ? { ...d, pages: d.pages.filter((x) => String(x.id) !== String(p.id)), total: Math.max(0, d.total - 1) } : d));
      toast.success(`${EVENT_BASE}/${p.slug} is deleted.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t delete the event page.');
      if (err?.status === 404) data.reload();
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
            <h1 className="text-title-1-semibold text-text-primary">Event pages</h1>
            <p className="text-body-regular text-text-secondary">Pages on koott.in/event-details. Edit opens the page builder with its live preview.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={create}>
              New event page
            </Button>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the event pages.'}
          </p>
        ) : null}
        {more ? (
          <p className="text-body-regular text-text-secondary">
            Showing the {EVENT_PAGES_LIMIT} most recently updated of {data.data.total} pages; filters and search apply to these.
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={EVENT_PAGES_FILTER_CONFIG} filters={f} page={EVENT_PAGES_VIEWS_PAGE} />
          <AdminTable
            aria-label="Event pages"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={COLUMNS}
            rowLabel={(p) => eventPageTitle(p)}
            onRowClick={(p) => drawer.open(p.id)}
            primaryAction={(p) => ({ label: 'Edit', variant: 'secondary', onAction: () => edit(p) })}
            rowActions={(p) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(p.id) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => edit(p) },
                eventPagePublicPath(p) ? { id: 'view', label: 'View on site', icon: RiExternalLinkLine, onAction: () => openOnSite(eventPagePublicPath(p)) } : null,
                { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(p) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search event pages" placeholder="Slug or SEO title" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={EVENT_PAGES_FILTER_CONFIG} filters={f} page={EVENT_PAGES_VIEWS_PAGE} />}
            noun="pages"
            emptyIcon={RiPagesLine}
            emptyMessage={filtered ? 'No event pages match these filters.' : 'No event pages yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : 'New event page'}
            onEmptyAction={filtered ? clearAll : create}
          />
        </div>
      </div>

      <EventPageDrawer
        page={page}
        pageId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={data.isLoading && !data.hasLoaded}
        error={data.error}
        onRetry={data.reload}
        onEdit={edit}
        onDelete={setDeleting}
      />

      <TypedConfirmModal
        isOpen={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete event page"
        description={
          deleting
            ? `Delete ${EVENT_BASE}/${deleting.slug}? The page comes off the site at once, and this can’t be undone. To hide it but keep it, set it to Draft in the builder.`
            : undefined
        }
        expectedText={eventPageConfirmText(deleting)}
        inputLabel={deleting ? `Type “${eventPageConfirmText(deleting)}” to confirm` : undefined}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
