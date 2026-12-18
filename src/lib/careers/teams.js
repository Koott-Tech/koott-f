/**
 * The careers page's team chips (story 6.3 requirement 3; Figma Careers v2
 * 10312:10072): All, Clinical, Care team, Builders, over koott-b 6.4's job
 * `team` ("clinical" | "care" | "builders" | null).
 *
 * The address keeps the choice as `?team=<id>`; All is the bare /jobs. An
 * unknown value is All. A job with no team shows under All only.
 */

export const TEAMS = [
  { id: 'clinical', label: 'Clinical' },
  { id: 'care', label: 'Care team' },
  { id: 'builders', label: 'Builders' },
];

export const ALL_TEAMS = { id: 'all', label: 'All' };

const IDS = new Set(TEAMS.map((t) => t.id));

/** `?team=` (a string, an array, undefined) → a team id, or null for All. */
export function parseTeam(value) {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && IDS.has(v) ? v : null;
}

/** The team's label ("Care team"), or null. */
export const teamLabel = (id) => TEAMS.find((t) => t.id === id)?.label || null;

/** The jobs a chip shows: every job for All (null); else only that team's. */
export const filterJobs = (jobs, team) => (team ? (jobs || []).filter((j) => j?.team === team) : (jobs || []));

/** /jobs or /jobs?team=<id>. */
export const teamHref = (team) => (team ? `/jobs?team=${team}` : '/jobs');

/**
 * A job's tags, in Figma's order: its team (lime), its type and its place
 * (grey). "Full-time", "Part-time" as written; nothing made up when a field is empty.
 */
export function jobTags(job) {
  const out = [];
  const team = teamLabel(job?.team);
  if (team) out.push({ label: team, tone: 'team' });
  const type = String(job?.employment_type || '').trim();
  if (type) out.push({ label: type.replace(/^(full|part)[\s_-]?time$/i, (_, a) => `${a[0].toUpperCase()}${a.slice(1).toLowerCase()}-time`), tone: 'plain' });
  const place = String(job?.location || '').trim();
  if (place) out.push({ label: place, tone: 'plain' });
  return out;
}
