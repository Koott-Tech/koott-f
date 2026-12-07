/**
 * A deterministic fixture of fake bookings for the /admin/kit/table demo
 * (admin redesign Phase 2). Every name is made up ("Amber Otter",
 * "Dr Demo Heron"); nothing here is real data and nothing calls the API.
 *
 *   const rows = generateBookings({ count: 1000, seed: 7, now: new Date() });
 *   fetchBookingsPage(rows, { page: 1, limit: 50, params: { status: ['booked'] } })
 *     → Promise<{ rows, total }>
 *
 * The same seed and `now` give the same rows. Dates spread from 60 days
 * before `now` to 30 days after it, so some bookings are past (and need
 * marking) and some are upcoming.
 */

export const STATUS_OPTIONS = [
  { id: 'booked', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'no_show', label: 'No-show' },
  { id: 'cancelled', label: 'Cancelled' },
];

export const SESSION_TYPES = [
  { id: 'individual', label: 'Individual' },
  { id: 'couples', label: 'Couples' },
  { id: 'family', label: 'Family' },
  { id: 'assessment', label: 'Assessment' },
];

/** The last one is never assigned; picking it fails on purpose (rollback demo). */
export const FAIL_THERAPIST_ID = 't-fail';
export const THERAPISTS = [
  { id: 't-heron', label: 'Dr Demo Heron' },
  { id: 't-kestrel', label: 'Dr Demo Kestrel' },
  { id: 't-lark', label: 'Dr Demo Lark' },
  { id: 't-wren', label: 'Dr Demo Wren' },
  { id: 't-finch', label: 'Dr Demo Finch' },
  { id: FAIL_THERAPIST_ID, label: 'Always fails (demo)' },
];

export const SORTS = [
  { id: 'date_desc', label: 'Latest date first' },
  { id: 'date_asc', label: 'Earliest date first' },
  { id: 'client', label: 'Client A–Z' },
];

const ADJECTIVES = ['Amber', 'Teal', 'Mossy', 'Copper', 'Velvet', 'Misty', 'Sunny', 'Pebble', 'Cobalt', 'Saffron', 'Minty', 'Rusty', 'Lilac', 'Hazel', 'Coral', 'Ivory'];
const ANIMALS = ['Otter', 'Badger', 'Puffin', 'Gecko', 'Lynx', 'Walrus', 'Heron', 'Marmot', 'Quokka', 'Ibis', 'Tapir', 'Newt', 'Yak', 'Koala', 'Okapi', 'Stoat'];
const PRICES = { individual: [1500, 2000, 2500], couples: [3000, 3500], family: [3500, 4000], assessment: [4500, 6000] };
const TIMES = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.id, o.label]));
const TYPE_LABEL = Object.fromEntries(SESSION_TYPES.map((o) => [o.id, o.label]));
const THERAPIST_LABEL = Object.fromEntries(THERAPISTS.map((o) => [o.id, o.label]));

export const statusLabel = (id) => STATUS_LABEL[id] ?? id;
export const sessionTypeLabel = (id) => TYPE_LABEL[id] ?? id;
export const therapistLabel = (id) => THERAPIST_LABEL[id] ?? '—';

/** mulberry32: a small seeded random number generator, [0, 1). */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n, width = 2) => String(n).padStart(width, '0');

/** A Date → 'YYYY-MM-DD' in local time. */
export function toIsoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(date, days) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/** The booking's start as a local Date. */
export function startsAt(row) {
  const [y, m, d] = String(row.scheduled_date).split('-').map(Number);
  const [hh, mm] = String(row.scheduled_time || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

export function isPast(row, now = new Date()) {
  return startsAt(row).getTime() < now.getTime();
}

/** Booked and already past: the session needs marking. */
export function needsMarking(row, now = new Date()) {
  return row.status === 'booked' && isPast(row, now);
}

export function generateBookings({ count = 1000, seed = 7, now = new Date() } = {}) {
  const rand = seededRandom(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const assignable = THERAPISTS.filter((t) => t.id !== FAIL_THERAPIST_ID);
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    const offset = Math.floor(rand() * 91) - 60; // -60 … +30 days
    const date = addDays(now, offset);
    const time = pick(TIMES);
    const type = pick(SESSION_TYPES.map((t) => t.id));
    const row = {
      id: `BK-${pad(i + 1, 4)}`,
      client: `${pick(ADJECTIVES)} ${pick(ANIMALS)}`,
      psychologist_id: pick(assignable).id,
      session_type: type,
      scheduled_date: toIsoDate(date),
      scheduled_time: time,
      price: pick(PRICES[type]),
      status: 'booked',
      // Booked 3–22 days ahead, never later than an hour before `now`.
      created_at: new Date(
        Math.min(addDays(date, -(3 + Math.floor(rand() * 20))).getTime() + 10 * 3_600_000, now.getTime() - 3_600_000),
      ).toISOString(),
    };
    const r = rand();
    if (isPast(row, now)) {
      // Past: mostly completed, some no-shows and cancellations, a few left to mark.
      row.status = r < 0.72 ? 'completed' : r < 0.82 ? 'no_show' : r < 0.9 ? 'cancelled' : 'booked';
    } else {
      row.status = r < 0.9 ? 'booked' : 'cancelled';
    }
    rows.push(row);
  }
  return rows;
}

/**
 * The rows matching list params (the useUrlFilters params shape):
 * { status: [...], session_type, therapist, dateFrom, dateTo, search, sort }.
 */
export function filterBookings(rows, params = {}) {
  const statuses = Array.isArray(params.status) ? params.status : params.status ? String(params.status).split(',') : [];
  const q = String(params.search ?? '').trim().toLowerCase();
  const out = rows.filter((row) => {
    if (statuses.length && !statuses.includes(row.status)) return false;
    if (params.session_type && row.session_type !== params.session_type) return false;
    if (params.therapist && row.psychologist_id !== params.therapist) return false;
    if (params.dateFrom && row.scheduled_date < params.dateFrom) return false;
    if (params.dateTo && row.scheduled_date > params.dateTo) return false;
    if (q) {
      const hay = `${row.id} ${row.client} ${therapistLabel(row.psychologist_id)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return sortBookings(out, params.sort);
}

export function sortBookings(rows, sort = 'date_desc') {
  const byDate = (a, b) =>
    a.scheduled_date.localeCompare(b.scheduled_date) ||
    a.scheduled_time.localeCompare(b.scheduled_time) ||
    a.id.localeCompare(b.id);
  const list = [...rows];
  if (sort === 'date_asc') return list.sort(byDate);
  if (sort === 'client') return list.sort((a, b) => a.client.localeCompare(b.client) || byDate(a, b));
  return list.sort((a, b) => byDate(b, a));
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const t = setTimeout(resolve, ms);
    signal?.addEventListener?.('abort', () => {
      clearTimeout(t);
      reject(abortError());
    });
  });
}

function abortError() {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

/**
 * A fake paged endpoint over `rows`, for useInfiniteList's fetchPage:
 * filters and sorts in memory, then returns page `page` (from 1) of `limit`
 * after `delayMs`, so skeletons and infinite scroll are visible.
 */
export async function fetchBookingsPage(rows, { page = 1, limit = 50, params = {}, signal } = {}, { delayMs = 350 } = {}) {
  if (delayMs > 0) await wait(delayMs, signal);
  const matches = filterBookings(rows, params);
  const start = (Math.max(1, page) - 1) * limit;
  return { rows: matches.slice(start, start + limit), total: matches.length };
}

/** A fake save: resolves after `ms`. */
export function fakeDelay(ms = 400) {
  return wait(ms);
}

const CSV_COLUMNS = ['id', 'client', 'therapist', 'session_type', 'status', 'scheduled_date', 'scheduled_time', 'price'];

function csvCell(value) {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows → CSV text (header first), with therapist names and status labels. */
export function bookingsToCsv(rows) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const row of rows) {
    const values = {
      ...row,
      therapist: therapistLabel(row.psychologist_id),
      session_type: sessionTypeLabel(row.session_type),
      status: statusLabel(row.status),
    };
    lines.push(CSV_COLUMNS.map((c) => csvCell(values[c])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

const DAY_MS = 86_400_000;

function percentChange(current, previous) {
  if (!previous) return current ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/**
 * Figures for the demo's StatCards: upcoming, needs marking, and the last
 * 30 days of completed sessions, no-shows and revenue against the 30 days
 * before, with 8 weekly points for the sparklines (oldest first).
 */
export function bookingStats(rows, now = new Date()) {
  const t = now.getTime();
  const inWindow = (row, fromDays, toDays) => {
    const at = startsAt(row).getTime();
    return at < t - toDays * DAY_MS && at >= t - fromDays * DAY_MS;
  };
  const count = (pred) => rows.filter(pred).length;
  const sum = (pred) => rows.filter(pred).reduce((n, r) => n + Number(r.price || 0), 0);
  const weekly = (pred) =>
    Array.from({ length: 8 }, (_, i) => count((r) => pred(r) && inWindow(r, (8 - i) * 7, (7 - i) * 7)));

  const completed = (r) => r.status === 'completed';
  const noShow = (r) => r.status === 'no_show';
  const last = (pred) => (r) => pred(r) && inWindow(r, 30, 0);
  const prev = (pred) => (r) => pred(r) && inWindow(r, 60, 30);

  return {
    total: rows.length,
    upcoming: count((r) => r.status === 'booked' && !isPast(r, now)),
    needsMarking: count((r) => needsMarking(r, now)),
    completed: {
      value: count(last(completed)),
      change: percentChange(count(last(completed)), count(prev(completed))),
      series: weekly(completed),
    },
    noShows: {
      value: count(last(noShow)),
      change: percentChange(count(last(noShow)), count(prev(noShow))),
      series: weekly(noShow),
    },
    revenue: {
      value: sum(last(completed)),
      change: percentChange(sum(last(completed)), sum(prev(completed))),
      series: Array.from({ length: 8 }, (_, i) => sum((r) => completed(r) && inWindow(r, (8 - i) * 7, (7 - i) * 7))),
    },
  };
}

/**
 * A booking's made-up history before the demo's own edits: created, and a
 * couple of views. Same shape as the access log's entries.
 */
export function fixtureHistory(row, now = new Date()) {
  const created = new Date(row.created_at).getTime();
  const at = (ms) => new Date(Math.min(created + ms, now.getTime())).toISOString();
  return [
    { id: `${row.id}-v2`, verb: 'viewed', at: at(2 * DAY_MS), actor: { name: 'Demo Ops' } },
    { id: `${row.id}-v1`, verb: 'viewed', at: at(3_600_000), actor: { name: 'Demo Admin' } },
    { id: `${row.id}-c`, verb: 'created', at: row.created_at, actor: { name: 'Demo Ops' } },
  ];
}
