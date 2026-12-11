// People (admin redesign Phase 5): everyone who works at Koott, staff
// logins and therapists. GET /api/people returns every person at once
// ({ people, teams, roles }), with no paging or filters, so the whole list
// goes to the table and the filters run in the browser.
//
// URL keys:
//   filters  q, role (comma list), team (<id> | none), status (active | offboarded | all)
//   drawer   person=<person key, e.g. user:<id>>; open=<id or key> (⌘K) becomes person=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { peopleApi } from '@/lib/api/staff';

/** The drawer's URL key: ?person=<key>. */
export const PERSON_DRAWER_KEY = 'person';
/** Saved views page key. */
export const PEOPLE_VIEWS_PAGE = 'people';
/** The list endpoint (lib/api/staff's staffFetch base), for CSV. */
export const PEOPLE_ENDPOINT = '/people';

export const NO_TEAM = 'none';

export const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'offboarded', label: 'Offboarded' },
  { value: 'all', label: 'Everyone' },
];

export const CALENDAR = {
  connected: { label: 'Calendar connected', color: 'lime' },
  needs_reconnect: { label: 'Calendar needs reconnecting', color: 'rose' },
  not_connected: { label: 'Calendar not connected', color: 'neutral' },
};

export const ROLE_COLOR = {
  superadmin: 'purple',
  admin: 'purple',
  operations: 'blue',
  hr: 'cyan',
  marketing: 'orange',
  finance: 'yellow',
  staff: 'neutral',
  psychologist: 'lime',
};

/** The useUrlFilters schema. Status starts at Active, as on the old page. */
export const PEOPLE_SCHEMA = {
  q: { type: 'text' },
  role: { type: 'multi' },
  team: { type: 'single' },
  status: { type: 'single', values: STATUS_OPTIONS.map((o) => o.value), default: 'active' },
};

/** Every role a person can have, for the filter: Superadmin, the onboardable roles, Therapist. */
export function roleFilterOptions(roles = []) {
  const out = [{ value: 'superadmin', label: 'Superadmin' }];
  (roles || []).forEach((r) => {
    if (!out.some((o) => o.value === r.value)) out.push({ value: r.value, label: r.label });
  });
  if (!out.some((o) => o.value === 'psychologist')) out.push({ value: 'psychologist', label: 'Therapist' });
  return out;
}

/** FilterPanel config from the people answer's roles and teams. */
export function peopleFilterConfig({ roles = [], teams = [] } = {}) {
  return [
    { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS, placeholder: 'Everyone' },
    { key: 'role', label: 'Role', type: 'checkboxes', options: roleFilterOptions(roles) },
    {
      key: 'team',
      label: 'Team',
      type: 'select',
      placeholder: 'Any team',
      options: [...(teams || []).map((t) => ({ value: String(t.id), label: t.name })), { value: NO_TEAM, label: 'No team' }],
    },
  ];
}

const list = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

/**
 * People that match the flat URL params, A to Z (the old page's order).
 * status: 'active', 'offboarded', or 'all' / missing for everyone (the URL
 * schema's default puts 'active' in the params).
 */
export function filterPeople(people, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const roles = list(params.role);
  const team = params.team ? String(params.team) : '';
  const status = String(params.status || 'all');
  return (people || [])
    .filter((p) => {
      if (status === 'active' && !p.active) return false;
      if (status === 'offboarded' && p.active) return false;
      if (roles.length && !roles.includes(p.role)) return false;
      if (team) {
        const ids = (p.teams || []).map((t) => String(t.id));
        if (team === NO_TEAM ? ids.length : !ids.includes(team)) return false;
      }
      if (q && !`${p.name || ''} ${p.email || ''} ${p.jobTitle || ''}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

/** The person a drawer id names: their key (user:<id>), or a bare id from ?open=. */
export function findPerson(people, id) {
  if (!id) return null;
  const s = String(id);
  return (people || []).find((p) => p.key === s) || (people || []).find((p) => String(p.id) === s) || null;
}

/** May the signed-in person offboard p? Not a superadmin, not themselves, only while active. */
export function canOffboard(p, me) {
  if (!p || !p.active || p.role === 'superadmin') return false;
  return !(me?.id && p.key === `user:${me.id}`);
}

export const formatDay = (ymd) => {
  if (!ymd) return '';
  const d = new Date(String(ymd).length === 10 ? `${ymd}T12:00:00` : ymd);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const teamNames = (p) => (p?.teams || []).map((t) => t.name).join(', ');

/* ------------------------------------------------------------------ forms */

export const ONBOARD_DEFAULTS = Object.freeze({ name: '', email: '', role: 'staff', team_id: '', start_date: '', job_title: '', phone: '' });

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Onboard form checks (the server's own, worded the same). */
export function validateOnboard(v) {
  return {
    name: String(v.name || '').trim() ? null : 'Enter their full name.',
    email: EMAIL_RE.test(String(v.email || '').trim()) ? null : 'Enter a valid work email.',
    role: v.role ? null : 'Pick a role.',
  };
}

/** POST /people/onboard body. */
export function onboardBody(v) {
  return {
    name: String(v.name || '').trim(),
    email: String(v.email || '').trim(),
    role: v.role,
    team_id: v.team_id || '',
    start_date: v.start_date || '',
    job_title: String(v.job_title || '').trim(),
    phone: String(v.phone || '').trim(),
  };
}

/** The edit form's starting values for a person. */
export function editValues(p) {
  return {
    role: p?.role || '',
    jobTitle: p?.jobTitle || '',
    startDate: p?.startDate ? String(p.startDate).slice(0, 10) : '',
    phone: p?.phone || '',
    teamIds: (p?.teams || []).map((t) => String(t.id)),
  };
}

/** Can the role be changed on this person here? Staff logins only, never the superadmin. */
export const roleEditable = (p) => p?.type === 'user' && p?.role !== 'superadmin';

/** PATCH /people/:type/:id body; the role only when it changed (as before). */
export function editBody(v, p) {
  return {
    job_title: v.jobTitle || '',
    start_date: v.startDate || '',
    phone: v.phone || '',
    team_ids: v.teamIds || [],
    ...(roleEditable(p) && v.role && v.role !== p.role ? { role: v.role } : {}),
  };
}

/** The edit form's role options: the onboardable roles, plus the person's own if it isn't one. */
export function editRoleOptions(roles = [], p) {
  const out = (roles || []).map((r) => ({ value: r.value, label: r.label }));
  if (p?.role && !out.some((o) => o.value === p.role)) out.unshift({ value: p.role, label: p.roleLabel || p.role });
  return out;
}

/** A person after a local change (offboard / reactivate), as the list shows it. */
export function withActive(p, active) {
  return { ...p, active, offboardedAt: active ? null : p.offboardedAt || new Date().toISOString() };
}

/* ------------------------------------------------------------------- data */

/** useCachedLoad name + key for the people list (cached 30 s). */
export const PEOPLE_CACHE = ['people', 'all'];

/** GET /people → { people, teams, roles }. */
export async function fetchPeople() {
  const d = await peopleApi.list();
  return { people: d?.people || [], teams: d?.teams || [], roles: d?.roles || [] };
}

export const clearPeopleCache = () => clearCachedLoad(...PEOPLE_CACHE);
