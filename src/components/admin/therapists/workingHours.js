// Weekly working hours (IST), as the old WorkingHoursModal: bookable slots
// are cut from these hours (individual 50 min, couple 1 h 20 min, a 10-min
// break after each). A day can have several shifts; no shift is a day off.

export const DAYS = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];
export const SESSION = { individual: 50, couple: 80 };
export const BREAK = 10;
/** Half-hour steps, 00:00 … 24:00 (midnight end). */
export const OPTIONS = Array.from({ length: 49 }, (_, i) => i * 30);

export const toMin = (t) => {
  const [h, m] = String(t || '').split(':').map(Number);
  return h * 60 + m;
};
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const optionLabel = (min) => {
  if (min === 1440) return '12:00 AM (midnight)';
  const h = Math.floor(min / 60);
  return `${h % 12 || 12}:${String(min % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const shortTime = (min) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
};

/** Session starts the booking page will offer for these shifts. */
export const starts = (ranges, length) =>
  (ranges || []).flatMap(({ start, end }) => {
    const out = [];
    for (let s = toMin(start); s + length <= toMin(end); s += length + BREAK) out.push(s);
    return out;
  });

/** What is wrong with one day's shifts, or ''. */
export function dayProblem(ranges) {
  const sorted = [...(ranges || [])].sort((a, b) => toMin(a.start) - toMin(b.start));
  for (let i = 0; i < sorted.length; i += 1) {
    const s = toMin(sorted[i].start);
    const e = toMin(sorted[i].end);
    if (e <= s) return 'A shift must end after it starts.';
    if (e - s < 60) return 'Each shift needs at least 1 hour.';
    if (i > 0 && s < toMin(sorted[i - 1].end)) return 'Two shifts on this day overlap.';
  }
  return '';
}

/** { mon: problem, … } with only the days that have one. */
export function weekProblems(days) {
  const out = {};
  DAYS.forEach(([k]) => {
    const p = dayProblem(days?.[k] || []);
    if (p) out[k] = p;
  });
  return out;
}

export const everyDay = (fn) => Object.fromEntries(DAYS.map(([k]) => [k, fn(k)]));
export const emptyWeek = () => everyDay(() => []);

export const PRESETS = [
  { label: 'Day shift · 8 AM–5 PM, Mon–Sat', build: () => everyDay((k) => (k === 'sun' ? [] : [{ start: '08:00', end: '17:00' }])) },
  { label: 'Night shift · 6 PM–12 AM, every day', build: () => everyDay(() => [{ start: '18:00', end: '24:00' }]) },
  { label: 'Platform default · 8 AM–10 PM', build: () => everyDay(() => [{ start: '08:00', end: '22:00' }]) },
];

/** The shifts with one more: an hour after the last one ends, 4 hours long. */
export function addShift(list) {
  const ranges = list || [];
  const lastEnd = ranges.length ? toMin(ranges[ranges.length - 1].end) : null;
  const start = lastEnd == null ? 9 * 60 : Math.min(lastEnd + 60, 23 * 60);
  return [...ranges, { start: toHHMM(start), end: toHHMM(Math.min(start + 4 * 60, 1440)) }];
}

/** Monday's shifts on every day. */
export const copyMonday = (days) => everyDay(() => (days?.mon || []).map((r) => ({ ...r })));

/** One day in a line: "8am–5pm, 6pm–12am" or "Day off". */
export function describeDay(ranges) {
  if (!ranges?.length) return 'Day off';
  return ranges.map((r) => `${shortTime(toMin(r.start))}–${shortTime(toMin(r.end))}`).join(', ');
}

/** The free-start preview under a day: "Individual: 8am, 9am · Couple: 8am". */
export function previewDay(ranges) {
  const individual = starts(ranges, SESSION.individual);
  const couple = starts(ranges, SESSION.couple);
  return `Individual: ${individual.length ? individual.map(shortTime).join(', ') : 'none'} · Couple: ${
    couple.length ? couple.map(shortTime).join(', ') : 'none'
  }`;
}

/** GET working-hours answer → { days, isCustom, columnReady }. */
export function readWorkingHours(res) {
  const d = res?.data ?? res;
  return {
    days: d?.workingHours?.days || emptyWeek(),
    isCustom: Boolean(d?.isCustom),
    columnReady: d?.columnReady !== false,
  };
}
