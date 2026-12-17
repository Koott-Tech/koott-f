/**
 * The date-range presets the finance and psychologist pages have always had
 * (All, Today, Yesterday, Last 7 days, Last 14 days, Last month, This month,
 * This year), worked out in India time (Asia/Kolkata) by default, or in UTC
 * when a page asks. Moved unchanged from components/ui/date-range-picker.jsx
 * (story 16.2) so the BoardUI picker (admin/kit/RangePresetPicker.jsx) keeps
 * today's ranges; istRangePresets.test.js pins them.
 */
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

/** Regional presets (India) — avoids browser-local midnight ambiguity. */
export const REGIONAL_TZ = 'Asia/Kolkata';

/** The preset list, in order; `separator` rows split the groups. */
export const RANGE_PRESETS = [
  { label: 'All', value: 'all' },
  { separator: true },
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { separator: true },
  { label: 'Last 7 days', value: 'last7days' },
  { label: 'Last 14 days', value: 'last14days' },
  { separator: true },
  { label: 'Last month', value: 'lastMonth' },
  { label: 'This month', value: 'thisMonth' },
  { label: 'This year', value: 'thisYear' },
];

/**
 * The range a preset stands for: { all: true } for "All", else { from, to }
 * (Dates: the start of the first day and the end of the last, in India time,
 * or UTC with presetTimezone 'utc'). null for an unknown value.
 */
export function presetRange(value, { presetTimezone = 'ist', now = new Date() } = {}) {
  if (value === 'all') return { all: true };
  const base = presetTimezone === 'utc' ? dayjs(now).utc() : dayjs(now).tz(REGIONAL_TZ);
  switch (value) {
    case 'today':
      return { from: base.startOf('day').toDate(), to: base.endOf('day').toDate() };
    case 'yesterday': {
      const y = base.subtract(1, 'day');
      return { from: y.startOf('day').toDate(), to: y.endOf('day').toDate() };
    }
    case 'last7days':
      return { from: base.subtract(6, 'day').startOf('day').toDate(), to: base.endOf('day').toDate() };
    case 'last14days':
      return { from: base.subtract(13, 'day').startOf('day').toDate(), to: base.endOf('day').toDate() };
    case 'lastMonth': {
      const lm = base.subtract(1, 'month');
      return { from: lm.startOf('month').toDate(), to: lm.endOf('month').toDate() };
    }
    case 'thisMonth':
      return { from: base.startOf('month').toDate(), to: base.endOf('month').toDate() };
    case 'thisYear':
      return { from: base.startOf('year').toDate(), to: base.endOf('year').toDate() };
    default:
      return null;
  }
}

/** A range's dates as valid Dates (or null), from Dates or date strings. */
export function normalizeRange(range) {
  if (!range) return { from: null, to: null };
  const valid = (v) => {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  return { from: valid(range.from), to: valid(range.to) };
}

/** Earlier date first. */
export function orderRange(from, to) {
  return from <= to ? { from, to } : { from: to, to: from };
}
