/**
 * Helpers for the bell inbox (admin redesign S1.5). See AdminInbox.jsx.
 */

/** Short "how long ago" for an inbox row: "now", "5m", "3h", "2d", then "7 Dec". */
export function relativeTime(iso, now = Date.now()) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(then).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** A failed POST /admin/inbox/seen that means "read state is not set up yet" (migration 0038). */
export function isSeenUnavailable(error) {
  return error?.status === 503 || /\b503\b/.test(String(error?.message || ''));
}

/** Items with the locally seen keys applied, and how many are still unread. */
export function applySeen(items, localSeen) {
  const list = (items || []).map((item) => (
    item.seen || !localSeen.has(item.key) ? item : { ...item, seen: true }
  ));
  return { list, unread: list.filter((item) => !item.seen).length };
}
