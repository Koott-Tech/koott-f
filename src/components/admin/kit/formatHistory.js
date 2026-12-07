/**
 * Pure helpers that turn access-log entries (GET /leads/access-log?record=)
 * into history lines (admin redesign S2.7):
 *
 *   "Status changed Upcoming → No-show by Asha (ops) · 3 Dec 10:02"
 *
 * Entry: { id, action, verb, at | timestamp, user_email,
 *          actor: { id, email, name, role },
 *          details: { field, from, to, via?, undoable?, revert_of? } | null,
 *          labels?: { from, to } }   // therapist names for psychologist_id
 */

export const FIELD_LABELS = {
  status: 'Status',
  psychologist_id: 'Therapist',
  client_id: 'Client',
  scheduled_date: 'Date',
  scheduled_time: 'Time',
  session_type: 'Session type',
  price: 'Price',
  therapist_commission: 'Therapist commission',
  package_id: 'Package',
};

export const STATUS_LABELS = {
  booked: 'Upcoming',
  upcoming: 'Upcoming',
  scheduled: 'Upcoming',
  completed: 'Completed',
  no_show: 'No-show',
  noshow: 'No-show',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
  rescheduled: 'Rescheduled',
  reschedule_requested: 'Reschedule requested',
  pending: 'Pending',
};

const MONEY_FIELDS = new Set(['price', 'therapist_commission']);
const TIME_ZONE = 'Asia/Kolkata';

/** 'session_type' → 'Session type'; 'clientName' → 'Client name'. */
export function humanise(value) {
  const s = String(value ?? '')
    .replace(/_id$/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

const empty = (v) => v === null || v === undefined || v === '';

/** One changed value, readable. `side` is 'from' | 'to' (for labels). */
function defaultFormatValue(field, value, entry, side) {
  if (field === 'psychologist_id') {
    const name = entry?.labels?.[side];
    if (name) return name;
    return empty(value) ? '' : 'another therapist';
  }
  if (empty(value)) return '';
  if (field === 'status') return STATUS_LABELS[String(value).toLowerCase()] ?? humanise(value);
  if (field === 'session_type') return humanise(value);
  if (MONEY_FIELDS.has(field)) {
    const n = Number(value);
    return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : String(value);
  }
  if (field === 'scheduled_date' && /^\d{4}-\d{2}-\d{2}/.test(String(value))) {
    const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, d)));
  }
  if (field === 'scheduled_time' && /^\d{1,2}:\d{2}/.test(String(value))) return String(value).slice(0, 5);
  if (/_id$/.test(field) && /^[0-9a-f-]{20,}$/i.test(String(value))) return `#${String(value).slice(0, 8)}`;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** "3 Dec 10:02" in India time; the year is added when it isn't this year's. */
export function formatWhen(iso, now = new Date()) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return '';
  const year = (d) => new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: TIME_ZONE }).format(d);
  const sameYear = year(date) === year(now);
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIME_ZONE,
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  const day = [get('day'), get('month'), sameYear ? '' : get('year')].filter(Boolean).join(' ');
  return `${day} ${get('hour')}:${get('minute')}`;
}

export function actorLabel(entry) {
  const a = entry?.actor ?? {};
  return a.name || a.email || entry?.user_email || 'Someone';
}

/**
 * formatHistoryEntry(entry, { formatField?, formatValue?, now? }) →
 *   { id, kind: 'change' | 'view' | 'other', isRevert, field, fieldLabel,
 *     from, to, actor, at, when, summary, text }
 * - summary: "Status changed Upcoming → No-show"
 * - text:    summary + " by <actor> · <when>"
 * formatField(field) and formatValue(field, value, entry, side) may return
 * undefined to fall back to the defaults.
 */
export function formatHistoryEntry(entry, opts = {}) {
  const { formatField, formatValue, now } = opts;
  const details = entry?.details && typeof entry.details === 'object' ? entry.details : null;
  const field = details?.field ?? null;
  const verb = String(entry?.verb ?? entry?.action ?? '').replace(/^RECORD_/i, '').toLowerCase();
  const at = entry?.at ?? entry?.timestamp ?? null;
  const actor = actorLabel(entry);
  const when = formatWhen(at, now);
  const isRevert = Boolean(details?.revert_of) || details?.via === 'revert';

  let kind = 'other';
  let summary;
  let fieldLabel = null;
  let from = '';
  let to = '';

  if (field) {
    kind = 'change';
    fieldLabel = formatField?.(field) ?? FIELD_LABELS[field] ?? humanise(field);
    const value = (side) => formatValue?.(field, details[side], entry, side) ?? defaultFormatValue(field, details[side], entry, side);
    from = value('from');
    to = value('to');
    if (isRevert) {
      summary = `Undid ${fieldLabel.toLowerCase()} change: ${from || 'none'} → ${to || 'none'}`;
    } else if (from && to) {
      summary = `${fieldLabel} changed ${from} → ${to}`;
    } else if (to) {
      summary = `${fieldLabel} set to ${to}`;
    } else if (from) {
      summary = `${fieldLabel} cleared (was ${from})`;
    } else {
      summary = `${fieldLabel} changed`;
    }
  } else if (verb === 'viewed' || verb === 'view' || verb === 'read') {
    kind = 'view';
    summary = 'Viewed';
  } else {
    summary = verb ? humanise(verb) : 'Updated';
  }

  const text = `${summary} by ${actor}${when ? ` · ${when}` : ''}`;
  return { id: entry?.id ?? null, kind, isRevert, field, fieldLabel, from, to, actor, at, when, summary, text };
}
