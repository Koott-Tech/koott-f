// Event pages (admin redesign Phase 5): the CMS list of /event-details/<slug>
// pages. The builder stays a full page (/admin/events-cms/create for the
// slug, /admin/events-cms/:id/edit for the form and live preview); this list
// links to it.
//
// GET /api/event-pages/admin?limit=200 → { pages, pagination }: id, slug,
// status (published | draft, from is_published), seo_title,
// seo_description, canonical_url, cms_data, created_at, updated_at; the
// most recently updated first. One request, filtered in the browser (status
// and the search). No CSV on this endpoint. Admins, superadmins and
// Marketing (allowRoles('marketing')); the route has its own limit of 120
// requests / 15 min.
//   DELETE /event-pages/admin/:id   removes the page (no undo)
// There is no publish toggle on the list (the old one had none); the
// builder sets the status.
//
// URL keys:
//   filters  q, status (published | draft, comma list)
//   drawer   eventPage=<id>; open=<id> becomes eventPage=
import { eventHref } from '@/lib/wixPaths';
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';
import { formatDay, listParam, matchesText } from '../cms/cmsFormat';

export { formatDay };

/** The drawer's URL key: ?eventPage=<id>. */
export const EVENT_PAGE_DRAWER_KEY = 'eventPage';
/** Saved views page key. */
export const EVENT_PAGES_VIEWS_PAGE = 'event-pages';
/** The list endpoint (lib/api/staff's staffFetch base). */
export const EVENT_PAGES_ENDPOINT = '/event-pages/admin';
/** How many pages one request asks for (the old page asked for 50). */
export const EVENT_PAGES_LIMIT = 200;

export const STATUSES = [
  { value: 'published', label: 'Published', color: 'lime' },
  { value: 'draft', label: 'Draft', color: 'yellow' },
];
export const statusOf = (value) => STATUSES.find((s) => s.value === value) || STATUSES[1];

/** The useUrlFilters schema. */
export const EVENT_PAGES_SCHEMA = {
  q: { type: 'text' },
  status: { type: 'multi', values: STATUSES.map((s) => s.value) },
};

/** FilterPanel config. */
export const EVENT_PAGES_FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: STATUSES.map(({ value, label }) => ({ value, label })) },
];

/** The page's name: its SEO title, else "Untitled page". */
export const eventPageTitle = (p) => String(p?.seo_title || '').trim() || 'Untitled page';

/** The filters, in the browser (the server's order is kept). Search: slug, SEO title (as before), description. */
export function filterEventPages(pages, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const states = listParam(params.status);
  return (pages || []).filter((p) => {
    if (states.length && !states.includes(statusOf(p.status).value)) return false;
    return matchesText(q, p.slug, p.seo_title, p.seo_description);
  });
}

export const findEventPage = (pages, id) => (id ? (pages || []).find((p) => String(p.id) === String(id)) || null : null);

/** The page's public path (/event-details/<slug>, lib/wixPaths), or null without a slug. */
export const eventPagePublicPath = (p) => eventHref(p?.slug);

/** The builder routes under the dashboard the list is opened in (/admin, /marketing, …). */
export const eventPageEditPath = (base, p) => `${base}/events-cms/${encodeURIComponent(p.id)}/edit`;
export const eventPageNewPath = (base) => `${base}/events-cms/create`;

/** What the typed confirm asks for: the SEO title, else the slug. */
export const eventPageConfirmText = (p) => String(p?.seo_title || '').trim() || String(p?.slug || '');

/* ------------------------------------------------------------------- data */

/** useCachedLoad name + key (cached 30 s). */
export const EVENT_PAGES_CACHE = ['event-pages-admin', 'all'];

/** GET /event-pages/admin?limit=200 → { pages, total } (total: the server's count, may be more than loaded). */
export async function fetchEventPages() {
  const d = await staffFetch(EVENT_PAGES_ENDPOINT, { query: { limit: EVENT_PAGES_LIMIT } });
  const pages = Array.isArray(d?.pages) ? d.pages : [];
  const total = Number(d?.pagination?.total);
  return { pages, total: Number.isFinite(total) && total > pages.length ? total : pages.length };
}

export const clearEventPagesCache = () => clearCachedLoad(EVENT_PAGES_CACHE[0]);

export const eventPagesApi = {
  remove: (id) => staffFetch(`${EVENT_PAGES_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
