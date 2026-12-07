// Therapist rows for the Therapists page (admin redesign S3.5): the
// roster from GET /admin/therapists/summary, joined with each therapist's
// group and active flag from GET /admin/therapist-groups.
import { normalizeImageUrl } from '@/utils/urlNormalizer';

/**
 * Name-matching key: strips leading titles, lowercases, and removes all
 * whitespace. Two rows sharing this key are the same person; if they point
 * at different psychologist profiles, that's a duplicate to merge.
 */
export function nameMatchKey(value) {
  let s = String(value || '').trim().replace(/\s+/g, ' ');
  for (;;) {
    const next = s.replace(/^(dr|mr|mrs|ms|miss|prof|doctor)\.?\s+/i, '');
    if (next === s) break;
    s = next;
  }
  return s.toLowerCase().replace(/\s+/g, '');
}

/** The therapist's photo (cover first, as the old page), or null. */
export function photoOf(summaryRow) {
  const p = summaryRow?.psychologist;
  const raw = p?.cover_image_url || p?.profile_image_url || p?.profile_picture_url || null;
  return raw ? normalizeImageUrl(raw) : null;
}

export const isPsychiatristTitle = (designation) => /psychiatr/i.test(String(designation || ''));

/**
 * Duplicate groups over every summary row (not the filtered list): rows that
 * share a name key but point at more than one distinct profile (or a linked
 * and an unlinked row). Map key → [rows].
 */
export function findDuplicates(summaryRows) {
  const byKey = new Map();
  (summaryRows || []).forEach((r) => {
    const key = nameMatchKey(r?.name);
    if (!key) return;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(r);
  });
  const flagged = new Map();
  byKey.forEach((group, key) => {
    const distinct = new Set(group.map((r) => r.psychologist?.id || `__unlinked_${r.email || r.name}`));
    if (distinct.size > 1) flagged.set(key, group);
  });
  return flagged;
}

/**
 * Summary rows + the groups answer → table rows:
 * { id, name, email, phone, designation, role, photo, linked, calendar,
 *   bookingsCount, completedCount, revenue, latestBookingAt, groupId,
 *   active (true / false / null when groups didn't load), duplicate, summary }.
 * `summary` is the server's row, which the edit form prefills from.
 */
export function buildRows(summaryRows, groupsData) {
  const list = Array.isArray(summaryRows) ? summaryRows : [];
  const members = new Map((groupsData?.therapists || []).map((t) => [String(t.id), t]));
  const dupes = findDuplicates(list);
  return list.map((r, index) => {
    const p = r.psychologist || {};
    const id = p.id ? String(p.id) : `unlinked-${index}`;
    const member = p.id ? members.get(String(p.id)) : null;
    const designation = p.designation || member?.designation || '';
    return {
      id,
      name: r.name || [p.firstName, p.lastName].filter(Boolean).join(' ') || '',
      email: p.email || r.email || '',
      phone: p.phone || r.phone || '',
      designation,
      role: isPsychiatristTitle(designation) ? 'psychiatrist' : 'therapist',
      photo: photoOf(r),
      linked: Boolean(p.id),
      calendar: Boolean(p.google_calendar_connected),
      bookingsCount: Number(r.bookingsCount) || 0,
      completedCount: Number(r.completedCount) || 0,
      revenue: Number(r.revenue) || 0,
      latestBookingAt: r.latestBookingAt || null,
      groupId: member?.groupId ?? null,
      active: member ? member.active !== false : null,
      duplicate: dupes.has(nameMatchKey(r.name)),
      summary: r,
    };
  });
}

export const therapistName = (row) => row?.name || row?.email || 'Therapist';

export function initialsOf(name) {
  const parts = String(name || '')
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  return parts.slice(0, 2).map((s) => s[0].toUpperCase()).join('') || '?';
}

export function formatDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN');
}

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** "Today in IST" as YYYY-MM-DD. */
export const istToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** This IST month as { from, to } (YYYY-MM-DD): the page's default range, as before. */
export function istMonth(now = new Date()) {
  const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [y, m] = today.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

/** The temporary password a create call returns (shown once), or ''. */
export const tempPasswordOf = (res) => res?.data?.tempPassword || res?.tempPassword || '';
