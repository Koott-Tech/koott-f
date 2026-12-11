// Hero pages (admin redesign S7.3): the CMS lists of the site's page-builder
// pages that share one shape: Assessment pages (/assessments/<slug>) and
// Better Parenting (/better-parenting/<slug>). Each kind has its own data
// module (assessmentPages/assessmentPagesData.js,
// betterParenting/betterParentingData.js) built with heroPagesKind(); the
// list itself is cms/HeroPagesList.jsx.
//
// GET <endpoint>?limit=200 → { <listField>: [row], pagination }: every
// column of the row (slug, status, hero_title, hero_subtext,
// hero_image_url, seo_title, seo_description, menu_order, created_at,
// updated_at, …), newest created first. The server has no cap on limit; the
// old pages asked for 20 and showed no more. One request, filtered in the
// browser (status and the search). No CSV on these endpoints.
//   DELETE <endpoint>/:id   removes the page (no undo)
// There is no publish toggle on the lists (the old pages had none); the
// builder sets the status.
//
// URL keys:
//   filters  q, status (published | draft, comma list)
//   drawer   <drawerKey>=<id>; open=<id> becomes <drawerKey>=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';
import { formatDay, listParam, matchesText } from './cmsFormat';

export { formatDay };

/** How many pages one request asks for. */
export const HERO_PAGES_LIMIT = 200;

export const HERO_STATUSES = [
  { value: 'published', label: 'Published', color: 'lime' },
  { value: 'draft', label: 'Draft', color: 'yellow' },
];
export const heroStatusOf = (value) =>
  HERO_STATUSES.find((s) => s.value === value) || { value: value || '', label: value ? String(value) : 'Draft', color: 'neutral' };

/** The useUrlFilters schema (the same for every kind). */
export const HERO_PAGES_SCHEMA = {
  q: { type: 'text' },
  status: { type: 'multi', values: HERO_STATUSES.map((s) => s.value) },
};

/** FilterPanel config. */
export const HERO_PAGES_FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: HERO_STATUSES.map(({ value, label }) => ({ value, label })) },
];

/** The page's name: its hero title, else its SEO title, else "Untitled page". */
export const heroPageTitle = (p) => String(p?.hero_title || '').trim() || String(p?.seo_title || '').trim() || 'Untitled page';

/** What the typed confirm asks for: the hero title, else the slug. */
export const heroPageConfirmText = (p) => String(p?.hero_title || '').trim() || String(p?.slug || '');

/** The filters, in the browser (the server's order is kept). Search: hero title, slug, SEO title (the server's own search fields). */
export function filterHeroPages(pages, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const states = listParam(params.status);
  return (pages || []).filter((p) => {
    if (states.length && !states.includes(heroStatusOf(p.status).value)) return false;
    return matchesText(q, p.hero_title, p.slug, p.seo_title);
  });
}

export const findHeroPage = (pages, id) => (id ? (pages || []).find((p) => String(p.id) === String(id)) || null : null);

/** { total, published, draft } over every loaded page. */
export function heroPageCounts(pages) {
  const out = { total: 0, published: 0, draft: 0 };
  (pages || []).forEach((p) => {
    out.total += 1;
    if (heroStatusOf(p.status).value === 'published') out.published += 1;
    else out.draft += 1;
  });
  return out;
}

/**
 * One kind of hero page. spec:
 * - id: cache name and saved-views page key ('assessment-pages')
 * - endpoint: the lib/api/staff path ('/assessments/admin'); listField: the
 *   answer's array ('assessments')
 * - drawerKey: the URL key (?assessmentPage=<id>)
 * - publicBase: the site path ('/assessments')
 * - editorBase(dashBase): where the create and edit routes are for the
 *   dashboard the list is opened in ('/admin' or '/marketing')
 * - text: { heading, description, noun, one, newLabel, empty, search }
 */
export function heroPagesKind(spec) {
  const cache = [spec.id, 'all'];
  const publicPath = (p) => (p?.slug ? `${spec.publicBase}/${encodeURIComponent(p.slug)}` : null);
  return {
    ...spec,
    cache,
    viewsPage: spec.id,
    publicPath,
    /** "/assessments/adhd" as text, for the table and drawer. */
    pathText: (p) => `${spec.publicBase}/${p?.slug || ''}`,
    newPath: (dashBase) => `${spec.editorBase(dashBase)}${spec.publicBase}/create`,
    editPath: (dashBase, p) => `${spec.editorBase(dashBase)}${spec.publicBase}/edit/${encodeURIComponent(p.id)}`,
    /** GET <endpoint>?limit=200 → { pages, total } (total: the server's count, may be more than loaded). */
    fetch: async () => {
      const d = await staffFetch(spec.endpoint, { query: { limit: HERO_PAGES_LIMIT } });
      const list = d?.[spec.listField];
      const pages = Array.isArray(list) ? list : [];
      const total = Number(d?.pagination?.total);
      return { pages, total: Number.isFinite(total) && total > pages.length ? total : pages.length };
    },
    remove: (id) => staffFetch(`${spec.endpoint}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    clearCache: () => clearCachedLoad(cache[0]),
  };
}
