// Job applications (admin redesign Phase 5): applications from the careers
// pages, moved through Applied → Interview → Offer → Hired | Rejected.
//
// GET /api/careers/admin/applications?stage=&career_id= pages when ?page= is
// given (limit 50 by default, at most 500) and then answers
// { applications, stages, pagination: { page, limit, total } }, newest first.
// The table pages through it with useInfiniteList; both filters go to the
// server, so the CSV matches the table.
//
// URL keys:
//   filters  stage (applied | interview | offer | hired | rejected), career_id (<careers id>)
//   drawer   application=<id>; open=<id> (⌘K, inbox) becomes application=
import { staffFetch } from '@/lib/api/staff';

/** The drawer's URL key: ?application=<id>. */
export const APPLICATION_DRAWER_KEY = 'application';
/** Saved views page key. */
export const APPLICATIONS_VIEWS_PAGE = 'applications';
/** The list endpoint (lib/api/staff's staffFetch base), for paging and CSV. */
export const APPLICATIONS_ENDPOINT = '/careers/admin/applications';
export const PAGE_SIZE = 50;

export const STAGES = [
  { value: 'applied', label: 'Applied', color: 'blue' },
  { value: 'interview', label: 'Interview', color: 'purple' },
  { value: 'offer', label: 'Offer', color: 'yellow' },
  { value: 'hired', label: 'Hired', color: 'lime' },
  { value: 'rejected', label: 'Rejected', color: 'neutral' },
];
export const stageOf = (value) => STAGES.find((s) => s.value === value) || { value, label: value || 'Unknown', color: 'neutral' };

/** The useUrlFilters schema: both keys are the endpoint's own. */
export const APPLICATIONS_SCHEMA = {
  stage: { type: 'single', values: STAGES.map((s) => s.value) },
  career_id: { type: 'single' },
};

/** The URL filters → the endpoint's query (empty ones left out). */
export function apiParams(params = {}) {
  const out = {};
  if (params.stage) out.stage = String(params.stage);
  if (params.career_id) out.career_id = String(params.career_id);
  return out;
}

/** The list endpoint with the current filters, for exportUrl. */
export function exportUrlFor(params) {
  const qs = new URLSearchParams(apiParams(params)).toString();
  return `${APPLICATIONS_ENDPOINT}${qs ? `?${qs}` : ''}`;
}

/** Job filter options: the careers list (newest first), plus any job only seen on an application (a closed one). */
export function careerOptions(careers = [], rows = []) {
  const out = (careers || []).filter((c) => c?.id).map((c) => ({ value: String(c.id), label: c.title || 'Untitled job' }));
  (rows || []).forEach((a) => {
    if (a?.career_id && !out.some((o) => o.value === String(a.career_id))) {
      out.push({ value: String(a.career_id), label: a.career_title || 'Job' });
    }
  });
  return out;
}

/** FilterPanel config. */
export function applicationsFilterConfig({ careers = [], rows = [] } = {}) {
  return [
    { key: 'stage', label: 'Stage', type: 'select', options: STAGES.map(({ value, label }) => ({ value, label })), placeholder: 'Any stage' },
    { key: 'career_id', label: 'Job', type: 'select', options: careerOptions(careers, rows), placeholder: 'Any job' },
  ];
}

/** Interviews from an hour ago on, soonest first (the old page's "Upcoming interviews"). */
export function upcomingInterviews(rows, now = Date.now()) {
  return (rows || [])
    .filter((a) => a?.interview_at && new Date(a.interview_at).getTime() >= now - 3600e3)
    .sort((x, y) => new Date(x.interview_at) - new Date(y.interview_at));
}

export const findApplication = (rows, id) => (id ? (rows || []).find((a) => String(a.id) === String(id)) || null : null);

/* ------------------------------------------------------------- formatting */

const IST = 'Asia/Kolkata';
const IST_MS = 330 * 60000;

export const formatWhen = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: IST }) : '';
export const formatDay = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST }) : '';

/** ISO → { date: 'YYYY-MM-DD', time: 'HH:MM' } in IST ('' when unset). */
export function splitIst(iso) {
  if (!iso) return { date: '', time: '' };
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return { date: '', time: '' };
  const s = new Date(t + IST_MS).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
}

/** 'YYYY-MM-DD' + 'HH:MM' in IST → ISO, or null without a date. */
export function joinIst(date, time) {
  if (!date) return null;
  return new Date(`${date}T${time || '00:00'}:00+05:30`).toISOString();
}

/* ------------------------------------------------------------------ forms */

/** The interview and notes form's starting values. */
export function interviewValues(a) {
  const { date, time } = splitIst(a?.interview_at);
  return { date, time, interviewer: a?.interviewer || '', notes: a?.notes || '' };
}

export const validateInterview = (v) => ({
  time: v.date && !v.time ? 'Pick a time.' : null,
  date: v.time && !v.date ? 'Pick a date, or clear the time.' : null,
});

/** PATCH /careers/admin/applications/:id body, as the old Save sent it. */
export function interviewBody(v) {
  return {
    notes: String(v.notes || ''),
    interview_at: v.date ? joinIst(v.date, v.time) : null,
    interviewer: String(v.interviewer || '').trim(),
  };
}

/* ------------------------------------------------------------------- data */

/** useInfiniteList's fetchPage: one page of the list with the filters. */
export async function fetchApplicationsPage({ page, limit, params }) {
  const d = await staffFetch(APPLICATIONS_ENDPOINT, { query: { ...apiParams(params), page, limit } });
  const total = Number(d?.pagination?.total);
  return { rows: d?.applications || [], total: Number.isFinite(total) ? total : null };
}

/** useCachedLoad name + key for the job list (the Job filter), cached 30 s. */
export const CAREERS_CACHE = ['careers-admin', 'all'];

/** GET /careers/admin: admins get every job (status=all); HR gets the open ones. */
export async function fetchCareers() {
  const d = await staffFetch('/careers/admin', { query: { status: 'all', limit: 100 } });
  return { careers: d?.careers || [] };
}

/**
 * For a drawer opened on an application that isn't on the pages loaded so
 * far (a link, ⌘K): the newest 500, unfiltered, once (cached 30 s).
 */
export const RECENT_CACHE = ['applications-recent', 'all'];
export async function fetchRecentApplications() {
  const d = await staffFetch(APPLICATIONS_ENDPOINT);
  return { applications: d?.applications || [] };
}
