import { splitSessions } from '../MySessions';

// Story 3.6, requirement 7: Upcoming holds sessions still ahead and not closed,
// soonest first; Past holds the rest, newest first. The hour's grace is today's.
const NOW = new Date('2026-12-08T10:00:00+05:30').getTime();
const s = (id, status, date, time) => ({ id, status, scheduled_date: date, scheduled_time: time });

test('splits by status and start, and sorts each side', () => {
  const rows = [
    s('a', 'booked', '2026-12-17', '18:00:00'),
    s('b', 'booked', '2026-12-10', '18:00:00'),
    s('c', 'completed', '2026-11-26', '18:00:00'),
    s('d', 'cancelled', '2026-12-12', '11:00:00'), // ahead but closed
    s('e', 'rescheduled', '2026-12-08', '09:30:00'), // began 30 minutes ago
    s('f', 'booked', '2026-12-08', '08:30:00'), // began 90 minutes ago
    s('g', 'no_show', '2026-11-12', '17:00:00'),
  ];
  const { upcoming, past } = splitSessions(rows, NOW);
  expect(upcoming.map((x) => x.id)).toEqual(['e', 'b', 'a']);
  expect(past.map((x) => x.id)).toEqual(['d', 'f', 'c', 'g']);
});
