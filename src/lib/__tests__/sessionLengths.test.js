/** @jest-environment node */
// Story 5.8: a session's length and the free times to ask for, always from one function.
// The minutes are koott-b's table (utils/sessionMeetDuration); the types asked for are ones
// koott-b already took before this story, so a client can move her session whichever of the
// two goes out first.
import { kindForPackageType, lengthLabel, nextOfPackage, sessionLength, staffLength, typeInstead } from '../sessionLengths';

// stored package_type, session_type → minutes, the client's type, the staff's (the same where null)
const TABLE = [
  ['individual', 'individual', 50, 'individual'],
  ['package_3', 'package', 50, 'individual'],
  ['package_3', 'couple', 80, 'couple'],
  ['package', 'package', 50, 'individual'],
  ['package', 'couple', 80, 'couple'],
  ['grouped', 'package', 50, 'individual'],
  ['grouped', 'couple', 80, 'couple'],
  ['couple', 'couple', 80, 'couple'],
  ['couple_package_3', 'package', 80, 'couple'],
  ['psychiatry_15', 'couple', 15, 'psychiatry_15'],
  ['psychiatry_15_package_3', 'package', 15, 'psychiatry_15'],
  ['psychiatry_30', 'individual', 30, 'psychiatry_30'],
  ['psychiatry_30_package_6', 'package', 30, 'psychiatry_30'],
  ['cs_init_parent', 'individual', 60, 'cs_init_parent'],
  ['cs_init_child', 'couple', 90, 'cs_init_child'],
  ['cs_init_family', 'individual', 120, 'cs_init_family'],
  ['cs_init_1_family', 'individual', 120, 'cs_init_1_family'],
  ['cs_fu_1_parent', 'package', 60, 'cs_fu_1_parent'],
  ['cs_fu_1_child', 'package', 60, 'cs_fu_1_child'],
  ['cs_fu_12plus_family', 'package', 90, 'cs_fu_12plus_family'],
  [null, 'individual', 50, 'individual'],
  [null, 'couple', 80, 'couple'],
  [undefined, undefined, 50, 'individual'],
];

describe.each(TABLE)('%s, session type %s', (package_type, session_type, minutes, type, staff = type) => {
  test(`${minutes} minutes and the free times of ${type}`, () => {
    expect(sessionLength({ package: { package_type }, session_type })).toEqual({ minutes, type });
    expect(sessionLength({ package_type, session_type })).toEqual({ minutes, type });
    expect(staffLength({ package: { package_type }, session_type })).toEqual({ minutes, type: staff });
    expect(kindForPackageType(package_type, session_type)).toBe(staff);
  });

  test('the length koott-b sends comes first; the free times stay the package\'s', () => {
    expect(sessionLength({ package: { package_type }, session_type, session_minutes: 45 })).toEqual({ minutes: 45, type });
    expect(sessionLength({ package: { package_type }, session_type, session_minutes: minutes })).toEqual({ minutes, type });
    expect(sessionLength({ package: { package_type }, session_type, session_minutes: null })).toEqual({ minutes, type });
  });
});

// A name is read whole, for the minutes as for the free times: koott-b knows neither of these.
test.each(['premarital_couple', 'psychiatry_15_followup', 'my_psychiatry_30', 'cs_something_new', 'something_new'])(
  'a name nobody knows (%s) is 50 minutes at 50-minute starts',
  (package_type) => {
    expect(sessionLength({ package_type })).toEqual({ minutes: 50, type: 'individual' });
    expect(staffLength({ package_type })).toEqual({ minutes: 50, type: 'individual' });
  },
);

test.each([
  // package, the length chosen or typed, the free times with room for it
  ['package_3', 45, 'individual'], ['package_3', 60, 'individual'], ['package_3', 80, 'couple'], ['package_3', 100, 'couple'],
  ['couple', 50, 'individual'], ['couple', 90, 'couple'],
  ['psychiatry_15', 30, 'psychiatry_30'], ['psychiatry_30', 15, 'psychiatry_30'], ['psychiatry_15', 45, 'individual'],
  ['cs_init_child', 80, 'couple'], ['cs_init_child', 50, 'individual'], ['cs_init_parent', 60, 'cs_init_parent'],
])('staff: %s at %i minutes has the free times of %s', (package_type, minutes, type) => {
  expect(staffLength({ package: { package_type } }, String(minutes))).toEqual({ minutes, type });
  expect(staffLength({ package: { package_type }, session_minutes: minutes })).toEqual({ minutes, type });
  expect(kindForPackageType(package_type, 'package', minutes)).toBe(type);
});

// GET /clients/packages: the row says nothing of a couple but by its type or its next session's length.
test.each([
  ['package_3', 80, 80, 'couple'], ['package', 80, 80, 'couple'], ['grouped', 80, 80, 'couple'],
  ['package_3', 50, 50, 'individual'], ['couple_package_3', 80, 80, 'couple'], ['cs_init_child', 90, 90, 'cs_init_child'],
  ['package_3', undefined, 50, 'individual'], ['couple_package_3', undefined, 80, 'couple'], ['cs_init_child', undefined, 90, 'cs_init_child'],
])('the next session of a held %s sent with %s minutes', (package_type, session_minutes, minutes, type) => {
  expect(nextOfPackage({ package: { package_type }, session_minutes })).toEqual({ minutes, type });
  expect(nextOfPackage({ package_type, session_minutes })).toEqual({ minutes, type });
});

test('a pack of couple sessions or consultations is asked for by its kind: today koott-b cuts 50 minutes for the pack\'s own name', () => {
  const takenToday = ['individual', 'couple', 'psychiatry_15', 'psychiatry_30'];
  const packs = TABLE.map(([type]) => type).filter((t) => /_package_/.test(t || ''));
  expect(packs).toHaveLength(3);
  packs.forEach((package_type) => expect(takenToday).toContain(sessionLength({ package_type }).type));
});

test('an answer that is not cut for a child specialist\'s type is asked for again; the other types never', () => {
  expect(typeInstead('cs_init_child', 90)).toBeNull();
  expect(typeInstead('cs_init_child', 50)).toBe('couple');
  expect(typeInstead('cs_init_child', undefined)).toBe('couple');
  expect(typeInstead('cs_fu_1_child', 50)).toBe('individual');
  ['individual', 'couple', 'psychiatry_15'].forEach((type) => expect(typeInstead(type, undefined)).toBeNull());
});

test('a length in the words of the booking steps', () => {
  expect([15, 50, 60, 80, 90, 120].map(lengthLabel)).toEqual(['15 min', '50 min', '1 hr', '1 hr 20 min', '1 hr 30 min', '2 hr']);
});
