// Calendar sync (admin redesign S3.5): every active therapist's Google
// Calendar connection, from GET /api/people (the HR people list), with a
// one-click task asking them to connect or reconnect.

/** The three states, in the order the page shows them. */
export const STATES = [
  { value: 'needs_reconnect', label: 'Needs reconnecting', color: 'rose' },
  { value: 'not_connected', label: 'Not connected', color: 'neutral' },
  { value: 'connected', label: 'Connected', color: 'lime' },
];
export const STATE_BY_VALUE = Object.fromEntries(STATES.map((s) => [s.value, s]));
export const stateOf = (value) => STATE_BY_VALUE[value] || STATE_BY_VALUE.not_connected;

/** Active therapists only, unconnected first, then by name (as the HR page). */
export function therapistsOf(people) {
  return (people || [])
    .filter((p) => p.type === 'psychologist' && p.active)
    .sort((a, b) => (a.calendar === 'connected') - (b.calendar === 'connected') || String(a.name || '').localeCompare(String(b.name || '')));
}

/** { connected: n, needs_reconnect: n, not_connected: n } */
export function countsOf(rows) {
  const out = { connected: 0, needs_reconnect: 0, not_connected: 0 };
  (rows || []).forEach((p) => {
    out[p.calendar] = (out[p.calendar] || 0) + 1;
  });
  return out;
}

/** Rows matching the URL params { q, state: [] }. */
export function filterTherapists(rows, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const state = Array.isArray(params.state) ? params.state : [];
  return (rows || []).filter((p) => {
    if (state.length && !state.includes(p.calendar)) return false;
    if (q && !`${p.name || ''} ${p.email || ''} ${p.jobTitle || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** The POST /api/tasks body the HR page sends: due in two days, high priority, linked to Settings. */
export function connectTaskBody(p, now = Date.now()) {
  return {
    title: p.calendar === 'not_connected' ? 'Connect your Google Calendar' : 'Reconnect your Google Calendar',
    assignee_type: 'psychologist',
    assignee_id: p.id,
    priority: 'high',
    deadline: new Date(now + 2 * 864e5).toISOString(),
    details: 'Open Settings in your dashboard and click "Connect Google Calendar". Your sessions then appear in your calendar with their Meet links.',
    link_type: 'url',
    link_url: '/psychologist/settings',
    link_label: 'Calendar settings',
  };
}

export const askLabel = (p) => `Ask to ${p.calendar === 'not_connected' ? 'connect' : 'reconnect'}`;
