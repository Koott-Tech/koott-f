'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiAddLine, RiBriefcaseLine, RiDeleteBinLine, RiEditLine, RiExternalLinkLine, RiEyeLine, RiRefreshLine } from '@remixicon/react';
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
  CAREERS_CACHE,
  CAREERS_FILTER_CONFIG,
  CAREERS_SCHEMA,
  CAREERS_VIEWS_PAGE,
  CAREER_DRAWER_KEY,
  careerConfirmText,
  careerEditPath,
  careerKind,
  careerNewPath,
  careerPublicPath,
  careersApi,
  experienceText,
  fetchCareers,
  filterCareers,
  findCareer,
  formatDay,
  statusOf,
} from './careersData';

const COLUMNS = [
  textColumn('title', 'Job', {
    className: 'min-w-64',
    format: (v, c) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-medium text-text-primary">{v || 'Untitled job'}</span>
        {c.short_description ? <span className="line-clamp-1 text-caption-1-regular text-text-secondary">{c.short_description}</span> : null}
      </span>
    ),
  }),
  textColumn('department', 'Department', { className: 'w-40 whitespace-nowrap', format: (v) => v || muted('—') }),
  textColumn('location', 'Location', {
    className: 'w-40 whitespace-nowrap',
    format: (v, c) => (c.is_remote ? (v ? `${v} · Remote` : 'Remote') : v || muted('—')),
  }),
  textColumn('status', 'Status', { className: 'w-28 whitespace-nowrap', format: (v) => <StatusChip status={statusOf(v)} /> }),
  textColumn('published_at', 'Published', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  textColumn('updated_at', 'Updated', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  textColumn('slug', 'On the site', { className: 'w-56 max-w-56', format: (_v, c) => <SiteLink path={careerPublicPath(c)} /> }),
];

function CareerDrawer({ career: c, careerId, isOpen, onClose, isLoading, error, onRetry, onEdit, onDelete }) {
  const path = careerPublicPath(c);
  const status = c ? statusOf(c.status) : null;
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={c ? c.title || 'Untitled job' : undefined}
      aria-label={c ? undefined : 'Job'}
      subtitle={c ? careerKind(c) || undefined : undefined}
      chips={
        c
          ? [{ id: 'status', label: status.label, color: status.color }, c.is_featured ? { id: 'featured', label: 'Featured', color: 'blue' } : null].filter(Boolean)
          : null
      }
      primaryAction={c ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(c) } : undefined}
      secondaryActions={c && path ? [{ id: 'view', label: 'View on site', icon: RiExternalLinkLine, onPress: () => openOnSite(path) }] : []}
      menuActions={c ? [{ id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(c) }] : []}
      sections={
        c
          ? [
              {
                id: 'summary',
                title: 'Summary',
                content: c.short_description ? <p className="break-words text-text-primary">{c.short_description}</p> : muted('No short description.'),
              },
              {
                id: 'details',
                title: 'Details',
                content: (
                  <DetailList
                    rows={[
                      ['Status', status.label],
                      ['Department', c.department || muted('None')],
                      ['Location', c.location || muted('None')],
                      ['Remote', c.is_remote ? 'Yes' : 'No'],
                      ['Type', c.employment_type || muted('—')],
                      ['Level', c.experience_level || muted('—')],
                      ['Experience', experienceText(c) || muted('—')],
                      ['Apply by', [c.application_email, c.application_url].filter(Boolean).join(' · ') || muted('The careers form')],
                      [
                        'On the site',
                        <>
                          <SiteLink path={path} />
                          {status.value !== 'open' ? <span className="block text-caption-1-regular text-text-secondary">Listed only while it is open.</span> : null}
                        </>,
                      ],
                      ['Published', formatDay(c.published_at) || muted('Not yet')],
                      ['Created', formatDay(c.created_at) || muted('—')],
                      ['Updated', formatDay(c.updated_at) || muted('—')],
                    ]}
                  />
                ),
              },
            ]
          : []
      }
      size="md"
      isLoading={!c && isLoading}
      error={!c && !isLoading && careerId ? error || 'This job isn’t on the list. It may have been deleted.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * CareersPage: /admin/careers, and /hr/careers (admin redesign Phase 5; was
 * app/admin/careers/page.js). Every job from GET /careers/admin (one
 * request, kept 30 s), filtered in the browser by status and the search.
 * The drawer (`?career=<id>`; `?open=` becomes `?career=`) shows the
 * summary. New and Edit go to the full-page editor under the dashboard it is
 * opened in; Delete asks for the title typed. No CSV. PARITY.md maps the old
 * page. Must sit inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function CareersPage() {
  return (
    <BoardRoot>
      <CareersBody />
    </BoardRoot>
  );
}

function CareersBody() {
  const router = useRouter();
  const base = useDashBase();
  const f = useUrlFilters(CAREERS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(CAREER_DRAWER_KEY);
  useOpenParam(CAREER_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...CAREERS_CACHE, fetchCareers);
  const all = data.data?.careers;
  const rows = useMemo(() => filterCareers(all, f.params), [all, f.params]);
  const career = findCareer(all, drawer.id);
  const { setData } = data;

  const [deleting, setDeleting] = useState(null);
  const edit = (c) => router.push(careerEditPath(base, c));
  const create = () => router.push(careerNewPath(base));

  const remove = async () => {
    const c = deleting;
    try {
      await careersApi.remove(c.id);
      if (String(drawer.id) === String(c.id)) drawer.close();
      setData((d) => (d ? { ...d, careers: d.careers.filter((x) => String(x.id) !== String(c.id)) } : d));
      toast.success(`“${c.title || 'The job'}” is deleted.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t delete the job.');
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
            <h1 className="text-title-1-semibold text-text-primary">Job postings</h1>
            <p className="text-body-regular text-text-secondary">Jobs on koott.in/careers. Open jobs are listed there; Edit opens the full editor.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={create}>
              New job
            </Button>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the jobs.'}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={CAREERS_FILTER_CONFIG} filters={f} page={CAREERS_VIEWS_PAGE} />
          <AdminTable
            aria-label="Job postings"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={COLUMNS}
            rowLabel={(c) => c.title || 'Untitled job'}
            onRowClick={(c) => drawer.open(c.id)}
            primaryAction={(c) => ({ label: 'Edit', variant: 'secondary', onAction: () => edit(c) })}
            rowActions={(c) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(c.id) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => edit(c) },
                careerPublicPath(c) ? { id: 'view', label: 'View on site', icon: RiExternalLinkLine, onAction: () => openOnSite(careerPublicPath(c)) } : null,
                { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(c) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search jobs" placeholder="Title, department or location" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={CAREERS_FILTER_CONFIG} filters={f} page={CAREERS_VIEWS_PAGE} />}
            noun="jobs"
            emptyIcon={RiBriefcaseLine}
            emptyMessage={filtered ? 'No jobs match these filters.' : 'No jobs yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : 'New job'}
            onEmptyAction={filtered ? clearAll : create}
          />
        </div>
      </div>

      <CareerDrawer
        career={career}
        careerId={drawer.id}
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
        title="Delete job"
        description={
          deleting
            ? `Delete “${deleting.title || deleting.slug}”? It comes off the careers page at once, and this can’t be undone. To stop taking applications but keep it, set it to Closed in the editor.`
            : undefined
        }
        expectedText={careerConfirmText(deleting)}
        inputLabel={deleting ? `Type “${careerConfirmText(deleting)}” to confirm` : undefined}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
