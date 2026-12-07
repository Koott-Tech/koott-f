import {
  FAIL_THERAPIST_ID,
  bookingStats,
  bookingsToCsv,
  fetchBookingsPage,
  filterBookings,
  generateBookings,
  needsMarking,
} from '../bookingFixture';

const NOW = new Date(2026, 11, 7, 12, 0); // 7 Dec 2026, noon local
const ROWS = generateBookings({ count: 1000, seed: 7, now: NOW });

test('the same seed and now give the same 1,000 rows, with unique ids and fake names', () => {
  expect(ROWS).toHaveLength(1000);
  expect(generateBookings({ count: 1000, seed: 7, now: NOW })).toEqual(ROWS);
  expect(generateBookings({ count: 1000, seed: 8, now: NOW })).not.toEqual(ROWS);
  expect(new Set(ROWS.map((r) => r.id)).size).toBe(1000);
  expect(ROWS[0].id).toBe('BK-0001');
  expect(ROWS.some((r) => r.psychologist_id === FAIL_THERAPIST_ID)).toBe(false);
  // Past and upcoming, and some left to mark.
  expect(ROWS.some((r) => needsMarking(r, NOW))).toBe(true);
  expect(ROWS.some((r) => r.status === 'booked' && !needsMarking(r, NOW))).toBe(true);
  for (const r of ROWS) expect(new Date(r.created_at).getTime()).toBeLessThan(NOW.getTime());
});

test('fetchBookingsPage: total is 1,000 unfiltered, and pages do not overlap', async () => {
  const p1 = await fetchBookingsPage(ROWS, { page: 1, limit: 50, params: {} }, { delayMs: 0 });
  const p2 = await fetchBookingsPage(ROWS, { page: 2, limit: 50, params: {} }, { delayMs: 0 });
  const last = await fetchBookingsPage(ROWS, { page: 20, limit: 50, params: {} }, { delayMs: 0 });
  const past = await fetchBookingsPage(ROWS, { page: 21, limit: 50, params: {} }, { delayMs: 0 });
  expect(p1.total).toBe(1000);
  expect(p1.rows).toHaveLength(50);
  expect(p2.rows).toHaveLength(50);
  expect(new Set([...p1.rows, ...p2.rows].map((r) => r.id)).size).toBe(100);
  expect(last.rows).toHaveLength(50);
  expect(past.rows).toHaveLength(0);
  // Default sort: latest date first.
  expect(p1.rows[0].scheduled_date >= p1.rows[49].scheduled_date).toBe(true);
});

test('filters: status, session type, therapist, date range and search', async () => {
  const params = {
    status: ['booked', 'no_show'],
    session_type: 'individual',
    therapist: 't-heron',
    dateFrom: '2026-11-01',
    dateTo: '2026-12-31',
  };
  const { rows, total } = await fetchBookingsPage(ROWS, { page: 1, limit: 1000, params }, { delayMs: 0 });
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThan(1000);
  expect(rows).toHaveLength(total);
  for (const r of rows) {
    expect(['booked', 'no_show']).toContain(r.status);
    expect(r.session_type).toBe('individual');
    expect(r.psychologist_id).toBe('t-heron');
    expect(r.scheduled_date >= '2026-11-01' && r.scheduled_date <= '2026-12-31').toBe(true);
  }
  expect(filterBookings(ROWS, { search: ROWS[10].client.toUpperCase() }).every((r) => r.client === ROWS[10].client)).toBe(true);
  expect(filterBookings(ROWS, { search: 'bk-0042' }).map((r) => r.id)).toEqual(['BK-0042']);
  expect(filterBookings(ROWS, { search: 'demo heron' }).every((r) => r.psychologist_id === 't-heron')).toBe(true);
  expect(filterBookings(ROWS, { search: 'nobody-matches-this' })).toEqual([]);
  expect(filterBookings(ROWS, { status: 'cancelled' }).every((r) => r.status === 'cancelled')).toBe(true);
});

test('sorts by date either way and by client', () => {
  const asc = filterBookings(ROWS, { sort: 'date_asc' });
  const desc = filterBookings(ROWS, {});
  expect(asc[0].scheduled_date <= asc[999].scheduled_date).toBe(true);
  expect(asc.map((r) => r.id)).toEqual([...desc].reverse().map((r) => r.id));
  const byClient = filterBookings(ROWS, { sort: 'client' });
  expect(byClient[0].client.localeCompare(byClient[999].client)).toBeLessThanOrEqual(0);
});

test('an aborted request rejects with AbortError', async () => {
  const controller = new AbortController();
  const pending = fetchBookingsPage(ROWS, { page: 1, limit: 50, params: {}, signal: controller.signal }, { delayMs: 50 });
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
});

test('CSV has a header, labels, and one line per row; stats add up', () => {
  const csv = bookingsToCsv(ROWS.slice(0, 3));
  const lines = csv.trim().split('\n');
  expect(lines[0]).toBe('id,client,therapist,session_type,status,scheduled_date,scheduled_time,price');
  expect(lines).toHaveLength(4);
  expect(lines[1]).toMatch(/^BK-0001,/);
  expect(lines[1]).toMatch(/Dr Demo /);
  expect(bookingsToCsv([{ ...ROWS[0], client: 'Comma, "Quoted"' }])).toContain('"Comma, ""Quoted"""');

  const s = bookingStats(ROWS, NOW);
  expect(s.total).toBe(1000);
  expect(s.upcoming + s.needsMarking).toBe(ROWS.filter((r) => r.status === 'booked').length);
  expect(s.completed.series).toHaveLength(8);
  expect(s.revenue.value).toBeGreaterThan(0);
});
