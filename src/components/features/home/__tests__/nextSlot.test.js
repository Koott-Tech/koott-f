// Story 3.1, requirement 6 (UX-04): "· Next slot today" only when it is true.
import { orderFromList } from '@/lib/therapistOrder';
import { ctaNote, nextSlotToday } from '../nextSlot';

const NOW = new Date('2026-12-08T04:30:00.000Z'); // Tue 8 Dec, 10:00 IST
const TZ = 'Asia/Kolkata';
const at = (iso) => ({ now: NOW, tz: TZ, iso });
const order = (rows) => orderFromList(rows.map(([id, nextAvailableAt]) => ({ id, nextAvailableAt, slotsOnDay: 1 })));

test('today: the earliest start ahead is later today in the visitor zone', () => {
  const o = order([['a', '2026-12-09T05:00:00.000Z'], ['b', '2026-12-08T12:30:00.000Z']]);
  expect(nextSlotToday(o, ['a', 'b'], at())).toBe(true);
  expect(ctaNote(true)).toBe('From ₹749 per session · Next slot today');
});

test('tomorrow: no therapist has a start today', () => {
  const o = order([['a', '2026-12-09T05:00:00.000Z'], ['b', '2026-12-10T05:00:00.000Z']]);
  expect(nextSlotToday(o, ['a', 'b'], at())).toBe(false);
  expect(ctaNote(false)).toBe('From ₹749 per session');
});

test('no order, no starts, or nobody listed: no claim', () => {
  expect(nextSlotToday(null, ['a'], at())).toBe(false);
  expect(nextSlotToday(order([['a', null]]), ['a'], at())).toBe(false);
  expect(nextSlotToday(order([['a', '2026-12-08T12:30:00.000Z']]), [], at())).toBe(false);
});

test('only the listed therapists count', () => {
  const o = order([['a', '2026-12-08T12:30:00.000Z'], ['b', '2026-12-09T05:00:00.000Z']]);
  expect(nextSlotToday(o, ['b'], at())).toBe(false);
});

test('a start already gone (a stale order) is not a slot', () => {
  const o = order([['a', '2026-12-08T03:00:00.000Z'], ['b', '2026-12-09T05:00:00.000Z']]);
  expect(nextSlotToday(o, ['a', 'b'], at())).toBe(false);
});

test("today is the visitor's day, not the server's", () => {
  // 20:00 UTC on 8 Dec is 9 Dec in Kolkata (01:30) but still 8 Dec in New York.
  const late = new Date('2026-12-08T19:00:00.000Z');
  const o = order([['a', '2026-12-08T20:00:00.000Z']]);
  expect(nextSlotToday(o, ['a'], { now: late, tz: TZ })).toBe(true); // 9 Dec 00:30 → 01:30 IST
  expect(nextSlotToday(o, ['a'], { now: late, tz: 'America/New_York' })).toBe(true);
  expect(nextSlotToday(o, ['a'], { now: new Date('2026-12-08T18:00:00.000Z'), tz: TZ })).toBe(false); // 23:30 IST on 8 Dec, slot on 9 Dec
});
