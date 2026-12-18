// Careers (admin redesign Phase 5): the job postings CMS list. The editor
// stays a full page (/admin/careers/new, /admin/careers/:id/edit); this list
// links to it.
//
// GET /api/careers/admin?status=all&limit=500 → { careers, pagination }:
// every column, newest first. Not paged here (a small set): one request,
// filtered in the browser (status and the search). No CSV on this endpoint.
// Admins, superadmins and HR (allowRoles('hr')). Note: the server applies
// the status filter only for admins and superadmins; HR gets open jobs only
// (careerController isAdminContext), as with the old page.
//   DELETE /careers/admin/:id   removes the job (no undo)
// There is no publish toggle on the list: the editor sets the status.
//
// URL keys:
//   filters  q, status (open | draft | closed | archived, comma list)
//   drawer   career=<id>; open=<id> becomes career=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';
import { formatDay, listParam, matchesText } from '../cms/cmsFormat';

export { formatDay };

/** The drawer's URL key: ?career=<id>. */
export const CAREER_DRAWER_KEY = 'career';
/** Saved views page key. */
export const CAREERS_VIEWS_PAGE = 'careers';
/** The list endpoint (lib/api/staff's staffFetch base). */
export const CAREERS_ENDPOINT = '/careers/admin';
/** How many jobs one request asks for (the server has no cap; the old page got its default 20). */
export const CAREERS_LIMIT = 500;

export const STATUSES = [
  { value: 'open', label: 'Open', color: 'lime' },
  { value: 'draft', label: 'Draft', color: 'yellow' },
  { value: 'closed', label: 'Closed', color: 'neutral' },
  { value: 'archived', label: 'Archived', color: 'gray' },
];
export const statusOf = (value) => {
  const v = String(value || '').toLowerCase();
  return STATUSES.find((s) => s.value === v) || { value: v, label: v || 'Unknown', color: 'neutral' };
};

/** The useUrlFilters schema. */
export const CAREERS_SCHEMA = {
  q: { type: 'text' },
  status: { type: 'multi', values: STATUSES.map((s) => s.value) },
};

/** FilterPanel config. */
export const CAREERS_FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: STATUSES.map(({ value, label }) => ({ value, label })) },
];

/** The filters, in the browser (newest first, as the server sends them). Search: title, department, location, summary. */
export function filterCareers(careers, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const states = listParam(params.status);
  return (careers || []).filter((c) => {
    if (states.length && !states.includes(String(c.status || '').toLowerCase())) return false;
    return matchesText(q, c.title, c.department, c.location, c.short_description, c.slug);
  });
}

export const findCareer = (careers, id) => (id ? (careers || []).find((c) => String(c.id) === String(id)) || null : null);

/** The job's public path (/jobs/<slug>; /career was its copy until story 6.3), or null without a slug. */
export const careerPublicPath = (c) => (c?.slug ? `/jobs/${encodeURIComponent(c.slug)}` : null);

/** The editor routes under the dashboard the list is opened in (/admin, /hr, …). */
export const careerEditPath = (base, c) => `${base}/careers/${encodeURIComponent(c.id)}/edit`;
export const careerNewPath = (base) => `${base}/careers/new`;

/** What the typed confirm asks for: the title (the slug for an untitled job). */
export const careerConfirmText = (c) => String(c?.title || '').trim() || String(c?.slug || '');

/** "Remote · Full-time · Mid level": the job's kind, for the drawer subtitle. */
export function careerKind(c) {
  return [c?.department, c?.is_remote ? 'Remote' : c?.location, c?.employment_type].filter(Boolean).join(' · ');
}

/** "2–5 years", "3+ years", "Up to 2 years" or '' (min / max experience). */
export function experienceText(c) {
  const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const min = num(c?.min_experience_years);
  const max = num(c?.max_experience_years);
  if (min != null && max != null) return min === max ? `${min} years` : `${min}–${max} years`;
  if (min != null) return `${min}+ years`;
  if (max != null) return `Up to ${max} years`;
  return '';
}

/* ------------------------------------------------------------------- data */

/** useCachedLoad name + key (cached 30 s). */
export const CAREERS_CACHE = ['careers-admin', 'all'];

/** GET /careers/admin?status=all&limit=500 → { careers }. */
export async function fetchCareers() {
  const d = await staffFetch(CAREERS_ENDPOINT, { query: { status: 'all', limit: CAREERS_LIMIT } });
  return { careers: Array.isArray(d?.careers) ? d.careers : [] };
}

export const clearCareersCache = () => clearCachedLoad(CAREERS_CACHE[0]);

export const careersApi = {
  remove: (id) => staffFetch(`${CAREERS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
