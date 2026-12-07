'use client';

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
  StatCard,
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
import { DetailList, SiteLink, StatusChip, muted, openOnSite } from './cmsParts';
import {
  HERO_PAGES_FILTER_CONFIG,
  HERO_PAGES_LIMIT,
  HERO_PAGES_SCHEMA,
  filterHeroPages,
  findHeroPage,
  formatDay,
  heroPageConfirmText,
  heroPageCounts,
  heroPageTitle,
  heroStatusOf,
} from './heroPages';

/** The hero image. Sized inline: the site's unlayered `img { height: auto }` beats Tailwind's size utilities. */
function Thumb({ src }) {
  const [broken, setBroken] = useState(false);
  const size = { width: 56, height: 40 };
  const box = 'shrink-0 overflow-hidden rounded-lg border border-separator-border bg-background-secondary-default';
  if (!src || broken) {
    return (
      <span aria-hidden className={`${box} flex items-center justify-center text-foreground-icon-secondary`} style={size}>
        <RiPagesLine className="size-4" />
      </span>
    );
  }
  return (
    <span aria-hidden className={`${box} block`} style={size}>
      <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} style={{ ...size, objectFit: 'cover', display: 'block' }} />
    </span>
  );
}

function columnsFor(kind) {
  return [
    textColumn('hero_title', 'Page', {
      className: 'min-w-64',
      format: (_v, p) => (
        <span className="flex min-w-0 items-center gap-3">
          <Thumb src={p.hero_image_url} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body-medium text-text-primary">{heroPageTitle(p)}</span>
            <span className="truncate text-caption-1-regular text-text-secondary">{kind.pathText(p)}</span>
          </span>
        </span>
      ),
    }),
    textColumn('status', 'Status', { className: 'w-28 whitespace-nowrap', format: (v) => <StatusChip status={heroStatusOf(v)} /> }),
    textColumn('updated_at', 'Updated', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
    textColumn('created_at', 'Created', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
    textColumn('slug', 'On the site', { className: 'w-56 max-w-56', format: (_v, p) => <SiteLink path={kind.publicPath(p)} /> }),
  ];
}

function HeroPageDrawer({ kind, page: p, pageId, isOpen, onClose, isLoading, error, onRetry, onEdit, onDelete }) {
  const path = kind.publicPath(p);
  const status = p ? heroStatusOf(p.status) : null;
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={p ? heroPageTitle(p) : undefined}
      aria-label={p ? undefined : kind.text.one}
      subtitle={p ? kind.pathText(p) : undefined}
      chips={p ? [{ id: 'status', label: status.label, color: status.color }] : null}
      primaryAction={p ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(p) } : undefined}
      secondaryActions={p && path ? [{ id: 'view', label: 'View on site', icon: RiExternalLinkLine, onPress: () => openOnSite(path) }] : []}
      menuActions={p ? [{ id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(p) }] : []}
      sections={
        p
          ? [
              p.hero_image_url
                ? {
                    id: 'hero',
                    title: null,
                    content: (
                      <img
                        src={p.hero_image_url}
                        alt=""
                        className="rounded-xl border border-separator-border"
                        style={{ width: '100%', height: 180, objectFit: 'cover' }}
                      />
                    ),
                  }
                : null,
              {
                id: 'summary',
                title: 'Summary',
                content:
                  p.hero_subtext || p.seo_description ? (
                    <p className="break-words text-text-primary">{p.hero_subtext || p.seo_description}</p>
                  ) : (
                    muted('No hero text or SEO description.')
                  ),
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
                      ...(kind.detailRows ? kind.detailRows(p) : []),
                      ['SEO title', p.seo_title || muted('None')],
                      ['SEO description', p.seo_description || muted('None')],
                      ['Updated', formatDay(p.updated_at) || muted('—')],
                      ['Created', formatDay(p.created_at) || muted('—')],
                    ]}
                  />
                ),
              },
            ].filter(Boolean)
          : []
      }
      size="md"
      isLoading={!p && isLoading}
      error={!p && !isLoading && pageId ? error || `This ${kind.text.one.toLowerCase()} isn’t on the list. It may have been deleted.` : null}
      onRetry={onRetry}
    />
  );
}

/**
 * HeroPagesList: the list of one kind of page-builder page (admin redesign
 * S7.3): Assessment pages and Better Parenting (cms/heroPages.js). The
 * newest 200 from the kind's endpoint (one request, kept 30 s), filtered in
 * the browser by status and the search. The drawer (`?<drawerKey>=<id>`;
 * `?open=` maps to it) shows the summary. New and Edit go to the kind's
 * full-page builder for the dashboard it is opened in; Delete asks for the
 * hero title (or slug) typed. No CSV. Saved views on /admin and
 * /superadmin only (/admin/views is admins only). Must sit inside
 * <Suspense>; wraps itself in its own BoardRoot.
 */
export default function HeroPagesList({ kind }) {
  return (
    <BoardRoot>
      <HeroPagesBody kind={kind} />
    </BoardRoot>
  );
}

function HeroPagesBody({ kind }) {
  const router = useRouter();
  const base = useDashBase();
  const viewsPage = base === '/marketing' ? undefined : kind.viewsPage;
  const f = useUrlFilters(HERO_PAGES_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(kind.drawerKey);
  useOpenParam(kind.drawerKey, drawer.open);
  const searchBox = useRef(null);
  const columns = useMemo(() => columnsFor(kind), [kind]);

  const data = useCachedLoad(...kind.cache, kind.fetch);
  const all = data.data?.pages;
  const rows = useMemo(() => filterHeroPages(all, f.params), [all, f.params]);
  const counts = useMemo(() => heroPageCounts(all), [all]);
  const page = findHeroPage(all, drawer.id);
  const { setData } = data;
  const more = data.data && data.data.total > (all?.length || 0);

  const [deleting, setDeleting] = useState(null);
  const edit = (p) => router.push(kind.editPath(base, p));
  const create = () => router.push(kind.newPath(base));

  const remove = async () => {
    const p = deleting;
    try {
      await kind.remove(p.id);
      if (String(drawer.id) === String(p.id)) drawer.close();
      setData((d) => (d ? { ...d, pages: d.pages.filter((x) => String(x.id) !== String(p.id)), total: Math.max(0, d.total - 1) } : d));
      toast.success(`${kind.pathText(p)} is deleted.`);
    } catch (err) {
      toast.error(err?.message || `Couldn’t delete the ${kind.text.one.toLowerCase()}.`);
      if (err?.status === 404) data.reload();
    }
    setDeleting(null);
  };

  const filtered = f.activeCount || typed;
  const clearAll = () => {
    f.reset();
    setTyped('');
  };
  const shown = (n) => (data.hasLoaded ? n : '—');

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">{kind.text.heading}</h1>
            <p className="text-body-regular text-text-secondary">{kind.text.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={create}>
              {kind.text.newLabel}
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-3 gap-3 md:max-w-2xl">
          <StatCard label="All pages" value={shown(counts.total)} />
          <StatCard label="Published" value={shown(counts.published)} />
          <StatCard label="Drafts" value={shown(counts.draft)} />
        </div>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || `Couldn’t reload the ${kind.text.noun}.`}
          </p>
        ) : null}
        {more ? (
          <p className="text-body-regular text-text-secondary">
            Showing the newest {HERO_PAGES_LIMIT} of {data.data.total} pages; filters and search apply to these.
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={HERO_PAGES_FILTER_CONFIG} filters={f} page={viewsPage} />
          <AdminTable
            aria-label={kind.text.heading}
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={columns}
            rowLabel={(p) => heroPageTitle(p)}
            onRowClick={(p) => drawer.open(p.id)}
            primaryAction={(p) => ({ label: 'Edit', variant: 'secondary', onAction: () => edit(p) })}
            rowActions={(p) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(p.id) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => edit(p) },
                kind.publicPath(p) ? { id: 'view', label: 'View on site', icon: RiExternalLinkLine, onAction: () => openOnSite(kind.publicPath(p)) } : null,
                { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(p) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label={kind.text.search} placeholder="Title or slug" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={HERO_PAGES_FILTER_CONFIG} filters={f} page={viewsPage} />}
            noun="pages"
            emptyIcon={RiPagesLine}
            emptyMessage={filtered ? 'No pages match these filters.' : kind.text.empty}
            emptyActionLabel={filtered ? 'Clear filters' : kind.text.newLabel}
            onEmptyAction={filtered ? clearAll : create}
          />
        </div>
      </div>

      <HeroPageDrawer
        kind={kind}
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
        title={`Delete ${kind.text.one.toLowerCase()}`}
        description={
          deleting
            ? `Delete ${kind.pathText(deleting)}? The page comes off the site at once, and this can’t be undone. To hide it but keep it, set it to Draft in the builder.`
            : undefined
        }
        expectedText={heroPageConfirmText(deleting)}
        inputLabel={deleting ? `Type “${heroPageConfirmText(deleting)}” to confirm` : undefined}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
