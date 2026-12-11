// Teams (admin redesign Phase 5): Team A, B, C and so on, with members and
// a lead. GET /api/teams returns every team at once with its members and
// lead ({ teams }), no paging or filters, so the whole list goes to the
// table and the filters run in the browser.
//
// URL keys:
//   filters  q, kind (automatic,other), lead (with,without)
//   drawer   team=<team id>; open=<id> (⌘K) becomes team=<id>
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { teamsApi } from '@/lib/api/staff';

/** The drawer's URL key: ?team=<id>. */
export const TEAM_DRAWER_KEY = 'team';
/** Saved views page key. */
export const TEAMS_VIEWS_PAGE = 'teams';
/** The list endpoint (lib/api/staff's staffFetch base), for CSV. */
export const TEAMS_ENDPOINT = '/teams';
/** useCachedLoad name + key for the teams list (cached 30 s). */
export const TEAMS_CACHE = ['teams', 'all'];

/** Automatic tasks go to these teams by name, so they can't be deleted here. */
export const SYSTEM_TEAMS = ['Operations', 'HR', 'Marketing', 'Finance', 'Developers'];
export const isSystemTeam = (team) => SYSTEM_TEAMS.includes(team?.name);

export const KIND_OPTIONS = [
  { value: 'automatic', label: 'Gets automatic tasks' },
  { value: 'other', label: 'Other teams' },
];
export const LEAD_OPTIONS = [
  { value: 'with', label: 'Has a lead' },
  { value: 'without', label: 'No lead yet' },
];

export const TEAMS_SCHEMA = {
  q: { type: 'text' },
  kind: { type: 'multi', values: KIND_OPTIONS.map((o) => o.value) },
  lead: { type: 'multi', values: LEAD_OPTIONS.map((o) => o.value) },
};

export const TEAMS_FILTERS = [
  { key: 'kind', label: 'Kind', type: 'checkboxes', options: KIND_OPTIONS },
  { key: 'lead', label: 'Lead', type: 'checkboxes', options: LEAD_OPTIONS },
];

const list = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

/** Teams that match the flat URL params, in the server's order (A to Z). */
export function filterTeams(teams, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const kind = list(params.kind);
  const lead = list(params.lead);
  return (teams || []).filter((t) => {
    if (kind.length && !kind.includes(isSystemTeam(t) ? 'automatic' : 'other')) return false;
    if (lead.length && !lead.includes(t.lead ? 'with' : 'without')) return false;
    if (q) {
      const hay = [t.name, t.description, t.lead?.name, ...(t.members || []).map((m) => m.name)].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** "Asha, Ravi, Meera +2". */
export function memberSummary(team, shown = 3) {
  const names = (team?.members || []).map((m) => m.name);
  if (!names.length) return '';
  const rest = names.length - shown;
  return `${names.slice(0, shown).join(', ')}${rest > 0 ? ` +${rest}` : ''}`;
}

/** People who can be added: not already members. */
export function memberCandidates(people, team) {
  const keys = new Set((team?.members || []).map((m) => m.key));
  return (people || []).filter((p) => p?.key && !keys.has(p.key));
}

/** The team with a person added (as a member row). */
export function withMember(team, person) {
  if (!team || (team.members || []).some((m) => m.key === person.key)) return team;
  const [type, id] = String(person.key).split(':');
  return { ...team, members: [...(team.members || []), { key: person.key, type, id, name: person.name }] };
}

/** The team without a member; a lead who leaves is no longer lead (as the server does). */
export function withoutMember(team, key) {
  if (!team) return team;
  return {
    ...team,
    members: (team.members || []).filter((m) => m.key !== key),
    lead: team.lead?.key === key ? null : team.lead,
  };
}

/* ------------------------------------------------------------------ forms */

export const NO_LEAD = '__none';

export function teamFormValues(team) {
  return { name: team?.name || '', description: team?.description || '', lead: team?.lead?.key || '' };
}

export function validateTeam(v) {
  return { name: String(v.name || '').trim() ? null : 'A team needs a name.' };
}

/** POST /teams or PATCH /teams/:id body. */
export function teamBody(v) {
  return { name: String(v.name || '').trim(), description: String(v.description || '').trim(), lead: v.lead && v.lead !== NO_LEAD ? v.lead : null };
}

/* ------------------------------------------------------------------- data */

/** GET /teams → { teams }. */
export async function fetchTeams() {
  const d = await teamsApi.list();
  return { teams: d?.teams || [] };
}

export const clearTeamsCache = () => clearCachedLoad(...TEAMS_CACHE);
