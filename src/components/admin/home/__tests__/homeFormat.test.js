import {
  DEFAULT_PERIOD,
  addDaysYmd,
  formatHours,
  formatIndianNumber,
  formatInr,
  formatRange,
  formatRate,
  funnelSteps,
  istYmd,
  kpiCards,
  parsePeriod,
  percentChange,
  periodRange,
  utilisationRows,
} from '../homeFormat';
import { istToday, sessionsOf, wantsCall } from '../../../ops/useTodayData';

describe('periods', () => {
  test('unknown or missing ids fall back to 30 days', () => {
    expect(DEFAULT_PERIOD).toBe('30d');
    expect(parsePeriod('7d')).toBe('7d');
    expect(parsePeriod('month')).toBe('month');
    expect(parsePeriod('365d')).toBe('30d');
    expect(parsePeriod(null)).toBe('30d');
  });

  test('rolling presets end today and include it', () => {
    expect(periodRange('7d', '2026-12-07')).toEqual({ from: '2026-12-01', to: '2026-12-07' });
    expect(periodRange('30d', '2026-12-07')).toEqual({ from: '2026-11-08', to: '2026-12-07' });
    expect(periodRange('90d', '2026-03-01')).toEqual({ from: '2025-12-02', to: '2026-03-01' });
    expect(periodRange('month', '2026-12-07')).toEqual({ from: '2026-12-01', to: '2026-12-07' });
    expect(periodRange('nope', '2026-12-07')).toEqual(periodRange('30d', '2026-12-07'));
  });

  test('IST days: 7 pm UTC is already tomorrow in India', () => {
    expect(istYmd(Date.UTC(2026, 11, 7, 19, 0))).toBe('2026-12-08');
    expect(istYmd(Date.UTC(2026, 11, 7, 18, 0))).toBe('2026-12-07');
    expect(istToday(Date.UTC(2026, 11, 7, 19, 0))).toBe('2026-12-08');
    expect(addDaysYmd('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysYmd('2026-01-01', -1)).toBe('2025-12-31');
  });

  test('ranges read as short days, with years only across a year end', () => {
    expect(formatRange({ from: '2026-11-08', to: '2026-12-07' })).toBe('8 Nov – 7 Dec');
    expect(formatRange({ from: '2025-12-02', to: '2026-03-01' })).toBe('2 Dec 2025 – 1 Mar 2026');
    expect(formatRange({ from: '2026-12-07', to: '2026-12-07' })).toBe('7 Dec');
    expect(formatRange(null)).toBe('');
  });
});

describe('numbers', () => {
  test('Indian grouping', () => {
    expect(formatIndianNumber(0)).toBe('0');
    expect(formatIndianNumber(999)).toBe('999');
    expect(formatIndianNumber(1000)).toBe('1,000');
    expect(formatIndianNumber(123456)).toBe('1,23,456');
    expect(formatIndianNumber(1234567)).toBe('12,34,567');
    expect(formatIndianNumber(123456789)).toBe('12,34,56,789');
    expect(formatIndianNumber(-45000)).toBe('-45,000');
    expect(formatIndianNumber(1499.6)).toBe('1,500');
    expect(formatIndianNumber(null)).toBe('—');
    expect(formatIndianNumber('abc')).toBe('—');
  });

  test('rupees', () => {
    expect(formatInr(1234567)).toBe('₹12,34,567');
    expect(formatInr(0)).toBe('₹0');
    expect(formatInr(-1500)).toBe('-₹1,500');
    expect(formatInr(undefined)).toBe('—');
  });

  test('percent change vs the previous period', () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(80, 100)).toBe(-20);
    expect(percentChange(1, 3)).toBe(-66.7);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(undefined, 4)).toBeNull();
  });

  test('rates and hours', () => {
    expect(formatRate(0.724)).toBe('72%');
    expect(formatRate(1.2)).toBe('120%');
    expect(formatRate(0)).toBe('0%');
    expect(formatRate(null)).toBe('—');
    expect(formatHours(12.5)).toBe('12.5 h');
    expect(formatHours(8)).toBe('8 h');
    expect(formatHours(7.96)).toBe('8 h');
  });
});

describe('cards, funnel and utilisation', () => {
  const data = {
    kpis: {
      current: { bookings: 120, completed: 90, noShows: 4, cancelled: 6, revenue: 245000, newClients: 30, newLeads: 0 },
      previous: { bookings: 100, completed: 90, noShows: 8, cancelled: 3, revenue: 200000, newClients: 0, newLeads: 0 },
    },
  };

  test('kpi cards: values, change and which drops are good news', () => {
    const cards = Object.fromEntries(kpiCards(data).map((c) => [c.key, c]));
    expect(cards.bookings).toMatchObject({ label: 'Bookings', value: '120', change: 20, invert: false });
    expect(cards.revenue).toMatchObject({ value: '₹2,45,000', change: 22.5 });
    expect(cards.noShows).toMatchObject({ change: -50, invert: true });
    expect(cards.cancelled).toMatchObject({ change: 100, invert: true });
    expect(cards.newClients.change).toBeNull();
    expect(cards.newLeads.change).toBe(0);
    expect(kpiCards(null).every((c) => c.value === '—' && c.change === null)).toBe(true);
  });

  test('funnel: bars against the largest step, conversion against the step before', () => {
    const steps = funnelSteps({ leads: 40, booked: 50, completed: 25, bookedAgain: 10 });
    expect(steps.map((s) => s.value)).toEqual([40, 50, 25, 10]);
    expect(steps.map((s) => s.share)).toEqual([0.8, 1, 0.5, 0.2]);
    expect(steps.map((s) => s.conversion)).toEqual([null, 125, 50, 40]);
    const empty = funnelSteps({ leads: 0, booked: 0, completed: 0, bookedAgain: 0 });
    expect(empty.map((s) => [s.share, s.conversion])).toEqual([[0, null], [0, null], [0, null], [0, null]]);
  });

  test('utilisation: meter 0..100 (capped), "—" without open hours', () => {
    const rows = utilisationRows([
      { therapistId: 'p1', name: 'Ravi Rao', bookedHours: 30, openHours: 40, rate: 0.75 },
      { therapistId: 'p2', name: 'Asha', bookedHours: 12, openHours: 10, rate: 1.2 },
      { therapistId: 'p3', name: 'Meera', bookedHours: 2, openHours: 0, rate: null },
    ]);
    expect(rows.map((r) => [r.id, r.meter, r.label])).toEqual([
      ['p1', 75, '75%'],
      ['p2', 100, '120%'],
      ['p3', null, '—'],
    ]);
    expect(utilisationRows(undefined)).toEqual([]);
  });
});

describe('today data helpers (shared with Operations → Today)', () => {
  test('sessionsOf keeps only the day asked for, whatever the answer shape', () => {
    const rows = [{ id: 1, scheduled_date: '2026-12-07' }, { id: 2, scheduled_date: '2026-12-08' }];
    expect(sessionsOf({ sessions: rows }, '2026-12-07').map((s) => s.id)).toEqual([1]);
    expect(sessionsOf({ data: { sessions: rows } }, '2026-12-08').map((s) => s.id)).toEqual([2]);
    expect(sessionsOf(rows, '2026-12-07')).toHaveLength(1);
    expect(sessionsOf({}, '2026-12-07')).toEqual([]);
  });

  test('wantsCall: waiting, follow-up due or new', () => {
    expect(wantsCall({ waitingTooLong: true, stage: 'contacted' })).toBe(true);
    expect(wantsCall({ followUpDue: true, stage: 'follow_up' })).toBe(true);
    expect(wantsCall({ stage: 'new' })).toBe(true);
    expect(wantsCall({ stage: 'won' })).toBe(false);
  });
});
