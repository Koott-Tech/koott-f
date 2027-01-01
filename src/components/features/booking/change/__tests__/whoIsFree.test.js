/** Who is free at a time already chosen: what one order read settles, and how few days are read for the rest. */
jest.mock('../../../../../lib/sessionSlots', () => ({ ...jest.requireActual('../../../../../lib/sessionSlots'), fetchSlots: jest.fn() }));
const { fetchSlots } = require('../../../../../lib/sessionSlots');
const { ENOUGH, READ_AT_ONCE, findFree, freeFromOrder, othersFor, samePlan } = require('../whoIsFree');

const NOW = Date.parse('2026-12-08T04:30:00Z');
const ist = (day, time) => new Date(`${day}T${time}:00+05:30`).toISOString();
const slot = { startsAt: ist('2026-12-10', '19:00') };
const order = (rows) => ({
  rank: new Map(rows.map((r, i) => [r.id, i])), nextAt: new Map(rows.map((r) => [r.id, r.next ?? null])),
  slotsOnDay: new Map(rows.map((r) => [r.id, r.left ?? null])), availability: new Map(rows.map((r) => [r.id, r.flags || null])),
});
const said = (row, over = {}) => freeFromOrder('a', { slot, slotKind: 'individual', order: order([{ id: 'a', ...row }]), now: NOW, ...over });

test('the first free start settles most of them', () => {
  expect(said({ next: slot.startsAt })).toBe('yes');
  expect(said({ next: ist('2026-12-10', '20:00') })).toBe('no');
  expect(said({ next: null })).toBe('no');
  expect(said({ next: ist('2026-12-10', '10:00'), left: 1 })).toBe('no'); // that day's only one
  expect(said({ next: ist('2026-12-10', '10:00'), left: 2 })).toBe('ask');
  expect(said({ next: ist('2026-12-08', '18:00') })).toBe('ask');
});

test('tomorrow is settled by its own flag; a time past koott-b\'s window is not "no"', () => {
  const tomorrow = { slot: { startsAt: ist('2026-12-09', '19:00') } };
  expect(said({ next: ist('2026-12-08', '18:00'), flags: { today: true, tomorrow: false } }, tomorrow)).toBe('no');
  expect(said({ next: ist('2026-12-08', '18:00'), flags: { today: true, tomorrow: true } }, tomorrow)).toBe('ask');
  expect(said({ next: null }, { slot: { startsAt: ist('2027-01-20', '19:00') } })).toBe('ask');
});

test('another length, or no order: the day is asked for', () => {
  expect(said({ next: slot.startsAt }, { slotKind: 'couple' })).toBe('ask');
  expect(freeFromOrder('a', { slot, slotKind: 'individual', order: null, now: NOW })).toBe('ask');
});

describe('the days read for the rest', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `t${i}`);
  const all = { slot, slotKind: 'individual', order: null };
  let open;
  let most;
  const answer = (free) => {
    open = 0; most = 0;
    fetchSlots.mockReset().mockImplementation(async (id, from) => {
      open += 1; most = Math.max(most, open);
      await new Promise((r) => { setTimeout(r, 0); });
      open -= 1;
      if (free(id) === 'down') throw new Error('down');
      return { [from]: free(id) ? [{ startsAt: slot.startsAt }] : [] };
    });
  };

  test('a few at a time, one day each, and only until enough are found', async () => {
    answer(() => true);
    const r = await findFree(ids, 0, { ...all, known: new Map() });
    expect(r).toEqual({ free: ids.slice(0, ENOUGH), next: ENOUGH });
    expect(fetchSlots).toHaveBeenCalledTimes(ENOUGH);
    expect(most).toBeLessThanOrEqual(READ_AT_ONCE);
    expect(fetchSlots.mock.calls[0]).toEqual(['t0', '2026-12-10', '2026-12-10', 'individual', 'Asia/Kolkata']);
  });

  test('goes on from where it stopped; nobody is asked about twice; one that cannot be read is left out', async () => {
    answer((id) => (id === 't9' ? 'down' : id !== 't8'));
    const known = new Map();
    const first = await findFree(ids.slice(0, 12), 0, { ...all, known });
    const second = await findFree(ids.slice(0, 12), first.next, { ...all, known });
    expect(second).toEqual({ free: ['t10', 't11'], next: 12 });
    await findFree(ids.slice(0, 8), 0, { ...all, known });
    expect(fetchSlots).toHaveBeenCalledTimes(12);
  });

  test('the list closed: no more are asked for', async () => {
    answer(() => false);
    await findFree(ids, 0, { ...all, known: new Map(), stopped: () => fetchSlots.mock.calls.length > 0 });
    expect(fetchSlots).toHaveBeenCalledTimes(READ_AT_ONCE);
  });
});

test('the others: taking bookings, of the same profession, at the same place in person, in koott-b\'s order', () => {
  const me = { id: 'me', session_modes: ['offline'], city: 'Calicut' };
  const list = [
    me, { id: 'off', bookable: false }, { id: 'doc', designation: 'Psychiatrist' }, { id: 'kochi', session_modes: ['offline'], city: 'Kochi' },
    { id: 'b', session_modes: ['online'] }, { id: 'a', session_modes: ['online', 'offline'], city: 'calicut' },
  ];
  const by = order([{ id: 'a' }, { id: 'b' }, { id: 'kochi' }]);
  expect(othersFor(list, me, 'online', by).map((t) => t.id)).toEqual(['a', 'b', 'kochi']);
  expect(othersFor(list, me, 'in_person', by).map((t) => t.id)).toEqual(['a']);
});

test('the same plan: the kind and the number of sessions, whatever it costs', () => {
  const p = (package_type, session_count, id = package_type) => ({ id, package_type, session_count });
  const rows = [p('individual', 1), p('couple_package_3', 3), p('package_3', 3), p('cs_individual', 1)];
  expect(samePlan(rows, p('package_3', 3, 'mine')).id).toBe('package_3');
  expect(samePlan(rows, p('individual', 1, 'mine')).id).toBe('individual');
  expect(samePlan(rows, p('package_6', 6))).toBeNull();
  expect(samePlan([p('cs_individual', 1)], p('individual', 1))).toBeNull();
  expect(samePlan(rows, null)).toBeNull();
});
