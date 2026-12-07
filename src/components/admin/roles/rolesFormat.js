import { ROLE_LABEL } from '@/lib/staffRoles';
import { formatWhen } from '@/components/admin/kit/formatHistory';

/** Chip colours per staff role (BoardUI Chip colours). */
export const ROLE_COLOR = {
  superadmin: 'purple',
  admin: 'blue',
  operations: 'cyan',
  hr: 'lime',
  marketing: 'orange',
  finance: 'yellow',
  staff: 'neutral',
};

/** The role's label: from the server's list when given, else ROLE_LABEL, else the raw role. */
export function roleLabel(role, roles) {
  const hit = Array.isArray(roles) ? roles.find((r) => r.role === role) : null;
  return hit?.label || ROLE_LABEL[role] || role || '';
}

/** What to call a person: their name, or their email when there is none. */
export const displayName = (s) => (s?.name && String(s.name).trim()) || s?.email || 'Unnamed';

/** "3 Dec 10:02", or "Never" when they have not been active (lastActive: their most recent request). */
export const formatLastActive = (iso, now) => (iso ? formatWhen(iso, now) || 'Never' : 'Never');

/** Rows whose name or email contains the search text (any case). */
export function filterStaff(rows, q) {
  const needle = String(q ?? '').trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((r) => `${r.name ?? ''} ${r.email ?? ''}`.toLowerCase().includes(needle));
}

/** Put a changed row in place of the old one (same id), keeping the order. */
export const replaceRow = (rows, next) => rows.map((r) => (String(r.id) === String(next.id) ? { ...r, ...next } : r));

/**
 * The message for a failed role change, by the server's error code. Codes
 * that a retry can't fix are `final`: the confirm closes and the drawer says
 * why. Others (network, 500) keep the confirm open to try again.
 */
export function roleChangeError(err, { name, from, to } = {}) {
  const who = name || 'this person';
  switch (err?.code) {
    case 'UNKNOWN_ROLE':
      return { final: true, message: `“${to || 'That role'}” isn’t a staff role the server knows. Reload the page and pick another.` };
    case 'NOT_STAFF':
      return { final: true, message: `${who} isn’t on the staff list any more (removed, or now a client or therapist). Reload the list.` };
    case 'OWN_ROLE':
      return { final: true, message: 'You can’t change your own role. Ask another superadmin to do it.' };
    case 'LAST_SUPERADMIN':
      return { final: true, message: `${who} is the last active superadmin. Make someone else superadmin first, then change this role.` };
    case 'CHANGED_MEANWHILE':
      return {
        final: true,
        reload: true,
        message: `Someone else changed ${who}’s role${from ? ` from ${from}` : ''} meanwhile. The list was reloaded: check it and try again.`,
      };
    default:
      if (err?.status === 403) return { final: true, message: 'Only superadmins can change roles.' };
      return { final: false, message: err?.message || 'Couldn’t change the role. Please try again.' };
  }
}

/**
 * One cell of the role access table: what this role can do in this area.
 * → 'all' (admin / superadmin pass the whole /api/admin gate), 'change'
 * (view and change), 'view', 'changeOnly' or 'none'.
 */
export function accessOf(role, area) {
  if (role?.allAdminAreas) return 'all';
  const a = (role?.areas || []).find((x) => x.area === area);
  if (!a) return 'none';
  if (a.view && a.change) return 'change';
  if (a.view) return 'view';
  if (a.change) return 'changeOnly';
  return 'none';
}

export const ACCESS_LABEL = {
  all: 'View and change',
  change: 'View and change',
  view: 'View',
  changeOnly: 'Change only',
  none: 'No access',
};
