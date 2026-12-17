/**
 * Story 4.3, requirement 5: the hold strip's clock. It counts to koott-b's
 * slotHeldUntil (never a fixed number of minutes) and is empty at 00:00, past it,
 * and with no slotHeldUntil. Instants only, so the answer is the same in every
 * time zone (run under TZ=UTC and TZ=America/Los_Angeles; near IST midnight too).
 */
import { holdLeft } from '../holdClock';

// 23:55 IST on 8 Dec 2026 (18:25 UTC; 10:25 in Los Angeles): five minutes before IST midnight.
const NOW = Date.parse('2026-12-08T23:55:00+05:30');
const at = (ms) => new Date(NOW + ms).toISOString();

test('10:00 left', () => {
  expect(holdLeft(at(10 * 60_000), NOW)).toBe('10:00');
});

test('00:01 left', () => {
  expect(holdLeft(at(1000), NOW)).toBe('00:01');
});

test('a part of a second still shows 00:01, so 00:00 is never drawn', () => {
  expect(holdLeft(at(400), NOW)).toBe('00:01');
});

test('00:00: the hold has run out, nothing to show', () => {
  expect(holdLeft(at(0), NOW)).toBe('');
  expect(holdLeft(at(-5000), NOW)).toBe('');
});

test('no slotHeldUntil: nothing to show', () => {
  expect(holdLeft(null, NOW)).toBe('');
  expect(holdLeft(undefined, NOW)).toBe('');
  expect(holdLeft('', NOW)).toBe('');
  expect(holdLeft('not a date', NOW)).toBe('');
});

test('across IST midnight, and in the offset form Supabase answers', () => {
  // The hold runs past 00:00 IST on 9 Dec; the count does not care which day it is.
  expect(holdLeft('2026-12-09T00:09:42+05:30', NOW)).toBe('14:42');
  expect(holdLeft('2026-12-08T18:39:42.123+00:00', NOW)).toBe('14:43');
});

test('a time with no zone is read as UTC (koott-b stores instants), never as the machine\'s zone', () => {
  expect(holdLeft('2026-12-08T18:35:00', NOW)).toBe('10:00');
  expect(holdLeft('2026-12-08T18:35:00.000', NOW)).toBe('10:00');
});

test('over an hour reads as minutes', () => {
  expect(holdLeft(at(75 * 60_000), NOW)).toBe('75:00');
});
