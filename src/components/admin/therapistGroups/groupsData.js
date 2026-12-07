'use client';

import { stableKey } from '@/components/admin/kit';
import { cached } from '@/components/admin/therapists/therapistsData';
import { adminApi, financeApi } from '@/lib/backendApi';

export { loadTherapistGroups, clearTherapistCaches, useLoader } from '@/components/admin/therapists/therapistsData';

// Group colours are stored data (therapist_groups.color must look like
// #189E4F), not UI colours: these are the defaults a new group is offered,
// as on the old page. The UI shows them as swatches only.
export const GROUP_PALETTE = ['#189E4F', '#2563EB', '#D97706', '#9333EA', '#DC2626', '#0891B2', '#65A30D', '#DB2777'];
export const COLOR_RE = /^#[0-9a-f]{6}$/i;
export const NAME_MAX = 40;

/** "Group A", "Group B" … — the first letter not already used. */
export function nextGroupName(groups) {
  const used = new Set((groups || []).map((g) => String(g.name || '').trim().toLowerCase()));
  for (let i = 0; i < 26; i += 1) {
    const name = `Group ${String.fromCharCode(65 + i)}`;
    if (!used.has(name.toLowerCase())) return name;
  }
  return `Group ${(groups || []).length + 1}`;
}

/** The colour a new group starts with: the next in the palette. */
export const nextGroupColor = (groups) => GROUP_PALETTE[(groups || []).length % GROUP_PALETTE.length];

const ok = (res, fallback) => {
  if (res && res.success === false) throw new Error(res.message || res.error || fallback);
  return res;
};

/** The server's message from a write, for the toast. */
export const messageOf = (res, fallback) => (res?.data ?? res)?.message || res?.message || fallback;

/** GET /admin/therapist-listing-pattern → { pattern, repeat, preview }. Cached 30 s. */
export function loadListingPattern(opts) {
  return cached('pattern', 'all', async () => {
    const d = ok(await adminApi.getListingPattern(), 'Could not load the booking-page order');
    const data = d?.data ?? d;
    return { pattern: data?.pattern || [], repeat: data?.repeat !== false, preview: data?.preview || null };
  }, opts);
}

/**
 * GET /api/therapist-groups/report?dateFrom&dateTo (finance, admin and
 * superadmin) → the report. Cached 30 s per range: it counts open slots for
 * every therapist, so it is the heaviest call on the page.
 */
export function loadGroupsReport(params = {}, opts) {
  return cached('groupsReport', stableKey(params), async () => {
    const r = ok(await financeApi.getTherapistGroupsReport(params), 'Could not load the report');
    return r?.data ?? r;
  }, opts);
}

/** Members table rows: every therapist from the groups list. */
export function memberRows(groupsData) {
  return (groupsData?.therapists || []).map((t) => ({
    id: String(t.id),
    name: t.name || '',
    designation: t.designation || '',
    active: t.active !== false,
    groupId: t.groupId ? String(t.groupId) : null,
  }));
}

/** Count of members per group id. */
export function memberCounts(rows) {
  const out = {};
  (rows || []).forEach((r) => {
    if (r.groupId) out[r.groupId] = (out[r.groupId] || 0) + 1;
  });
  return out;
}

/** Members filtered by the URL params { q, group (<id> | none), status: [] }. */
export function filterMembers(rows, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const status = Array.isArray(params.status) ? params.status : [];
  const group = params.group ? String(params.group) : '';
  return (rows || []).filter((r) => {
    if (q && !`${r.name} ${r.designation}`.toLowerCase().includes(q)) return false;
    if (status.length && !status.includes(r.active ? 'active' : 'inactive')) return false;
    if (group && (group === 'none' ? r.groupId : r.groupId !== group)) return false;
    return true;
  });
}

/**
 * The report's table rows: each group, and under an expanded group its
 * therapists, then a Total row ({ kind: 'group' | 'therapist' | 'empty' | 'total', key, … }).
 */
export function reportRows(report, expanded = {}) {
  const out = [];
  (report?.groups || []).forEach((g) => {
    const key = g.id || 'ungrouped';
    out.push({ ...g, kind: 'group', key, expanded: Boolean(expanded[key]) });
    if (!expanded[key]) return;
    if (!g.therapists?.length) out.push({ kind: 'empty', key: `${key}:empty`, groupKey: key });
    (g.therapists || []).forEach((t) => out.push({ ...t, kind: 'therapist', key: `${key}:${t.id}`, groupKey: key }));
  });
  if (report?.totals) {
    const therapistCount = (report.groups || []).reduce((n, g) => n + (g.therapistCount || 0), 0);
    out.push({ ...report.totals, therapistCount, kind: 'total', key: 'total', name: 'Total' });
  }
  return out;
}

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export const pct = (n) => (n == null ? '—' : `${n}%`);
export const niceDate = (ymd) =>
  ymd ? new Date(`${ymd}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** When the booking-page card's therapist is next free. */
export const nextFree = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : 'no free slot in 3 weeks';
