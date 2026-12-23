/** @jest-environment node */
// Story 5.8: a session's length and the free times to ask for, from the package's stored
// type. The minutes are koott-b's table (utils/sessionMeetDuration); the types asked for
// are ones that koott-b already took before this story, so a client can move her session
// whichever of the two goes out first.
import { freeTimesType, packageMinutes } from '../sessionLengths';

const TABLE = [
  // stored package_type, minutes, the type asked for
  ['individual', null, 'individual'],
  ['package_3', null, 'individual'],
  ['couple', 80, 'couple'],
  ['couple_package_3', 80, 'couple'],
  ['psychiatry_15', 15, 'psychiatry_15'],
  ['psychiatry_15_package_3', 15, 'psychiatry_15'],
  ['psychiatry_30', 30, 'psychiatry_30'],
  ['psychiatry_30_package_6', 30, 'psychiatry_30'],
  ['cs_init_parent', 60, 'cs_init_parent'],
  ['cs_init_child', 90, 'cs_init_child'],
  ['cs_init_family', 120, 'cs_init_family'],
  ['cs_init_1_family', 120, 'cs_init_1_family'],
  ['cs_fu_1_parent', 60, 'cs_fu_1_parent'],
  ['cs_fu_1_child', 60, 'cs_fu_1_child'],
  ['cs_fu_1_family', 90, 'cs_fu_1_family'],
  ['', null, 'individual'],
  [null, null, 'individual'],
  ['something_new', null, 'individual'],
  ['cs_something_new', null, 'individual'],
];

test.each(TABLE)('%s: %s minutes, asked for as %s', (type, minutes, asked) => {
  expect(packageMinutes(type)).toBe(minutes);
  expect(freeTimesType(type)).toBe(asked);
});

test('a pack of couple sessions or consultations is asked for by its kind: today koott-b cuts 50 minutes for the pack\'s own name', () => {
  const takenToday = ['individual', 'couple', 'psychiatry_15', 'psychiatry_30'];
  const packs = TABLE.map(([type]) => type).filter((t) => /_package_/.test(t || ''));
  expect(packs).toHaveLength(3);
  packs.forEach((t) => expect(takenToday).toContain(freeTimesType(t)));
});
