// Blogs (admin redesign Phase 5): the blog CMS list. The editor stays a full
// page (/admin/blogs/new, /admin/blogs/:id/edit); this list links to it.
//
// GET /api/blogs/admin?status=all&limit=200 → { blogs, pagination }: card
// fields only (no body, no view count), newest first. The server caps limit
// at 200, so this page asks once for the newest 200 and filters them in the
// browser (status and the search). No CSV on this endpoint.
// Admins, superadmins and Marketing (allowRoles('marketing')).
//   DELETE /blogs/admin/:id   removes the post (no undo)
// There is no publish toggle on the list: the editor sets the status.
//
// URL keys:
//   filters  q, status (published | draft | archived, comma list)
//   drawer   blog=<id>; open=<id> becomes blog=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';
import { formatDay, joinList, listParam, matchesText } from '../cms/cmsFormat';

export { formatDay, joinList };

/** The drawer's URL key: ?blog=<id>. */
export const BLOG_DRAWER_KEY = 'blog';
/** Saved views page key. */
export const BLOGS_VIEWS_PAGE = 'blogs';
/** The list endpoint (lib/api/staff's staffFetch base). */
export const BLOGS_ENDPOINT = '/blogs/admin';
/** The server's own cap on ?limit. */
export const BLOGS_LIMIT = 200;

export const STATUSES = [
  { value: 'published', label: 'Published', color: 'lime' },
  { value: 'draft', label: 'Draft', color: 'yellow' },
  { value: 'archived', label: 'Archived', color: 'neutral' },
];
export const statusOf = (value) =>
  STATUSES.find((s) => s.value === value) || { value: value || '', label: value ? String(value) : 'Unknown', color: 'neutral' };

/** The useUrlFilters schema. */
export const BLOGS_SCHEMA = {
  q: { type: 'text' },
  status: { type: 'multi', values: STATUSES.map((s) => s.value) },
};

/** FilterPanel config. */
export const BLOGS_FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: STATUSES.map(({ value, label }) => ({ value, label })) },
];

/** The filters, in the browser (the server's order, newest first, is kept). Search: title, excerpt, author, slug. */
export function filterBlogs(blogs, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const states = listParam(params.status);
  return (blogs || []).filter((b) => {
    if (states.length && !states.includes(b.status)) return false;
    if (!matchesText(q, b.title, b.excerpt, b.author_name, b.slug)) return false;
    return true;
  });
}

export const findBlog = (blogs, id) => (id ? (blogs || []).find((b) => String(b.id) === String(id)) || null : null);

/** { total, published, draft, archived } over every loaded post (the old page's stat cards). */
export function blogCounts(blogs) {
  const out = { total: 0, published: 0, draft: 0, archived: 0 };
  (blogs || []).forEach((b) => {
    out.total += 1;
    if (b.status in out && b.status !== 'total') out[b.status] += 1;
  });
  return out;
}

/** The post's public path (/blogs/<slug>), or null without a slug. */
export const blogPublicPath = (b) => (b?.slug ? `/blogs/${encodeURIComponent(b.slug)}` : null);

/** The editor routes under the dashboard the list is opened in (/admin, /marketing, …). */
export const blogEditPath = (base, b) => `${base}/blogs/${encodeURIComponent(b.id)}/edit`;
export const blogNewPath = (base) => `${base}/blogs/new`;

/** What the typed confirm asks for: the title (the slug for an untitled post). */
export const blogConfirmText = (b) => String(b?.title || '').trim() || String(b?.slug || '');

/* ------------------------------------------------------------------- data */

/** useCachedLoad name + key (cached 30 s). */
export const BLOGS_CACHE = ['blogs-admin', 'all'];

/** GET /blogs/admin?status=all&limit=200 → { blogs, total } (total: what the server counts, may be more than loaded). */
export async function fetchBlogs() {
  const d = await staffFetch(BLOGS_ENDPOINT, { query: { status: 'all', limit: BLOGS_LIMIT } });
  const blogs = Array.isArray(d?.blogs) ? d.blogs : [];
  const total = Number(d?.pagination?.total);
  return { blogs, total: Number.isFinite(total) && total > blogs.length ? total : blogs.length };
}

export const clearBlogsCache = () => clearCachedLoad(BLOGS_CACHE[0]);

export const blogsApi = {
  remove: (id) => staffFetch(`${BLOGS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
