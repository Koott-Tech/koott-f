// Blog calendar (admin redesign S7.3): planned → drafted → with a therapist
// → checked → published.
//
// GET  /api/blog-calendar → { items: [{ kind: 'plan' | 'post', stage, id,
//      title, date, taskId?, slug?, status?, reviewer?, reviewTaskId? }] }
//      (koott-b blogCalendarController.calendar). Plans are Marketing-team
//      tasks; posts are blogs with their newest review task.
// POST /api/blog-calendar/plan    { title, date: 'YYYY-MM-DD' | '', notes }
// POST /api/blog-calendar/review  { blog_id, therapist: 'psychologist:<id>' }
// Marketing, admins and superadmins (allowRoles('marketing')).
//
// URL keys: view (board | month), month (YYYY-MM).
import { staffFetch } from '@/lib/api/staff';

export const BLOG_CALENDAR_CACHE = ['blog-calendar', 'all'];

export const STAGES = [
  { value: 'planned', label: 'Planned', color: 'neutral', dot: 'bg-status-cancelled-dot' },
  { value: 'drafted', label: 'Drafted', color: 'blue', dot: 'bg-status-upcoming-dot' },
  { value: 'with_therapist', label: 'With a therapist', color: 'yellow', dot: 'bg-status-needs-marking-dot' },
  { value: 'checked', label: 'Checked', color: 'purple', dot: 'bg-status-purple-text' },
  { value: 'published', label: 'Published', color: 'lime', dot: 'bg-status-completed-dot' },
];
export const stageOf = (v) => STAGES.find((s) => s.value === v) || STAGES[0];

export const BLOG_CALENDAR_SCHEMA = {
  view: { type: 'single', values: ['board', 'month'], default: 'board', count: false },
  month: { type: 'single', count: false },
};

const IST_MS = 330 * 60000;
const pad = (n) => String(n).padStart(2, '0');

/** An ISO time → its India date 'YYYY-MM-DD', or null. */
export const istYmd = (iso) => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : new Date(t + IST_MS).toISOString().slice(0, 10);
};

/** "3 Dec" in India time, or ''. */
export function shortDay(iso) {
  const ymd = istYmd(iso);
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** This month in India time, 'YYYY-MM'. */
export const thisMonth = (now = Date.now()) => new Date(now + IST_MS).toISOString().slice(0, 7);

/** A 'YYYY-MM' from the URL, or this month when it isn't one. */
export const monthOrNow = (v, now) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v || '')) ? v : thisMonth(now));

/** 'YYYY-MM' moved by n months. */
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** "December 2026". */
export function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/**
 * The month's weeks for the grid, Sunday first: [[{ ymd, day } | null] × 7].
 */
export function monthWeeks(ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array(first).fill(null);
  for (let d = 1; d <= last; d += 1) cells.push({ ymd: `${ym}-${pad(d)}`, day: d });
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Items by stage value. */
export function byStage(items) {
  return Object.fromEntries(STAGES.map((s) => [s.value, (items || []).filter((i) => stageOf(i.stage).value === s.value)]));
}

/** Items by India date ('YYYY-MM-DD'), for the month grid. */
export function byDay(items) {
  const out = new Map();
  (items || []).forEach((i) => {
    const k = istYmd(i.date);
    if (!k) return;
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(i);
  });
  return out;
}

/** The line under a card's title (the old page's wording). */
export function itemLine(i) {
  if (i.stage === 'planned') return i.date ? `Target ${shortDay(i.date)}` : 'No date yet';
  if (i.stage === 'published') return `Published ${shortDay(i.date)}`;
  if (i.reviewer) return `${i.stage === 'checked' ? 'Checked by' : 'With'} ${i.reviewer}`;
  return `Updated ${shortDay(i.date)}`;
}

export const itemKey = (i) => `${i.kind}${i.id}`;

/** Where an item opens: a post's editor, a plan's task. */
export const itemHref = (base, i) => (i.kind === 'post' ? `${base}/blogs/${encodeURIComponent(i.id)}/edit` : i.taskId ? `${base}/tasks?task=${encodeURIComponent(i.taskId)}` : null);

/** Whether the post can go (again) to a therapist for a clinical check. */
export const canSendForReview = (i) => i.kind === 'post' && (i.stage === 'drafted' || i.stage === 'checked');

/* ------------------------------------------------------------------- data */

export async function fetchBlogCalendar() {
  const d = await staffFetch('/blog-calendar');
  return { items: Array.isArray(d?.items) ? d.items : [] };
}

export const blogCalendarApi = {
  plan: (body) => staffFetch('/blog-calendar/plan', { method: 'POST', body }),
  review: (body) => staffFetch('/blog-calendar/review', { method: 'POST', body }),
};

export const NEW_PLAN = { title: '', date: '', notes: '' };

export function validatePlan(v) {
  return { title: String(v.title || '').trim() ? null : 'Give the planned post a working title.' };
}
