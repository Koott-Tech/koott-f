import { applyFilters, filterConfig, makeSchema, summaryParams } from '../therapistFilters';
import { buildRows, findDuplicates, istMonth, nameMatchKey, tempPasswordOf } from '../therapistFormat';
import { addShift, copyMonday, dayProblem, describeDay, previewDay, weekProblems } from '../workingHours';
import { blockRequests, blockSavedMessage, chosenSlotsFor, describeBlock, validateBlock } from '../blocking';
import { bundleNote, nextBundle, pricingBody, readPricing } from '../pricing';
import { addBody, profileBody, profileFormValues, validateAdd, validateProfile } from '../profileForm';

const summaryRow = (over = {}) => ({
  name: 'Asha Menon',
  email: 'asha@koott.in',
  phone: '+919000000001',
  bookingsCount: 4,
  completedCount: 3,
  revenue: 6000,
  latestBookingAt: '2026-12-02T10:00:00Z',
  psychologist: {
    id: 'p1',
    email: 'asha@koott.in',
    phone: '+919000000001',
    firstName: 'Asha',
    lastName: 'Menon',
    designation: 'Psychologist',
    google_calendar_connected: true,
  },
  ...over,
});

test('nameMatchKey drops titles, case and spaces', () => {
  expect(nameMatchKey('Dr. Rajina R S')).toBe('rajinars');
  expect(nameMatchKey('rajina rs')).toBe('rajinars');
  expect(nameMatchKey('  Mrs  Prof Ann ')).toBe('ann');
});

test('findDuplicates flags one name on two profiles, not one profile twice', () => {
  const a = summaryRow({ name: 'Rajina RS', psychologist: { id: 'p1' } });
  const b = summaryRow({ name: 'Dr Rajina R S', psychologist: { id: 'p2' } });
  const c = summaryRow({ name: 'Solo', psychologist: { id: 'p3' } });
  const flagged = findDuplicates([a, b, c]);
  expect([...flagged.keys()]).toEqual(['rajinars']);
  expect(findDuplicates([a, { ...a }]).size).toBe(0);
});

test('buildRows joins the summary with groups and works out role and flags', () => {
  const rows = buildRows(
    [summaryRow(), summaryRow({ name: 'Dr Vinod', psychologist: { id: 'p2', designation: 'Consultant Psychiatrist' }, bookingsCount: 0 })],
    { therapists: [{ id: 'p1', groupId: 'g1', active: true }, { id: 'p2', groupId: null, active: false }] },
  );
  expect(rows[0]).toMatchObject({ id: 'p1', groupId: 'g1', active: true, calendar: true, role: 'therapist', linked: true, duplicate: false });
  expect(rows[1]).toMatchObject({ id: 'p2', active: false, role: 'psychiatrist', calendar: false });
  // Without the groups list (Operations), status is unknown.
  expect(buildRows([summaryRow()], null)[0].active).toBeNull();
});

test('applyFilters: search, status, group, calendar, role and flags', () => {
  const rows = buildRows(
    [
      summaryRow(),
      summaryRow({ name: 'Ravi Rao', email: 'ravi@koott.in', bookingsCount: 0, psychologist: { id: 'p2', designation: 'Psychiatrist' } }),
    ],
    { therapists: [{ id: 'p1', groupId: 'g1', active: true }, { id: 'p2', groupId: null, active: false }] },
  );
  const names = (params) => applyFilters(rows, params).map((r) => r.name);
  expect(names({})).toEqual(['Asha Menon', 'Ravi Rao']);
  expect(names({ q: 'RAVI' })).toEqual(['Ravi Rao']);
  expect(names({ status: ['active'] })).toEqual(['Asha Menon']);
  expect(names({ group: 'g1' })).toEqual(['Asha Menon']);
  expect(names({ group: 'none' })).toEqual(['Ravi Rao']);
  expect(names({ calendar: ['not_synced'] })).toEqual(['Ravi Rao']);
  expect(names({ role: ['psychiatrist'] })).toEqual(['Ravi Rao']);
  expect(names({ flags: ['no_bookings'] })).toEqual(['Ravi Rao']);
  expect(names({ flags: ['duplicate'] })).toEqual([]);
});

test('the schema defaults to this IST month; the summary gets only the range', () => {
  const schema = makeSchema(new Date('2026-02-10T12:00:00Z'));
  expect(schema.date.default).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  expect(istMonth(new Date('2026-12-31T20:00:00Z'))).toEqual({ from: '2027-01-01', to: '2027-01-31' });
  expect(summaryParams({ dateFrom: '2026-12-01', dateTo: '2026-12-31', q: 'x', status: ['active'] })).toEqual({
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
  });
  expect(filterConfig({ groupsReady: false }).map((g) => g.key)).toEqual(['date', 'role', 'calendar', 'flags']);
  const withGroups = filterConfig({ groupsReady: true, groups: [{ id: 'g1', name: 'Group A' }] });
  expect(withGroups.find((g) => g.key === 'group').options).toEqual([
    { value: 'g1', label: 'Group A' },
    { value: 'none', label: 'No group' },
  ]);
});

test('working hours: checks, presets and previews as the old modal', () => {
  expect(dayProblem([{ start: '10:00', end: '09:00' }])).toMatch(/end after/);
  expect(dayProblem([{ start: '10:00', end: '10:30' }])).toMatch(/1 hour/);
  expect(dayProblem([{ start: '08:00', end: '12:00' }, { start: '11:00', end: '14:00' }])).toMatch(/overlap/);
  expect(dayProblem([{ start: '18:00', end: '24:00' }])).toBe('');
  expect(weekProblems({ mon: [{ start: '10:00', end: '09:00' }], tue: [] })).toEqual({ mon: 'A shift must end after it starts.' });
  expect(addShift([])).toEqual([{ start: '09:00', end: '13:00' }]);
  expect(addShift([{ start: '09:00', end: '13:00' }])).toEqual([
    { start: '09:00', end: '13:00' },
    { start: '14:00', end: '18:00' },
  ]);
  expect(copyMonday({ mon: [{ start: '08:00', end: '17:00' }] }).sun).toEqual([{ start: '08:00', end: '17:00' }]);
  expect(describeDay([])).toBe('Day off');
  expect(describeDay([{ start: '08:00', end: '17:00' }])).toBe('8am–5pm');
  expect(previewDay([{ start: '08:00', end: '10:00' }])).toBe('Individual: 8am, 9am · Couple: 8am');
});

test('blocking: validation, the requests and the message', () => {
  const options = {
    days: {
      1: { working: true, slots: [{ value: '09:00', label: '9:00 AM' }, { value: '10:00', label: '10:00 AM' }, { value: '11:00', label: '11:00 AM' }] },
      2: { working: true, slots: [{ value: '10:00', label: '10:00 AM' }, { value: '11:00', label: '11:00 AM' }] },
      0: { working: false, slots: [] },
    },
  };
  const weekly = { mode: 'weekly', days: [2, 1], coverage: 'range', rangeStart: '10:00', rangeEnd: '11:00', slots: [], date: '' };
  expect(validateBlock({ ...weekly, days: [] }, options)).toEqual({ days: 'Choose at least one day of the week.' });
  expect(validateBlock(weekly, options)).toEqual({});
  expect(blockRequests(weekly, options)).toEqual([
    { kind: 'weekly', body: { block_entire_day: false, time_slots: ['10:00', '11:00'], day_of_week: 1 } },
    { kind: 'weekly', body: { block_entire_day: false, time_slots: ['10:00', '11:00'], day_of_week: 2 } },
  ]);
  // 09:00 is only offered on Monday, so the common hours drop it.
  expect(chosenSlotsFor({ ...weekly, coverage: 'slots', slots: ['09:00', '10:00'] }, [{ value: '10:00' }, { value: '11:00' }])).toEqual(['10:00']);
  expect(validateBlock({ ...weekly, days: [0], coverage: 'slots' }, options).coverage).toMatch(/no working hours/);
  expect(validateBlock({ mode: 'date', date: '2001-01-01', coverage: 'whole' }, options)).toEqual({ date: 'That date has already passed.' });
  expect(blockSavedMessage(weekly, 1)).toBe('Monday, Tuesday blocked for the next six months. It did not reach Google Calendar — reconnect it to mirror blocks there.');
  expect(describeBlock({ time_slots: ['09:00', '10:00'] })).toBe('9:00 AM – 11:00 AM');
  expect(describeBlock({ block_entire_day: true })).toBe('Whole day');
});

test('pricing: suggested packages, notes and the body', () => {
  expect(readPricing({ data: { price15: 1000, price30: 1800, configured: false } }).values.bundles).toEqual([
    { sessions: 3, price: 2850 },
    { sessions: 6, price: 5400 },
  ]);
  const v = { price15: '1000', price30: '1800', bundles: [{ sessions: '3', price: '2850' }] };
  expect(nextBundle(v)).toEqual({ sessions: 6, price: 5400 });
  expect(bundleNote(v, v.bundles[0])).toBe('₹950 each · saves ₹150');
  expect(pricingBody(v)).toEqual({ price15: 1000, price30: 1800, bundles: [{ sessions: 3, price: 2850 }] });
});

test('profile forms: values, checks and bodies as the old modals', () => {
  const values = profileFormValues(summaryRow());
  expect(values).toMatchObject({ firstName: 'Asha', lastName: 'Menon', designation: 'Psychologist', experience_years: '' });
  expect(validateProfile({ ...values, email: 'nope', firstName: ' ' })).toMatchObject({ firstName: 'Enter a first name.', email: 'Enter a valid email.' });
  expect(profileBody({ ...values, resetPassword: true, newPassword: ' s3cret ' }, { linked: true }).password).toBe('s3cret');
  expect(profileBody({ ...values, resetPassword: true, newPassword: 'x' }, { linked: false }).password).toBeUndefined();
  // An edit sends only what changed (5.8); an emptied card intro goes as null.
  expect(profileBody(values, { linked: true })).not.toHaveProperty('email');
  const intro = profileFormValues(summaryRow({ psychologist: { ...summaryRow().psychologist, card_intro: 'Hello' } }));
  expect(profileBody({ ...intro, experience_years: '7', card_intro: '  ' }, { linked: true })).toMatchObject({ experience_years: 7, card_intro: null });

  expect(validateAdd({ firstName: '', lastName: '', email: '', phone: '' })).toEqual({
    firstName: 'First name is required',
    lastName: 'Last name is required',
    email: 'Email is required',
    phone: 'Phone is required',
  });
  expect(
    addBody({ firstName: 'A', lastName: 'B', email: 'a@b.co', phone: '9000000001', designation: ' ', offersOffline: true, coverImage: { url: 'https://x/y.jpg' }, approaches: ' CBT ' }),
  ).toMatchObject({
    phone: '+919000000001',
    designation: null,
    cover_image_url: 'https://x/y.jpg',
    session_modes: ['online', 'offline'],
    approaches: 'CBT',
    profile_media: null,
    password: '',
  });
  expect(tempPasswordOf({ data: { tempPassword: 'abc' } })).toBe('abc');
});
