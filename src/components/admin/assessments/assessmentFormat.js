import { childNameOf } from '@/lib/childName';

/**
 * Assessment sessions (admin redesign S3.6): the old page's grouping and
 * labels, as plain functions. An assessment is bought as one package of
 * three sessions; the page shows one row per package (assessment, client,
 * payment) with its three slots.
 */

export const SLOTS = [1, 2, 3];
const TOTAL = 3;

/** The progress filter (?progress=), as the old "Filter by Status" select. */
export const PROGRESS = [
  { value: 'completed', label: 'Completed (3/3)', short: 'Completed', color: 'lime' },
  { value: 'in-progress', label: 'In Progress (1/3 or 2/3)', short: 'In Progress', color: 'blue' },
  { value: 'pending', label: 'Pending (0/3)', short: 'Pending', color: 'yellow' },
];
export const progressMeta = (value) => PROGRESS.find((p) => p.value === value) || PROGRESS[2];

/** A session's status chip (unknown statuses show as Pending, as before). */
const SESSION_STATUS = {
  booked: { label: 'Booked', color: 'blue' },
  reserved: { label: 'Reserved', color: 'yellow' },
  completed: { label: 'Completed', color: 'lime' },
  pending: { label: 'Pending', color: 'neutral' },
  cancelled: { label: 'Cancelled', color: 'rose' },
};
export const sessionStatus = (status) => SESSION_STATUS[status] || SESSION_STATUS.pending;

/** Only assessment sessions (the old page's filter on the sessions list). */
export const isAssessment = (s) => s?.session_type === 'assessment' || s?.type === 'assessment';

/** One package's key: assessment, client and payment, as the old page. */
export const groupKeyOf = (s) => `${s.assessment_id}_${s.client_id}_${s.payment_id || 'no-payment'}`;

const fullName = (p) => `${p?.first_name || ''} ${p?.last_name || ''}`.trim();

/** Child name first, then the parent's name, as the old page. */
export const clientName = (client, fallback = 'Unknown Client') => childNameOf(client) || fullName(client) || fallback;

/** "Dr. First Last", as the old page. */
export const therapistName = (p) => (p ? `Dr. ${fullName(p)}`.trim() : '');

export const assessmentTitle = (a) => a?.hero_title || a?.seo_title || 'Assessment';

/** completed (3/3), in-progress (1–2/3) or pending (0/3). */
export function progressOf(completed) {
  if (completed >= TOTAL) return 'completed';
  return completed > 0 ? 'in-progress' : 'pending';
}

/** "2026-12-07" (a local date) → "Dec 7, 2026"; nothing → "Not scheduled". */
export function formatDate(value) {
  if (!value) return 'Not scheduled';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(d.getTime())) return 'Not scheduled';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** "14:30:00" → "2:30 PM". */
export function formatTime(value) {
  if (!value) return '';
  const [h, m] = String(value).split(':');
  const hour = parseInt(h, 10);
  if (Number.isNaN(hour) || m == null) return String(value);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const display = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${display}:${m} ${ampm}`;
}

/**
 * Sessions → packages, in the order the sessions came (newest first):
 * [{ key, assessment_id, client_id, payment_id, client, assessment,
 *    sessions (by session_number), completed, total: 3, progress,
 *    clientLabel, title, therapists, next, searchText }]
 */
export function groupAssessments(sessions = []) {
  const groups = new Map();
  for (const s of sessions) {
    if (!isAssessment(s)) continue;
    const key = groupKeyOf(s);
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        assessment_id: s.assessment_id,
        client_id: s.client_id,
        payment_id: s.payment_id,
        client: s.client,
        assessment: s.assessment || { hero_title: 'Assessment', seo_title: 'Assessment' },
        sessions: [],
        completed: 0,
        total: TOTAL,
      });
    }
    const g = groups.get(key);
    g.sessions.push(s);
    if (s.status === 'completed') g.completed += 1;
  }
  return [...groups.values()].map((g) => {
    const list = [...g.sessions].sort((a, b) => (a.session_number || 0) - (b.session_number || 0));
    const therapists = [...new Set(list.map((s) => therapistName(s.psychologist)).filter(Boolean))];
    const upcoming = list.find((s) => s.status !== 'completed' && s.status !== 'cancelled' && s.scheduled_date);
    return {
      ...g,
      sessions: list,
      progress: progressOf(g.completed),
      clientLabel: clientName(g.client),
      title: assessmentTitle(g.assessment),
      therapists,
      next: upcoming || null,
      searchText: [fullName(g.client), g.client?.child_name, g.client?.user?.email].filter(Boolean).join(' ').toLowerCase(),
    };
  });
}

/** Counts per progress over the given packages. */
export function countsOf(groups) {
  const counts = { total: groups.length, completed: 0, 'in-progress': 0, pending: 0 };
  for (const g of groups) counts[g.progress] += 1;
  return counts;
}

/** The browser-side filters: ?progress= and ?q= (client name or email). */
export function filterGroups(groups, { progress = '', q = '' } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  return groups.filter((g) => (!progress || g.progress === progress) && (!needle || g.searchText.includes(needle)));
}

/**
 * The package for a drawer id: a package key, or a session id (the
 * package that holds it). → { group, sessionId } | null
 */
export function findGroup(groups, id) {
  if (!id) return null;
  const key = String(id);
  const byKey = groups.find((g) => g.key === key);
  if (byKey) return { group: byKey, sessionId: null };
  for (const g of groups) {
    const s = g.sessions.find((x) => String(x.id) === key);
    if (s) return { group: g, sessionId: String(s.id) };
  }
  return null;
}
