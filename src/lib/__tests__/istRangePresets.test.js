// Story 16.2 (requirement 4): the finance and psychologist date pickers keep
// today's presets, worked out in India time, after moving to BoardUI.
import { RANGE_PRESETS, normalizeRange, orderRange, presetRange } from '@/lib/istRangePresets';

// 6 Dec 2026, 01:30 in India; still 5 Dec in UTC.
const now = new Date('2026-12-05T20:00:00.000Z');
const iso = (r) => (r.all ? r : { from: r.from.toISOString(), to: r.to.toISOString() });

describe('date range presets', () => {
  it('lists the same presets in the same order', () => {
    expect(RANGE_PRESETS.map((p) => (p.separator ? '—' : p.label))).toEqual([
      'All', '—', 'Today', 'Yesterday', '—', 'Last 7 days', 'Last 14 days', '—', 'Last month', 'This month', 'This year',
    ]);
  });

  it('works the ranges out in India time by default', () => {
    const r = (v) => iso(presetRange(v, { now }));
    expect(r('all')).toEqual({ all: true });
    expect(r('today')).toEqual({ from: '2026-12-05T18:30:00.000Z', to: '2026-12-06T18:29:59.999Z' });
    expect(r('yesterday')).toEqual({ from: '2026-12-04T18:30:00.000Z', to: '2026-12-05T18:29:59.999Z' });
    expect(r('last7days')).toEqual({ from: '2026-11-29T18:30:00.000Z', to: '2026-12-06T18:29:59.999Z' });
    expect(r('last14days')).toEqual({ from: '2026-11-22T18:30:00.000Z', to: '2026-12-06T18:29:59.999Z' });
    expect(r('lastMonth')).toEqual({ from: '2026-10-31T18:30:00.000Z', to: '2026-11-30T18:29:59.999Z' });
    expect(r('thisMonth')).toEqual({ from: '2026-11-30T18:30:00.000Z', to: '2026-12-31T18:29:59.999Z' });
    expect(r('thisYear')).toEqual({ from: '2025-12-31T18:30:00.000Z', to: '2026-12-31T18:29:59.999Z' });
    expect(presetRange('nope', { now })).toBeNull();
  });

  it('works them out in UTC when a page asks', () => {
    const r = (v) => iso(presetRange(v, { now, presetTimezone: 'utc' }));
    expect(r('today')).toEqual({ from: '2026-12-05T00:00:00.000Z', to: '2026-12-05T23:59:59.999Z' });
    expect(r('last7days')).toEqual({ from: '2026-11-29T00:00:00.000Z', to: '2026-12-05T23:59:59.999Z' });
    expect(r('lastMonth')).toEqual({ from: '2026-11-01T00:00:00.000Z', to: '2026-11-30T23:59:59.999Z' });
  });

  it('reads ranges from Dates or strings and orders them', () => {
    expect(normalizeRange(null)).toEqual({ from: null, to: null });
    expect(normalizeRange({ from: '2026-12-01', to: 'not a date' })).toEqual({ from: new Date('2026-12-01'), to: null });
    const a = new Date('2026-12-01'); const b = new Date('2026-12-09');
    expect(orderRange(b, a)).toEqual({ from: a, to: b });
  });
});
