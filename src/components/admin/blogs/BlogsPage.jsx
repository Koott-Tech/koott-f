'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiAddLine, RiArticleLine, RiDeleteBinLine, RiEditLine, RiExternalLinkLine, RiEyeLine, RiRefreshLine } from '@remixicon/react';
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
import { DetailList, SiteLink, StatusChip, muted, openOnSite } from '../cms/cmsParts';
import {
  BLOGS_CACHE,
  BLOGS_FILTER_CONFIG,
  BLOGS_LIMIT,
  BLOGS_SCHEMA,
  BLOGS_VIEWS_PAGE,
  BLOG_DRAWER_KEY,
  blogConfirmText,
  blogCounts,
  blogEditPath,
  blogNewPath,
  blogPublicPath,
  blogsApi,
  fetchBlogs,
  filterBlogs,
  findBlog,
  formatDay,
  joinList,
  statusOf,
} from './blogsData';

/**
 * The cover thumbnail. Sized inline: the site's unlayered `img { height: auto }`
 * (globals.css) beats Tailwind's size utilities on <img>. A broken image falls
 * back to the empty box.
 */
function Thumb({ src, size = { width: 56, height: 40 } }) {
  const [broken, setBroken] = useState(false);
  const box = 'shrink-0 overflow-hidden rounded-lg border border-separator-border bg-background-secondary-default';
  if (!src || broken) {
    return (
      <span aria-hidden className={`${box} flex items-center justify-center text-foreground-icon-secondary`} style={size}>
        <RiArticleLine className="size-4" />
      </span>
    );
  }
  return (
    <span aria-hidden className={`${box} block`} style={size}>
      <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} style={{ ...size, objectFit: 'cover', display: 'block' }} />
    </span>
  );
}

const COLUMNS = [
  textColumn('title', 'Post', {
    className: 'min-w-72',
    format: (v, b) => (
      <span className="flex min-w-0 items-center gap-3">
        <Thumb src={b.featured_image_url} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v || 'Untitled post'}</span>
          {b.excerpt ? <span className="line-clamp-1 text-caption-1-regular text-text-secondary">{b.excerpt}</span> : null}
        </span>
      </span>
    ),
  }),
  textColumn('author_name', 'Author', { className: 'w-40 whitespace-nowrap', format: (v) => v || muted('—') }),
  textColumn('status', 'Status', { className: 'w-32 whitespace-nowrap', format: (v) => <StatusChip status={statusOf(v)} /> }),
  textColumn('published_at', 'Published', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  textColumn('created_at', 'Created', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  textColumn('slug', 'On the site', { className: 'w-56 max-w-56', format: (_v, b) => <SiteLink path={blogPublicPath(b)} /> }),
];

function BlogDrawer({ blog: b, blogId, isOpen, onClose, isLoading, error, onRetry, onEdit, onDelete }) {
  const path = blogPublicPath(b);
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={b ? b.title || 'Untitled post' : undefined}
      aria-label={b ? undefined : 'Blog post'}
      subtitle={b ? [b.author_name, formatDay(b.published_at || b.created_at)].filter(Boolean).join(' · ') : undefined}
      chips={b ? [{ id: 'status', label: statusOf(b.status).label, color: statusOf(b.status).color }] : null}
      primaryAction={b ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(b) } : undefined}
      secondaryActions={b && path ? [{ id: 'view', label: 'View on site', icon: RiExternalLinkLine, onPress: () => openOnSite(path) }] : []}
      menuActions={b ? [{ id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(b) }] : []}
      sections={
        b
          ? [
              b.featured_image_url
                ? {
                    id: 'cover',
                    title: null,
                    content: (
                      <img
                        src={b.featured_image_url}
                        alt=""
                        className="rounded-xl border border-separator-border object-cover"
                        style={{ width: '100%', height: 180, objectFit: 'cover' }}
                      />
                    ),
                  }
                : null,
              {
                id: 'summary',
                title: 'Summary',
                content: b.excerpt ? <p className="break-words text-text-primary">{b.excerpt}</p> : muted('No excerpt.'),
              },
              {
                id: 'details',
                title: 'Details',
                content: (
                  <DetailList
                    rows={[
                      ['Status', statusOf(b.status).label],
                      ['Author', b.author_name || muted('None')],
                      [
                        'On the site',
                        <>
                          <SiteLink path={path} />
                          {b.status !== 'published' ? <span className="block text-caption-1-regular text-text-secondary">Not public until it is published.</span> : null}
                        </>,
                      ],
                      ['Categories', joinList(b.categories) || muted('None')],
                      ['Tags', joinList(b.tags) || muted('None')],
                      ['Read time', b.read_time_minutes ? `${b.read_time_minutes} min` : muted('—')],
                      ['Published', formatDay(b.published_at) || muted('Not yet')],
                      ['Created', formatDay(b.created_at) || muted('—')],
                      ['Updated', formatDay(b.updated_at) || muted('—')],
                    ]}
                  />
                ),
              },
            ].filter(Boolean)
          : []
      }
      size="md"
      isLoading={!b && isLoading}
      error={!b && !isLoading && blogId ? error || 'This post isn’t on the list. It may have been deleted.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * BlogsPage: /admin/blogs, and /marketing/blogs (admin redesign Phase 5; was
 * the inline app/admin/blogs/page.js). The newest 200 posts from
 * GET /blogs/admin (one request, kept 30 s), filtered in the browser by
 * status and the search. The drawer (`?blog=<id>`; `?open=` becomes
 * `?blog=`) shows the summary. New and Edit go to the full-page editor under
 * the dashboard it is opened in; Delete asks for the title typed. No CSV.
 * PARITY.md maps the old page. Must sit inside <Suspense>; wraps itself in
 * its own BoardRoot.
 */
export default function BlogsPage() {
  return (
    <BoardRoot>
      <BlogsBody />
    </BoardRoot>
  );
}

function BlogsBody() {
  const router = useRouter();
  const base = useDashBase();
  const f = useUrlFilters(BLOGS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(BLOG_DRAWER_KEY);
  useOpenParam(BLOG_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...BLOGS_CACHE, fetchBlogs);
  const all = data.data?.blogs;
  const rows = useMemo(() => filterBlogs(all, f.params), [all, f.params]);
  const counts = useMemo(() => blogCounts(all), [all]);
  const blog = findBlog(all, drawer.id);
  const { setData } = data;
  const more = data.data && data.data.total > (all?.length || 0);

  const [deleting, setDeleting] = useState(null);
  const edit = (b) => router.push(blogEditPath(base, b));
  const create = () => router.push(blogNewPath(base));

  const remove = async () => {
    const b = deleting;
    try {
      await blogsApi.remove(b.id);
      if (String(drawer.id) === String(b.id)) drawer.close();
      setData((d) => (d ? { ...d, blogs: d.blogs.filter((x) => String(x.id) !== String(b.id)), total: Math.max(0, d.total - 1) } : d));
      toast.success(`“${b.title || 'The post'}” is deleted.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t delete the post.');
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
            <h1 className="text-title-1-semibold text-text-primary">Blog posts</h1>
            <p className="text-body-regular text-text-secondary">Posts on koott.in/blogs. Open one for its summary; Edit opens the full editor with its preview.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={create}>
              New post
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="All posts" value={shown(counts.total)} />
          <StatCard label="Published" value={shown(counts.published)} />
          <StatCard label="Drafts" value={shown(counts.draft)} />
          <StatCard label="Archived" value={shown(counts.archived)} />
        </div>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the posts.'}
          </p>
        ) : null}
        {more ? (
          <p className="text-body-regular text-text-secondary">
            Showing the newest {BLOGS_LIMIT} of {data.data.total} posts; filters and search apply to these.
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={BLOGS_FILTER_CONFIG} filters={f} page={BLOGS_VIEWS_PAGE} />
          <AdminTable
            aria-label="Blog posts"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={COLUMNS}
            rowLabel={(b) => b.title || 'Untitled post'}
            onRowClick={(b) => drawer.open(b.id)}
            primaryAction={(b) => ({ label: 'Edit', variant: 'secondary', onAction: () => edit(b) })}
            rowActions={(b) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(b.id) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => edit(b) },
                blogPublicPath(b) ? { id: 'view', label: 'View on site', icon: RiExternalLinkLine, onAction: () => openOnSite(blogPublicPath(b)) } : null,
                { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(b) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search posts" placeholder="Title, excerpt or author" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={BLOGS_FILTER_CONFIG} filters={f} page={BLOGS_VIEWS_PAGE} />}
            noun="posts"
            emptyIcon={RiArticleLine}
            emptyMessage={filtered ? 'No posts match these filters.' : 'No blog posts yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : 'New post'}
            onEmptyAction={filtered ? clearAll : create}
          />
        </div>
      </div>

      <BlogDrawer
        blog={blog}
        blogId={drawer.id}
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
        title="Delete blog post"
        description={deleting ? `Delete “${deleting.title || deleting.slug}”? It comes off the site at once, and this can’t be undone. To hide it but keep it, set it to Draft or Archived in the editor.` : undefined}
        expectedText={blogConfirmText(deleting)}
        inputLabel={deleting ? `Type “${blogConfirmText(deleting)}” to confirm` : undefined}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
