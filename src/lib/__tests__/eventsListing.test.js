/**
 * Story 6.3 requirement 4: the listing splits Upcoming (upcoming and live,
 * soonest first) from Past (ended and cancelled, latest first), makes Figma's
 * covers in turn for events with no poster, and groups cards by day.
 */
import { COVER_TURNS, groupByDay, splitEvents, toCards } from '@/lib/events/listing';
import { toEventView } from '@/lib/events/view';

const NOW = Date.parse('2026-12-08T04:30:00.000Z');
const row = (slug, starts, extra = {}) => ({
  slug, title: slug, starts_at: starts, ends_at: starts ? new Date(Date.parse(starts) + 3600e3).toISOString() : null, cms_data: { topic: slug, ...extra.cms }, ...extra.row,
});

const views = [
  row('later', '2031-05-09T13:30:00.000Z'),
  row('soon', '2031-04-12T13:30:00.000Z', { cms: { posterUrl: '/design/events/poster-marital-conflict.webp' } }),
  row('live', '2026-12-08T04:00:00.000Z'),
  row('ended-old', '2026-10-01T13:30:00.000Z'),
  row('ended-new', '2026-11-14T13:30:00.000Z'),
  row('called-off', '2031-05-10T05:30:00.000Z', { row: { cancelled: true } }),
].map(toEventView);

test('Upcoming holds upcoming and live, soonest first; Past ended and cancelled, latest first', () => {
  const { upcoming, past } = splitEvents(views, NOW);
  expect(upcoming.map((v) => v.slug)).toEqual(['live', 'soon', 'later']);
  expect(past.map((v) => v.slug)).toEqual(['called-off', 'ended-new', 'ended-old']);
});

test('cards: a poster when there is one, else the covers in turn; cancelled shows its status', () => {
  const { upcoming, past } = splitEvents(views, NOW);
  const cards = toCards(upcoming, { cancelled: 'Cancelled' });
  expect(cards.map((c) => c.cover)).toEqual([COVER_TURNS[0], null, COVER_TURNS[1]]);
  expect(cards[1].poster).toBe('/design/events/poster-marital-conflict.webp');
  expect(cards[0].href).toBe('/event-details/live');
  expect(toCards(past, { cancelled: 'Cancelled' })[0]).toMatchObject({ status: 'Cancelled', cancelled: true });
  expect(JSON.stringify(cards)).not.toMatch(/join|meet\.google/i);
});

test('cards on the same day share a day', () => {
  const two = [row('a', '2031-04-12T05:30:00.000Z'), row('b', '2031-04-12T13:30:00.000Z'), row('c', '2031-04-13T13:30:00.000Z')].map(toEventView);
  const days = groupByDay(toCards(two));
  expect(days.map((d) => [d.dayMonth, d.weekday, d.events.length])).toEqual([['Sat, 12 Apr', 'Saturday', 2], ['Sun, 13 Apr', 'Sunday', 1]]);
});
