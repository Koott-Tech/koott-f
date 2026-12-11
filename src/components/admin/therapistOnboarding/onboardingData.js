// Therapist onboarding (admin redesign Phase 5): each active therapist's
// onboarding steps, worked out by the server from their record.
// GET /api/people/therapist-onboarding returns every therapist at once
// ({ therapists: [{ id, name, email, designation, steps, done, total, createdAt }] },
// least done first), no paging or filters, so the whole list goes to the
// table and the filters run in the browser.
//
// URL keys:
//   filters  q, progress (incomplete,complete), missing (login,profile,…)
//   drawer   onboarding=<psychologist id>; open=<id> (⌘K) becomes onboarding=<id>
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';

/** The drawer's URL key: ?onboarding=<psychologist id>. */
export const ONBOARDING_DRAWER_KEY = 'onboarding';
/** Saved views page key. */
export const ONBOARDING_VIEWS_PAGE = 'therapist-onboarding';
/** The list endpoint (lib/api/staff's staffFetch base), for CSV. */
export const ONBOARDING_ENDPOINT = '/people/therapist-onboarding';
/** useCachedLoad name + key (cached 30 s). */
export const ONBOARDING_CACHE = ['therapistOnboarding', 'all'];

/** The server's steps, in its order. */
export const STEP_OPTIONS = [
  { value: 'login', label: 'Login created' },
  { value: 'profile', label: 'Profile, photo and bio' },
  { value: 'pricing', label: 'Session pricing' },
  { value: 'availability', label: 'Working hours' },
  { value: 'calendar', label: 'Google Calendar' },
  { value: 'group', label: 'Therapist group' },
];

export const PROGRESS_OPTIONS = [
  { value: 'incomplete', label: 'Still onboarding' },
  { value: 'complete', label: 'All steps done' },
];

export const ONBOARDING_SCHEMA = {
  q: { type: 'text' },
  progress: { type: 'multi', values: PROGRESS_OPTIONS.map((o) => o.value) },
  missing: { type: 'multi', values: STEP_OPTIONS.map((o) => o.value) },
};

export const ONBOARDING_FILTERS = [
  { key: 'progress', label: 'Progress', type: 'checkboxes', options: PROGRESS_OPTIONS },
  { key: 'missing', label: 'Still to do', type: 'checkboxes', options: STEP_OPTIONS },
];

/**
 * Where each missing step is done, as on the old page, on this dashboard
 * (base '/admin' or '/hr'). The Therapists links open that therapist's
 * drawer; the calendar step is a task to the therapist instead (see
 * calendarTask).
 */
export function stepLink(key, base, id) {
  const therapist = `${base}/therapists?therapist=${encodeURIComponent(id)}`;
  switch (key) {
    case 'login':
      return { label: 'Set a login', href: therapist };
    case 'profile':
      return { label: 'Edit profile', href: therapist };
    case 'pricing':
      return { label: 'Set pricing', href: therapist };
    case 'availability':
      return { label: 'Working hours', href: therapist };
    case 'group':
      return { label: 'Add to a group', href: `${base}/therapist-groups` };
    default:
      return null;
  }
}

const list = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

export const isComplete = (t) => Number(t?.done) >= Number(t?.total) && Number(t?.total) > 0;
export const missingSteps = (t) => (t?.steps || []).filter((s) => !s.done);
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

/**
 * Therapists that match the flat URL params, in the server's order.
 * missing: every chosen step must still be to do.
 */
export function filterOnboarding(rows, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const progress = list(params.progress);
  const missing = list(params.missing);
  return (rows || []).filter((t) => {
    if (progress.length && !progress.includes(isComplete(t) ? 'complete' : 'incomplete')) return false;
    if (missing.length) {
      const open = new Set(missingSteps(t).map((s) => s.key));
      if (!missing.every((k) => open.has(k))) return false;
    }
    if (q && !`${t.name || ''} ${t.email || ''} ${t.designation || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

const DAY = 864e5;

/** The "Connect your Google Calendar" task for a therapist (due in 2 days), as before. */
export function calendarTask(t, now = Date.now()) {
  return {
    title: 'Connect your Google Calendar',
    assignee_type: 'psychologist',
    assignee_id: t.id,
    priority: 'high',
    deadline: new Date(now + 2 * DAY).toISOString(),
    details: 'Open Settings in your dashboard and click "Connect Google Calendar".',
    link_type: 'url',
    link_url: '/psychologist/settings',
    link_label: 'Calendar settings',
  };
}

/** The 10-step onboarding checklist task for a therapist (due in 14 days), as before. */
export function checklistTask(t, now = Date.now()) {
  return {
    template_key: 'therapist_onboarding',
    assignee_type: 'psychologist',
    assignee_id: t.id,
    title: `Your Koott onboarding, ${firstName(t.name)}`,
    deadline: new Date(now + 14 * DAY).toISOString(),
  };
}

export const formatDay = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** GET /people/therapist-onboarding → { therapists }. */
export async function fetchOnboarding() {
  const d = await staffFetch(ONBOARDING_ENDPOINT);
  return { therapists: d?.therapists || [] };
}

export const clearOnboardingCache = () => clearCachedLoad(...ONBOARDING_CACHE);
